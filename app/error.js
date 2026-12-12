'use client';

import Link from 'next/link';

// Last-resort boundary. Expected data problems (unsupported DEX, unknown
// pool, empty events, failed lookup) have their own states on the pool page
// and never reach this.
export default function Error({ reset }) {
  return (
    <section>
      <p className="eyebrow">Liquidity Vintage</p>
      <h1 className="page-title">Something broke rendering this page</h1>
      <div className="state-card">
        <p>No numbers are shown rather than wrong ones. Try again, or open a snapshot pool, which needs no key and no network.</p>
        <div className="cta-row">
          <button type="button" onClick={() => reset()}>Try again</button>
          <Link className="cta" href="/#pools">Open a snapshot pool</Link>
        </div>
      </div>
      <p className="attribution">Data by <a href="https://www.coingecko.com" target="_blank" rel="noreferrer">CoinGecko</a> Onchain API</p>
    </section>
  );
}
