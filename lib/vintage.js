// Gross liquidity-flow vintage calculations. Pure functions over pool
// metadata + liquidity events; used identically for snapshot and live data.
// This describes gross adds/removes that happened. It never claims the age
// or ownership of the liquidity that is in the pool today.

export const BANDS = ['<0.5x', '0.5-0.9x', '0.9-1.1x', '1.1-2x', '>2x'];
export const BAND_LABELS = {
  '<0.5x': 'under half the shown price',
  '0.5-0.9x': 'below the shown price',
  '0.9-1.1x': 'near the shown price',
  '1.1-2x': 'above the shown price',
  '>2x': 'more than double',
};

// Plain direction for a volume-weighted multiple, using the same 0.9-1.1x
// "near" window as the bands.
export function directionOf(multiple) {
  if (!Number.isFinite(multiple)) return null;
  if (multiple > 1.1) return 'above';
  if (multiple < 0.9) return 'below';
  return 'near';
}
const STABLES = new Set(['USDC', 'USDT', 'USDS', 'USDE', 'DAI', 'PYUSD', 'FDUSD', 'USDC.E', 'USD1', 'USDD', 'TUSD', 'BUSD', 'FRAX', 'LUSD', 'CRVUSD']);

export const DEX_NAMES = { pumpswap: 'PumpSwap', 'meteora-damm-v2': 'Meteora DAMM v2' };
export const SUPPORTED_DEXES = Object.keys(DEX_NAMES);

// Price orientation: if the base token is a stablecoin and the quote is not,
// display the non-stable side (e.g. a USDC/SOL pool is shown in SOL terms),
// clearly labelled by the caller. Otherwise display the base token.
export function orientation(pool) {
  const baseStable = STABLES.has(String(pool.baseToken?.symbol || '').toUpperCase());
  const quoteStable = STABLES.has(String(pool.quoteToken?.symbol || '').toUpperCase());
  if (baseStable && !quoteStable) {
    return { side: 'quote', token: pool.quoteToken, currentPriceUsd: pool.quotePriceUsd, flipped: true, bothStable: false };
  }
  return { side: 'base', token: pool.baseToken, currentPriceUsd: pool.basePriceUsd, flipped: false, bothStable: baseStable && quoteStable };
}

function eventPrice(event, tokenAddress) {
  if (event.baseTokenAddress === tokenAddress) return event.basePriceUsd;
  if (event.quoteTokenAddress === tokenAddress) return event.quotePriceUsd;
  return null; // unmatched: excluded from price math, counted in coverage
}

function bandOf(ratio) {
  if (ratio < 0.5) return '<0.5x';
  if (ratio < 0.9) return '0.5-0.9x';
  if (ratio <= 1.1) return '0.9-1.1x';
  if (ratio <= 2) return '1.1-2x';
  return '>2x';
}

const sum = (xs) => xs.reduce((n, x) => n + x, 0);

export function analyze(pool) {
  const o = orientation(pool);
  const events = (pool.events || []).map((e) => {
    const priceUsd = eventPrice(e, o.token?.address);
    const ratio = Number.isFinite(priceUsd) && o.currentPriceUsd ? priceUsd / o.currentPriceUsd : null;
    return { ...e, priceUsd, ratio, band: ratio != null ? bandOf(ratio) : null };
  }).sort((a, b) => new Date(b.timestamp) - new Date(a.timestamp));

  const adds = events.filter((e) => e.kind === 'add');
  const removes = events.filter((e) => e.kind === 'remove');
  const gross = (xs) => sum(xs.map((e) => e.volumeUsd || 0));
  const vw = (xs) => {
    const priced = xs.filter((e) => Number.isFinite(e.priceUsd));
    const g = gross(priced);
    return g ? sum(priced.map((e) => e.volumeUsd * e.priceUsd)) / g : null;
  };

  const bands = BANDS.map((band) => ({
    band,
    addUsd: gross(adds.filter((e) => e.band === band)),
    removeUsd: gross(removes.filter((e) => e.band === band)),
    addCount: adds.filter((e) => e.band === band).length,
    removeCount: removes.filter((e) => e.band === band).length,
  }));

  // Monthly cohorts, oldest first, each carrying its largest event so the
  // UI can link the cohort to a real Solana transaction.
  const byMonth = new Map();
  for (const e of events) {
    const month = String(e.timestamp).slice(0, 7);
    if (!byMonth.has(month)) byMonth.set(month, []);
    byMonth.get(month).push(e);
  }
  const months = [...byMonth.entries()].sort(([a], [b]) => a.localeCompare(b)).map(([month, xs]) => ({
    month,
    addUsd: gross(xs.filter((e) => e.kind === 'add')),
    removeUsd: gross(xs.filter((e) => e.kind === 'remove')),
    count: xs.length,
    senders: new Set(xs.map((e) => e.sender).filter(Boolean)).size,
    largest: xs.reduce((m, e) => (!m || e.volumeUsd > m.volumeUsd ? e : m), null),
  }));

  const senderMap = new Map();
  for (const e of events) {
    if (!e.sender) continue;
    const s = senderMap.get(e.sender) || { sender: e.sender, grossUsd: 0, addUsd: 0, removeUsd: 0, count: 0, largest: null };
    s.grossUsd += e.volumeUsd || 0;
    if (e.kind === 'add') s.addUsd += e.volumeUsd || 0; else s.removeUsd += e.volumeUsd || 0;
    s.count += 1;
    if (!s.largest || e.volumeUsd > s.largest.volumeUsd) s.largest = e;
    senderMap.set(e.sender, s);
  }
  const totalGross = gross(events);
  const senders = [...senderMap.values()].sort((a, b) => b.grossUsd - a.grossUsd)
    .map((s) => ({ ...s, share: totalGross ? s.grossUsd / totalGross : 0 }));

  const volumes = events.map((e) => e.volumeUsd || 0).sort((a, b) => a - b);
  const median = volumes.length
    ? (volumes.length % 2 ? volumes[(volumes.length - 1) / 2] : (volumes[volumes.length / 2 - 1] + volumes[volumes.length / 2]) / 2)
    : null;
  const vwAdd = vw(adds);
  const vwRemove = vw(removes);

  return {
    orientation: o,
    events,
    adds: adds.length,
    removes: removes.length,
    grossAddUsd: gross(adds),
    grossRemoveUsd: gross(removes),
    totalGrossUsd: totalGross,
    vwAddUsd: vwAdd,
    vwRemoveUsd: vwRemove,
    vwAddMultiple: vwAdd != null && o.currentPriceUsd ? vwAdd / o.currentPriceUsd : null,
    vwRemoveMultiple: vwRemove != null && o.currentPriceUsd ? vwRemove / o.currentPriceUsd : null,
    bands,
    months,
    senders,
    topSenderShare: senders[0]?.share ?? null,
    top3SenderShare: senders.length ? sum(senders.slice(0, 3).map((s) => s.share)) : null,
    medianEventUsd: median,
    dustCount: events.filter((e) => (e.volumeUsd || 0) < 100).length,
    unpricedCount: events.filter((e) => !Number.isFinite(e.priceUsd)).length,
    first: events.length ? events[events.length - 1].timestamp : null,
    last: events.length ? events[0].timestamp : null,
    largestRemove: removes.reduce((m, e) => (!m || e.volumeUsd > m.volumeUsd ? e : m), null),
    largestAdd: adds.reduce((m, e) => (!m || e.volumeUsd > m.volumeUsd ? e : m), null),
  };
}
