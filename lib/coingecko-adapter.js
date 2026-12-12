import { SUPPORTED_DEXES } from './vintage.js';

// Pure / dependency-injected CoinGecko response handling. This module knows
// nothing about the API key: lib/coingecko.server.js supplies a getJson
// function that attaches the server-only key, and tests supply mocks.
// Nothing here performs network I/O by itself.

export const EVENT_PAGE_CAP = 5;
export const EVENTS_PER_PAGE = 50;

// CoinGecko sends numbers as strings. Missing, empty, or non-finite values
// become null (never 0, which would silently corrupt price math).
export function toNumber(value) {
  if (value == null || value === '') return null;
  const n = Number(value);
  return Number.isFinite(n) ? n : null;
}

function tokenFrom(included, relationship) {
  const id = relationship?.data?.id || '';
  const found = (included || []).find((x) => x.id === id);
  return {
    id,
    address: found?.attributes?.address || id.replace(/^solana_/, ''),
    symbol: found?.attributes?.symbol || '?',
    name: found?.attributes?.name || found?.attributes?.symbol || '?',
  };
}

// Returns a pool object, or null when the response has no usable pool
// (missing data, attributes, or dex relationship).
export function parsePoolResponse(json, address) {
  const item = json?.data;
  const dex = item?.relationships?.dex?.data?.id;
  if (!item || !item.attributes || !dex) return null;
  const a = item.attributes;
  return {
    dex,
    name: a.name || address,
    address: a.address || address,
    reserveUsd: toNumber(a.reserve_in_usd),
    volumeH24Usd: toNumber(a.volume_usd?.h24),
    basePriceUsd: toNumber(a.base_token_price_usd),
    quotePriceUsd: toNumber(a.quote_token_price_usd),
    poolCreatedAt: a.pool_created_at || null,
    baseToken: tokenFrom(json.included, item.relationships?.base_token),
    quoteToken: tokenFrom(json.included, item.relationships?.quote_token),
    pages: 0,
    truncated: false,
    invalidEvents: 0,
    role: 'live',
    label: null,
    events: [],
  };
}

// Returns a normalized event, or null when the event cannot be used honestly
// (unknown kind, unparseable timestamp, or missing/negative USD volume).
// A missing token price is kept as null: lib/vintage.js excludes it from
// price math and counts it, instead of inventing a price.
export function parseLiquidityEvent(ev) {
  const e = ev?.attributes;
  if (!e) return null;
  const kind = String(e.kind || '').toLowerCase();
  const timestamp = e.block_timestamp;
  const volumeUsd = toNumber(e.volume_in_usd);
  const id = ev.id || (e.tx_hash && timestamp ? `${e.tx_hash}_${timestamp}_${kind}` : null);
  if (!id || !['add', 'remove'].includes(kind)) return null;
  if (!timestamp || !Number.isFinite(Date.parse(timestamp))) return null;
  if (volumeUsd == null || volumeUsd < 0) return null;
  return {
    id,
    txHash: e.tx_hash || null,
    sender: e.tx_from_address || null,
    timestamp,
    blockNumber: e.block_number ?? null,
    kind,
    volumeUsd,
    baseTokenAddress: e.base_token_address || null,
    quoteTokenAddress: e.quote_token_address || null,
    baseAmount: toNumber(e.base_token_amount),
    quoteAmount: toNumber(e.quote_token_amount),
    basePriceUsd: toNumber(e.base_token_price_in_usd),
    quotePriceUsd: toNumber(e.quote_token_price_in_usd),
  };
}

// getJson(pathname) resolves to { json } | { notFound: true } | { error }.
// Timeouts and transport failures arrive here as { error }, so the fallback
// behaviour is identical (and testable) whatever went wrong on the wire.
export async function fetchLivePoolWith(getJson, address, { now = () => new Date() } = {}) {
  const poolRes = await getJson(
    `/onchain/networks/solana/pools/${encodeURIComponent(address)}?include=base_token,quote_token,dex`,
  );
  if (poolRes.notFound) return { status: 'not-found' };
  if (poolRes.error) return { status: 'error', error: poolRes.error };
  const pool = parsePoolResponse(poolRes.json, address);
  if (!pool) return { status: 'error', error: 'Unexpected CoinGecko pool response' };
  if (!SUPPORTED_DEXES.includes(pool.dex)) {
    return { status: 'unsupported', pool, fetchedAt: now().toISOString() };
  }

  let cursor = null;
  const ids = new Set();
  for (let page = 1; page <= EVENT_PAGE_CAP; page += 1) {
    const q = new URLSearchParams({ per_page: String(EVENTS_PER_PAGE), ...(cursor ? { cursor } : {}) });
    // Sequential by design: each page needs the previous cursor.
    // eslint-disable-next-line no-await-in-loop
    const res = await getJson(`/onchain/networks/solana/pools/${encodeURIComponent(address)}/liquidity_events?${q}`);
    if (res.error || res.notFound) return { status: 'error', error: res.error || 'Liquidity events not found', pool };
    if (!Array.isArray(res.json?.data)) return { status: 'error', error: 'Unexpected CoinGecko liquidity-events response', pool };
    pool.pages = page;
    for (const raw of res.json.data) {
      const event = parseLiquidityEvent(raw);
      if (!event) { pool.invalidEvents += 1; continue; }
      if (ids.has(event.id)) continue; // cursor overlap, not an invalid event
      ids.add(event.id);
      pool.events.push(event);
    }
    const next = res.json?.meta?.next_cursor;
    cursor = typeof next === 'string' && next ? next : null;
    pool.truncated = Boolean(cursor && page === EVENT_PAGE_CAP);
    if (!cursor) break;
  }
  return { status: 'live', pool, fetchedAt: now().toISOString() };
}

// What the pool page should show for a live attempt. A labelled cached
// snapshot always beats an error screen; an unsupported DEX is reported as
// itself even if the pool was once cached.
export function choosePoolSource(live, cached) {
  if (live.status === 'live') return 'live';
  if (live.status === 'unsupported') return 'unsupported';
  if (cached) return 'snapshot-fallback';
  if (live.status === 'not-found') return 'not-found';
  return 'error';
}
