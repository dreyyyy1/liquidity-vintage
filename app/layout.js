import Link from 'next/link';
import './globals.css';

export const metadata = {
  title: 'Liquidity Vintage — at what prices did liquidity enter and leave?',
  description: 'Gross liquidity-flow vintage for Solana PumpSwap and Meteora DAMM v2 pools, from CoinGecko Onchain liquidity events, with a Solana transaction link for every event that carries a hash.',
};

export default function RootLayout({ children }) {
  return (
    <html lang="en">
      <body>
        <a className="skip" href="#main">Skip to content</a>
        <header className="site-header">
          <Link href="/" className="brand"><span className="brand-mark" aria-hidden="true" />Liquidity Vintage</Link>
          <nav aria-label="Main">
            <Link href="/#pools">Pools</Link>
            <Link href="/#methodology">Methodology</Link>
            <span className="nav-note">Solana · PumpSwap + Meteora DAMM v2</span>
          </nav>
        </header>
        <main id="main">{children}</main>
        <footer>
          <p>Data by <a href="https://www.coingecko.com" target="_blank" rel="noreferrer">CoinGecko</a>. Gross historical liquidity flows only — not the age or ownership of current liquidity, not financial advice.</p>
        </footer>
      </body>
    </html>
  );
}
