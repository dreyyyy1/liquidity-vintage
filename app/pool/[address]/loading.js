import { Attribution } from '../../../components/ui';

// Shown while a pool page resolves, which can mean a live CoinGecko lookup
// (pool metadata plus up to 5 pages of liquidity events, 8s per request).
export default function Loading() {
  return (
    <section aria-busy="true">
      <p className="eyebrow">Solana · PumpSwap + Meteora DAMM v2</p>
      <h1 className="page-title">Loading this pool&apos;s liquidity vintage…</h1>
      <div className="state-card">
        <p role="status">
          Reading the pool and its liquidity events. A live lookup fetches up to 250 events, so it can
          take a few seconds; if it fails, a cached snapshot pool is shown instead, labelled as one.
        </p>
        <div className="skeleton" aria-hidden="true"><i /><i /><i /></div>
      </div>
      <Attribution mode="snapshot or live lookup, labelled on the pool page" />
    </section>
  );
}
