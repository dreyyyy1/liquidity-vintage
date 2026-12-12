// Build data/snapshot.json from the cached 2026-12-12 CoinGecko probe.
// No API key and no network: this only reads cached provider responses.
// Usage: node scripts/build-snapshot.mjs [probe-dir]
// Default probe dir: ../long-tail-probe (relative to this project).
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const probe = path.resolve(process.argv[2] || path.join(root, '..', 'long-tail-probe'));
const read = (f) => JSON.parse(fs.readFileSync(path.join(probe, f), 'utf8'));
const sample = read('sample.json');

// Curated order: three demo pools first, then the other pools that passed
// the probe screen, then one empty and one sparse pool as honest coverage
// examples. Selection is by pool name in the probe sample; every number in
// the app is recomputed from the cached events below.
const CURATED = [
  ['WHX / ANTFUN', 'featured', 'High-price vintage'],
  ['ETCHY / WBTC', 'featured', 'Low-price adds · truncated history'],
  ['XFEE / SOL', 'featured', 'Sender concentration'],
  ['PUMP / USDC', 'curated', null],
  ['USDC / SOL', 'curated', 'Stable-base pool, shown from the SOL side'],
  ['CATE / SOL', 'curated', null],
  ['MET / USDC', 'curated', null],
  ['1WIN / SOL', 'curated', null],
  ['RIV / SOL', 'curated', null],
  ['RTP.BET / SOL', 'coverage-empty', 'Coverage example: no events returned'],
  ['JOB / SOL', 'coverage-sparse', 'Coverage example: sparse events'],
];

function loadEvents(address) {
  const events = [];
  const ids = new Set();
  let pages = 0;
  let truncated = false;
  for (let p = 1; p <= 5; p += 1) {
    const file = path.join(probe, `events-${address}-p${p}.json`);
    if (!fs.existsSync(file)) break;
    const cached = JSON.parse(fs.readFileSync(file, 'utf8'));
    if (!cached.ok) break;
    pages += 1;
    for (const item of cached.data?.data || []) {
      if (ids.has(item.id)) continue;
      ids.add(item.id);
      const a = item.attributes;
      events.push({
        id: item.id,
        txHash: a.tx_hash || null,
        sender: a.tx_from_address || null,
        timestamp: a.block_timestamp,
        blockNumber: a.block_number ?? null,
        kind: a.kind,
        volumeUsd: Number(a.volume_in_usd),
        baseTokenAddress: a.base_token_address,
        quoteTokenAddress: a.quote_token_address,
        baseAmount: Number(a.base_token_amount),
        quoteAmount: Number(a.quote_token_amount),
        basePriceUsd: Number(a.base_token_price_in_usd),
        quotePriceUsd: Number(a.quote_token_price_in_usd),
      });
    }
    truncated = Boolean(cached.data?.meta?.next_cursor && p === 5);
  }
  events.sort((a, b) => new Date(b.timestamp) - new Date(a.timestamp));
  return { events, pages, truncated };
}

// Probe screen, recomputed (same rule as the probe analysis): at least 30
// events, 8 distinct senders, 5 adds, 5 removes, 14 days of span.
function passes(events) {
  if (!events.length) return false;
  const ts = events.map((e) => new Date(e.timestamp).getTime());
  const spanDays = (Math.max(...ts) - Math.min(...ts)) / 86400000;
  return events.length >= 30
    && new Set(events.map((e) => e.sender)).size >= 8
    && events.filter((e) => e.kind === 'add').length >= 5
    && events.filter((e) => e.kind === 'remove').length >= 5
    && spanDays >= 14;
}

const all = sample.map((s) => ({ sample: s, ...loadEvents(s.address) }));
const cacheFiles = fs.readdirSync(probe).filter((f) => /^(events|megafilter)-.*\.json$/.test(f));
const mtimes = cacheFiles.map((f) => fs.statSync(path.join(probe, f)).mtimeMs);

const pools = CURATED.map(([name, role, label]) => {
  const found = all.find((x) => x.sample.name === name);
  if (!found) throw new Error(`Curated pool not in probe sample: ${name}`);
  const s = found.sample;
  return {
    dex: s.dex,
    name: s.name,
    address: s.address,
    reserveUsd: s.reserve_in_usd,
    volumeH24Usd: s.volume_h24_usd,
    basePriceUsd: s.base_token_price_usd,
    quotePriceUsd: s.quote_token_price_usd,
    poolCreatedAt: s.pool_created_at,
    baseToken: s.base_token,
    quoteToken: s.quote_token,
    pages: found.pages,
    truncated: found.truncated,
    role,
    label,
    events: found.events,
  };
});

const snapshot = {
  source: 'CoinGecko Onchain API (megafilter + pool liquidity events), cached probe responses',
  network: 'solana',
  fetchedAtStart: new Date(Math.min(...mtimes)).toISOString(),
  fetchedAt: new Date(Math.max(...mtimes)).toISOString(),
  probe: {
    poolsProbed: all.length,
    poolsPassed: all.filter((x) => passes(x.events)).length,
    eventsCached: all.reduce((n, x) => n + x.events.length, 0),
    screen: '>=30 events, >=8 senders, >=5 adds, >=5 removes, >=14 days span',
    eventPageCap: 5,
    eventsPerPage: 50,
  },
  pools,
};

fs.mkdirSync(path.join(root, 'data'), { recursive: true });
fs.writeFileSync(path.join(root, 'data', 'snapshot.json'), `${JSON.stringify(snapshot, null, 1)}\n`);
console.log(`snapshot: ${pools.length} pools, ${pools.reduce((n, p) => n + p.events.length, 0)} curated events; probe ${snapshot.probe.poolsPassed}/${snapshot.probe.poolsProbed} passed, ${snapshot.probe.eventsCached} events cached; fetched ${snapshot.fetchedAtStart} .. ${snapshot.fetchedAt}`);
