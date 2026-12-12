// Pins the demo numbers quoted on the home page and in the README to the
// cached snapshot they are recomputed from. If the snapshot is ever
// refreshed, this fails loudly instead of letting the copy go stale.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { analyze } from '../lib/vintage.js';

const snapshot = JSON.parse(readFileSync(new URL('../data/snapshot.json', import.meta.url), 'utf8'));
const pool = (name) => snapshot.pools.find((p) => p.name === name);
const near = (actual, expected, tolerance) => assert.ok(
  Math.abs(actual - expected) <= tolerance, `${actual} is not within ${tolerance} of ${expected}`,
);

test('snapshot window and probe counts', () => {
  assert.equal(snapshot.fetchedAtStart.slice(0, 16), '2026-12-12T15:38');
  assert.equal(snapshot.fetchedAt.slice(0, 16), '2026-12-12T15:39');
  assert.deepEqual(
    [snapshot.probe.poolsProbed, snapshot.probe.poolsPassed, snapshot.probe.eventsCached],
    [20, 9, 1595],
  );
  assert.equal(snapshot.pools.length, 11); // 9 that passed + empty + sparse
});

test('WHX / ANTFUN: every gross add above 2x the snapshot price', () => {
  const p = pool('WHX / ANTFUN');
  const a = analyze(p);
  assert.equal(p.address, 'A6BkiDaFm1mjYDWjkXE5G1AtzxUsY1w2vfCtLYxswPsm');
  assert.equal(p.truncated, false);
  assert.deepEqual([a.events.length, a.adds, a.removes, a.senders.length], [51, 35, 16, 15]);
  assert.equal(a.first.slice(0, 10), '2026-07-24');
  assert.equal(a.last.slice(0, 10), '2026-12-10');
  near(a.vwAddMultiple, 3.1713, 0.0001);
  near(a.vwRemoveMultiple, 2.1166, 0.0001);
  near(a.grossAddUsd, 3145092.04, 0.01);
  near(a.grossRemoveUsd, 2105239.52, 0.01);
  near(p.reserveUsd, 759322.25, 0.01);
  near(a.topSenderShare, 0.4065, 0.0001);
  const over2x = a.bands.find((b) => b.band === '>2x');
  near(over2x.addUsd, a.grossAddUsd, 0.01);
  assert.equal(over2x.addCount, 35);
});

test('ETCHY / WBTC: low-price adds, truncated at the newest 250', () => {
  const p = pool('ETCHY / WBTC');
  const a = analyze(p);
  assert.equal(p.truncated, true);
  assert.deepEqual([a.events.length, a.adds, a.removes], [250, 191, 59]);
  assert.equal(a.first.slice(0, 10), '2026-10-19');
  near(a.vwAddMultiple, 0.2267, 0.0001);
  near(a.vwRemoveMultiple, 0.1947, 0.0001);
  near(a.grossAddUsd, 86864.05, 0.01);
  near(p.reserveUsd, 196049.63, 0.01);
  assert.equal(a.dustCount, 208);
});

test('XFEE / SOL: near the snapshot price, one sender dominates gross flow', () => {
  const p = pool('XFEE / SOL');
  const a = analyze(p);
  assert.equal(p.truncated, false);
  assert.deepEqual([a.events.length, a.adds, a.removes, a.senders.length], [207, 183, 24, 26]);
  near(a.vwAddMultiple, 0.9823, 0.0001);
  near(a.topSenderShare, 0.7829, 0.0001);
  near(a.top3SenderShare, 0.9272, 0.0001);
  near(a.grossAddUsd, 266260.29, 0.01);
  near(p.reserveUsd, 456518.44, 0.01);
});

test('coverage examples stay empty and sparse', () => {
  assert.equal(analyze(pool('RTP.BET / SOL')).events.length, 0);
  const job = analyze(pool('JOB / SOL'));
  assert.deepEqual([job.events.length, job.adds, job.removes, job.senders.length], [2, 1, 1, 1]);
});

test('every snapshot event is priced and carries a Solana tx hash', () => {
  for (const p of snapshot.pools) {
    const a = analyze(p);
    assert.equal(a.unpricedCount, 0, p.name);
    assert.ok(a.events.every((e) => e.txHash && e.sender), p.name);
    assert.ok(a.events.length <= 250, p.name);
  }
});
