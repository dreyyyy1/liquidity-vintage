// Mock tests for the live CoinGecko adapter logic. No key, no network:
// lib/coingecko.server.js owns the key and the wire; everything that decides
// what a judge sees (parsing, pagination cap, truncation, fallback) is
// injected here as a fake getJson. Run with: npm test
import test from 'node:test';
import assert from 'node:assert/strict';
import {
  choosePoolSource, fetchLivePoolWith, parseLiquidityEvent, parsePoolResponse, toNumber,
} from '../lib/coingecko-adapter.js';
import { analyze } from '../lib/vintage.js';

const ADDRESS = 'PoolAddress1111111111111111111111111111';
const NOW = { now: () => new Date('2026-12-12T16:00:00Z') };

function poolJson(dex = 'meteora-damm-v2', attributes = {}) {
  return {
    data: {
      id: `solana_${ADDRESS}`,
      attributes: {
        name: 'ABC / SOL', address: ADDRESS, reserve_in_usd: '100000.5',
        volume_usd: { h24: '5000' }, base_token_price_usd: '2', quote_token_price_usd: '60',
        pool_created_at: '2026-06-01T00:00:00Z', ...attributes,
      },
      relationships: {
        base_token: { data: { id: 'solana_BaseToken111' } },
        quote_token: { data: { id: 'solana_So11111111111111111111111111111111111111112' } },
        dex: { data: { id: dex } },
      },
    },
    included: [
      { id: 'solana_BaseToken111', attributes: { address: 'BaseToken111', symbol: 'ABC', name: 'ABC' } },
      { id: 'solana_So11111111111111111111111111111111111111112', attributes: { address: 'So11111111111111111111111111111111111111112', symbol: 'SOL', name: 'Wrapped SOL' } },
    ],
  };
}

function event(id, attributes = {}) {
  return {
    id,
    attributes: {
      tx_hash: `tx${id}`, tx_from_address: 'Sender111', block_timestamp: '2026-11-01T00:00:00Z',
      block_number: 1, kind: 'add', volume_in_usd: '1000',
      base_token_address: 'BaseToken111', quote_token_address: 'So11111111111111111111111111111111111111112',
      base_token_amount: '250', quote_token_amount: '8',
      base_token_price_in_usd: '4', quote_token_price_in_usd: '60', ...attributes,
    },
  };
}

// Serves queued responses in order and records every requested path.
function mockGetJson(responses) {
  const calls = [];
  const getJson = async (pathname) => {
    calls.push(pathname);
    if (!responses.length) throw new Error(`unexpected request: ${pathname}`);
    return responses.shift();
  };
  return { getJson, calls };
}
const page = (data, nextCursor = null) => ({ json: { data, meta: { next_cursor: nextCursor } } });

test('supported pool: cursor pagination, dedupe, string numbers parsed', async () => {
  const { getJson, calls } = mockGetJson([
    { json: poolJson() },
    page([event('a'), event('b', { kind: 'remove', volume_in_usd: '500' })], 'cursor-2'),
    page([event('b'), event('c')], null), // cursor overlap repeats b
  ]);
  const result = await fetchLivePoolWith(getJson, ADDRESS, NOW);
  assert.equal(result.status, 'live');
  assert.equal(result.fetchedAt, '2026-12-12T16:00:00.000Z');
  assert.equal(result.pool.reserveUsd, 100000.5);
  assert.equal(result.pool.baseToken.symbol, 'ABC');
  assert.equal(result.pool.pages, 2);
  assert.equal(result.pool.truncated, false);
  assert.deepEqual(result.pool.events.map((e) => e.id), ['a', 'b', 'c']);
  assert.match(calls[0], /include=base_token,quote_token,dex/);
  assert.match(calls[1], /liquidity_events\?per_page=50$/);
  assert.match(calls[2], /cursor=cursor-2/);
  // The parsed pool feeds the same calculations as the snapshot.
  assert.equal(analyze(result.pool).vwAddMultiple, 2); // adds at $4 vs $2 shown
});

test('unsupported DEX: reported as itself, events are never requested', async () => {
  const { getJson, calls } = mockGetJson([{ json: poolJson('raydium') }]);
  const result = await fetchLivePoolWith(getJson, ADDRESS, NOW);
  assert.equal(result.status, 'unsupported');
  assert.equal(result.pool.dex, 'raydium');
  assert.equal(calls.length, 1);
  assert.equal(choosePoolSource(result, { cached: true }), 'unsupported');
});

test('not found: 404 maps to not-found, snapshot still wins when cached', async () => {
  const { getJson } = mockGetJson([{ notFound: true }]);
  const result = await fetchLivePoolWith(getJson, ADDRESS, NOW);
  assert.equal(result.status, 'not-found');
  assert.equal(choosePoolSource(result, null), 'not-found');
  assert.equal(choosePoolSource(result, { cached: true }), 'snapshot-fallback');
});

test('empty events: a supported pool with no events is live and empty, not an error', async () => {
  const { getJson } = mockGetJson([{ json: poolJson('pumpswap') }, page([], null)]);
  const result = await fetchLivePoolWith(getJson, ADDRESS, NOW);
  assert.equal(result.status, 'live');
  assert.deepEqual(result.pool.events, []);
  assert.equal(result.pool.truncated, false);
  assert.equal(analyze(result.pool).vwAddMultiple, null);
});

