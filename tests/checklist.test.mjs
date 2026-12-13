// "Before you LP" rules, pinned to the snapshot examples and synthetic
// edge cases. The checklist is a set of published mechanical flags, never
// a score: these tests keep sparse, truncated, unpriced, and missing-data
// histories from being dressed up as a clearance.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { analyze } from '../lib/vintage.js';
import { buildBeforeLpChecklist, CHECKLIST_THRESHOLDS } from '../lib/checklist.js';

const snapshot = JSON.parse(readFileSync(new URL('../data/snapshot.json', import.meta.url), 'utf8'));
const snapshotPool = (name) => snapshot.pools.find((p) => p.name === name);
const checklistFor = (pool, at = snapshot.fetchedAt) => buildBeforeLpChecklist(pool, analyze(pool), at);
const statuses = (rows) => rows.map((r) => r.status);
const row = (rows, id) => rows.find((r) => r.id === id);
const near = (actual, expected, tolerance = 0.0001) => assert.ok(
  Math.abs(actual - expected) <= tolerance, `${actual} is not within ${tolerance} of ${expected}`,
);

const REFERENCE = '2026-12-12T15:39:45.663Z';
function syntheticEvent(i, overrides = {}) {
  return {
    id: `event-${i}`,
    txHash: `tx-${i}`,
    sender: `sender-${i}`,
    timestamp: '2026-10-01T00:00:00Z',
    kind: 'add',
    volumeUsd: 1000,
    baseTokenAddress: 'Base111',
    quoteTokenAddress: 'Quote111',
    basePriceUsd: 1,
    quotePriceUsd: 60,
    ...overrides,
  };
}
function syntheticPool(events, overrides = {}) {
  return {
    name: 'ABC / SOL',
    address: 'Pool111',
    dex: 'pumpswap',
    reserveUsd: 100000,
    basePriceUsd: 1,
    quotePriceUsd: 60,
    baseToken: { address: 'Base111', symbol: 'ABC' },
    quoteToken: { address: 'Quote111', symbol: 'SOL' },
    truncated: false,
    events,
    ...overrides,
  };
}
const many = (n, make = (i) => syntheticEvent(i)) => Array.from({ length: n }, (_, i) => make(i));

test('published thresholds are the ones the UI describes', () => {
  assert.deepEqual({ ...CHECKLIST_THRESHOLDS }, {
    minimumEventsForRatios: 30,
    minimumPricedAdds: 5,
    dollarWeightedAddMultiple: 1.5,
    pricedAddsAbove2xShare: 0.25,
    topSenderShare: 0.5,
    top3SenderShare: 0.8,
    recentWindowDays: 30,
    recentRemovesReserveShare: 0.1,
    dustEventShare: 0.5,
    dustUsd: 100,
  });
});

test('WHX flags price, top-three concentration, and recent removes', () => {
  const rows = checklistFor(snapshotPool('WHX / ANTFUN'));
  assert.deepEqual(statuses(rows), ['flag', 'flag', 'flag', 'clear', 'verify']);
  near(row(rows, 'price-history').dollarWeightedAddMultiple, 3.1713);
  assert.equal(row(rows, 'price-history').addsAbove2xShare, 1);
  near(row(rows, 'sender-concentration').topSenderShare, 0.4065);
  near(row(rows, 'sender-concentration').top3SenderShare, 0.8251);
  assert.equal(row(rows, 'recent-removes').recentRemoveCount, 7);
  near(row(rows, 'recent-removes').recentRemoveUsd, 279692.22, 0.01);
  near(row(rows, 'recent-removes').recentRemoveReserveShare, 0.3683);
  near(row(rows, 'depth-to-verify').grossFlowReserveShare, 6.9145);
});

test('ETCHY flags recent removes and truncated, dust-heavy coverage', () => {
  const rows = checklistFor(snapshotPool('ETCHY / WBTC'));
  assert.deepEqual(statuses(rows), ['clear', 'clear', 'flag', 'flag', 'verify']);
  assert.equal(row(rows, 'recent-removes').recentRemoveCount, 38);
  near(row(rows, 'recent-removes').recentRemoveReserveShare, 0.1533);
  assert.equal(row(rows, 'recent-removes').recentWindowMayBeIncomplete, false);
  assert.equal(row(rows, 'history-coverage').truncated, true);
  assert.equal(row(rows, 'history-coverage').dustCount, 208);
  near(row(rows, 'history-coverage').dustShare, 0.832);
});

