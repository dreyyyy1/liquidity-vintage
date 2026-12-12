import 'server-only';
import { fetchLivePoolWith } from './coingecko-adapter';

// Server-only CoinGecko Onchain transport. The key comes from the deployment
// environment (COINGECKO_API_KEY), is sent only as the x-cg-pro-api-key
// header to pro-api.coingecko.com, and never reaches client code, logs, or
// the repository. Without a key the app runs entirely from the snapshot.
// Response parsing, pagination, and fallback decisions live in
// lib/coingecko-adapter.js, where they are mock-tested without a key.
//
// Endpoints (CoinGecko Pro, base https://pro-api.coingecko.com/api/v3):
//   GET /onchain/networks/solana/pools/{address}?include=base_token,quote_token,dex
//   GET /onchain/networks/solana/pools/{address}/liquidity_events?per_page=50[&cursor=...]
// Liquidity events are capped at 5 pages (250 events, newest first).

const BASE = 'https://pro-api.coingecko.com/api/v3';
const TIMEOUT_MS = 8000;

export const hasServerKey = () => Boolean(process.env.COINGECKO_API_KEY);

async function getJson(pathname) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), TIMEOUT_MS);
  try {
    const res = await fetch(`${BASE}${pathname}`, {
      headers: { accept: 'application/json', 'x-cg-pro-api-key': process.env.COINGECKO_API_KEY },
      signal: controller.signal,
      next: { revalidate: 300 },
    });
    if (res.status === 404) return { notFound: true };
    if (!res.ok) return { error: `CoinGecko returned HTTP ${res.status}` };
    return { json: await res.json() };
  } catch {
    // Timeout (abort), transport failure, or unparseable JSON. The message
    // deliberately carries no request detail, and the caller falls back to
    // the labelled snapshot when one exists.
    return { error: 'CoinGecko request timed out or failed' };
  } finally {
    clearTimeout(timer);
  }
}

export async function fetchLivePool(address) {
  if (!hasServerKey()) return { status: 'no-key' };
  return fetchLivePoolWith(getJson, address);
}