test('truncation: stops at 5 pages / 250 events and labels it', async () => {
  const pages = Array.from({ length: 5 }, (_, p) => page(
    Array.from({ length: 50 }, (_, i) => event(`p${p}e${i}`)),
    `cursor-${p + 2}`, // a next cursor remains even after page 5
  ));
  const { getJson, calls } = mockGetJson([{ json: poolJson() }, ...pages]);
  const result = await fetchLivePoolWith(getJson, ADDRESS, NOW);
  assert.equal(result.status, 'live');
  assert.equal(result.pool.events.length, 250);
  assert.equal(result.pool.pages, 5);
  assert.equal(result.pool.truncated, true);
  assert.equal(calls.length, 6); // 1 pool + 5 event pages, never a 6th page
});

test('no truncation when the cursor ends exactly on page 5', async () => {
  const pages = Array.from({ length: 5 }, (_, p) => page([event(`e${p}`)], p === 4 ? null : `c${p}`));
  const { getJson } = mockGetJson([{ json: poolJson() }, ...pages]);
  const result = await fetchLivePoolWith(getJson, ADDRESS, NOW);
  assert.equal(result.pool.truncated, false);
  assert.equal(result.pool.events.length, 5);
});

test('timeout / failure: pool error and mid-pagination error both fall back', async () => {
  // lib/coingecko.server.js maps an 8s abort, a transport failure, bad JSON,
  // and non-404 HTTP errors to { error }; the decision is what is tested here.
  const timedOut = mockGetJson([{ error: 'CoinGecko request timed out or failed' }]);
  const a = await fetchLivePoolWith(timedOut.getJson, ADDRESS, NOW);
  assert.equal(a.status, 'error');
  assert.equal(choosePoolSource(a, { cached: true }), 'snapshot-fallback');
  assert.equal(choosePoolSource(a, null), 'error');

  const midPage = mockGetJson([
    { json: poolJson() },
    page([event('a')], 'cursor-2'),
    { error: 'CoinGecko returned HTTP 500' },
  ]);
  const b = await fetchLivePoolWith(midPage.getJson, ADDRESS, NOW);
  assert.equal(b.status, 'error'); // never a half-paginated pool shown as live
  assert.equal(choosePoolSource(b, { cached: true }), 'snapshot-fallback');
});

test('invalid and missing fields: bad events dropped and counted, missing price kept unpriced', async () => {
  const { getJson } = mockGetJson([
    { json: poolJson() },
    page([
      event('good'),
      event('no-price', { base_token_price_in_usd: null, quote_token_price_in_usd: '' }),
      event('no-sender', { tx_from_address: null, tx_hash: null }),
      event('bad-kind', { kind: 'swap' }),
      event('bad-time', { block_timestamp: 'not-a-date' }),
      event('bad-volume', { volume_in_usd: 'lots' }),
      event('negative', { volume_in_usd: '-5' }),
      { id: 'no-attributes' },
    ], null),
  ]);
  const result = await fetchLivePoolWith(getJson, ADDRESS, NOW);
  assert.equal(result.status, 'live');
  assert.deepEqual(result.pool.events.map((e) => e.id), ['good', 'no-price', 'no-sender']);
  assert.equal(result.pool.invalidEvents, 5);
  const a = analyze(result.pool);
  assert.equal(a.unpricedCount, 1); // excluded from price math, not priced at $0
  assert.equal(a.vwAddMultiple, 2);
});

test('malformed responses: missing pool data, missing dex, non-array events', async () => {
  for (const json of [{}, { data: null }, { data: { attributes: {} } }]) {
    const { getJson } = mockGetJson([{ json }]);
    // eslint-disable-next-line no-await-in-loop
    assert.equal((await fetchLivePoolWith(getJson, ADDRESS, NOW)).status, 'error');
  }
  const { getJson } = mockGetJson([{ json: poolJson() }, { json: { data: 'nope' } }]);
  assert.equal((await fetchLivePoolWith(getJson, ADDRESS, NOW)).status, 'error');
  assert.equal(parsePoolResponse(null, ADDRESS), null);
  assert.equal(parseLiquidityEvent(null), null);
});

test('missing pool numbers become null, never 0', () => {
  const pool = parsePoolResponse(
    poolJson('pumpswap', { reserve_in_usd: null, volume_usd: {}, base_token_price_usd: '' }),
    ADDRESS,
  );
  assert.equal(pool.reserveUsd, null);
  assert.equal(pool.volumeH24Usd, null);
  assert.equal(pool.basePriceUsd, null);
  assert.equal(toNumber('0'), 0);
  assert.equal(toNumber('NaN'), null);
});

test('stable-base pool is shown from the non-stable side', () => {
  const pool = parsePoolResponse(poolJson(), ADDRESS);
  pool.baseToken = { address: 'Usdc111', symbol: 'USDC' };
  pool.basePriceUsd = 1;
  pool.events = [parseLiquidityEvent(event('a', {
    base_token_address: 'Usdc111', base_token_price_in_usd: '1', quote_token_price_in_usd: '120',
  }))];
  const a = analyze(pool);
  assert.equal(a.orientation.flipped, true);
  assert.equal(a.orientation.token.symbol, 'SOL');
  assert.equal(a.vwAddMultiple, 2); // SOL $120 then vs $60 shown, not the $1 stablecoin
});
