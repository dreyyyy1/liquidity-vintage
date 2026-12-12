import Link from 'next/link';
import { Attribution } from '../components/ui';
import snapshot from '../lib/snapshot';

export default function NotFound() {
  return (
    <section>
      <p className="eyebrow">Liquidity Vintage</p>
      <h1 className="page-title">No page here</h1>
      <div className="state-card">
        <p>Pool pages live at <code>/pool/&lt;solana-pool-address&gt;</code>.</p>
        <div className="cta-row">
          <Link className="cta primary" href="/#pools">Browse snapshot pools</Link>
          <Link className="cta" href="/#check">Paste a pool address</Link>
        </div>
      </div>
      <Attribution fetchedAt={snapshot.fetchedAt} mode="cached snapshot" />
    </section>
  );
}