test('XFEE flags one sender over half, without inventing other flags', () => {
  const rows = checklistFor(snapshotPool('XFEE / SOL'));
  assert.deepEqual(statuses(rows), ['clear', 'flag', 'clear', 'clear', 'verify']);
  near(row(rows, 'sender-concentration').topSenderShare, 0.7829);
  near(row(rows, 'recent-removes').recentRemoveReserveShare, 0.0131);
});

test('sparse and empty pools are insufficient, while depth still needs verification', () => {
  assert.deepEqual(
    statuses(checklistFor(snapshotPool('JOB / SOL'))),
    ['insufficient', 'insufficient', 'insufficient', 'insufficient', 'verify'],
  );
  const empty = checklistFor(snapshotPool('RTP.BET / SOL'));
  assert.deepEqual(statuses(empty), ['insufficient', 'insufficient', 'insufficient', 'insufficient', 'verify']);
  assert.equal(row(empty, 'history-coverage').eventCount, 0);
  assert.equal(row(empty, 'depth-to-verify').totalGrossUsd, 0);
});

test('a diverse, old, near-price history can clear the evidence rows', () => {
  const rows = checklistFor(syntheticPool(many(30)), REFERENCE);
  assert.deepEqual(statuses(rows), ['clear', 'clear', 'clear', 'clear', 'verify']);
});

test('exactly 50% for one sender is not the over-50% flag', () => {
  const events = [
    syntheticEvent(0, { volumeUsd: 3100 }),
    ...many(31, (i) => syntheticEvent(i + 1, { volumeUsd: 100 })),
  ];
  const concentration = row(checklistFor(syntheticPool(events), REFERENCE), 'sender-concentration');
  near(concentration.topSenderShare, 0.5, 1e-12);
  assert.ok(concentration.top3SenderShare < 0.8);
  assert.equal(concentration.status, 'clear');
});

test('the >2x share uses priced adds only, never counts unpriced adds as below 2x', () => {
  const events = [
    syntheticEvent(0, { volumeUsd: 250, basePriceUsd: 2.1 }),
    ...many(4, (i) => syntheticEvent(i + 1, { volumeUsd: 187.5 })),
    syntheticEvent(5, { volumeUsd: 10000, basePriceUsd: null }),
    ...many(24, (i) => syntheticEvent(i + 6, { kind: 'remove', volumeUsd: 100 })),
  ];
  const price = row(checklistFor(syntheticPool(events), REFERENCE), 'price-history');
  assert.equal(price.pricedAddUsd, 1000);
  assert.equal(price.addsAbove2xShare, 0.25);
  assert.equal(price.status, 'flag');
});

test('recent means after the 30-day boundary and up to the data timestamp', () => {
  const boundary = new Date(Date.parse(REFERENCE) - 30 * 24 * 60 * 60 * 1000).toISOString();
  const events = [
    ...many(28),
    syntheticEvent(28, { kind: 'remove', timestamp: boundary, volumeUsd: 50000 }),
    syntheticEvent(29, { kind: 'remove', timestamp: REFERENCE, volumeUsd: 10000 }),
  ];
  const recent = row(checklistFor(syntheticPool(events), REFERENCE), 'recent-removes');
  assert.equal(recent.recentRemoveCount, 1);
  assert.equal(recent.recentRemoveReserveShare, 0.1);
  assert.equal(recent.status, 'flag'); // at least 10%, not over 10%
});

test('truncation inside the recent window cannot clear recent removes', () => {
  const make = (recentUsd) => syntheticPool([
    ...many(29, (i) => syntheticEvent(i, { timestamp: '2026-12-01T00:00:00Z' })),
    syntheticEvent(29, { kind: 'remove', timestamp: '2026-12-10T00:00:00Z', volumeUsd: recentUsd }),
  ], { truncated: true });

  const below = row(checklistFor(make(5000), REFERENCE), 'recent-removes');
  assert.equal(below.recentWindowMayBeIncomplete, true);
  assert.equal(below.status, 'insufficient');

  // Shown removes already crossing the line are a real flag even if the
  // cap omitted still more in-window activity.
  assert.equal(row(checklistFor(make(10000), REFERENCE), 'recent-removes').status, 'flag');
});

test('missing reserve or data timestamp never becomes a clearance', () => {
  const pool = syntheticPool(many(30), { reserveUsd: null });
  const rows = checklistFor(pool, REFERENCE);
  assert.equal(row(rows, 'recent-removes').status, 'insufficient');
  assert.equal(row(rows, 'depth-to-verify').status, 'insufficient');
  assert.equal(
    row(checklistFor(syntheticPool(many(30)), 'not-a-date'), 'recent-removes').status,
    'insufficient',
  );
});
