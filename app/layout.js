import Link from 'next/link';
import { Fraunces, Inter } from 'next/font/google';
import './globals.css';

// Self-hosted at build time by next/font (no runtime font request):
// Fraunces for the editorial display voice, Inter for data and UI.
const display = Fraunces({
  subsets: ['latin'], style: ['normal', 'italic'],
  variable: '--font-display', display: 'swap',
  fallback: ['Georgia', 'Times New Roman', 'serif'],
});
const sans = Inter({
  subsets: ['latin'], variable: '--font-sans', display: 'swap',
  fallback: ['system-ui', '-apple-system', 'Segoe UI', 'Roboto', 'sans-serif'],
});

export const metadata = {
  title: 'Liquidity Vintage — at what prices did liquidity enter and leave?',
  description: 'Gross liquidity-flow vintage for Solana PumpSwap and Meteora DAMM v2 pools, from CoinGecko Onchain liquidity events, with a Solana transaction link for every event that carries a hash.',
};

export default function RootLayout({ children }) {
  return (
    <html lang="en" className={`${display.variable} ${sans.variable}`}>
      <body>
        <a className="skip" href="#main">Skip to content</a>
        <header className="site-header">
          <Link href="/" className="brand">
            <svg className="brand-mark" viewBox="0 0 34 34" aria-hidden="true">
              <rect width="34" height="34" rx="9" fill="#12263f" />
              <line x1="5" x2="29" y1="22" y2="22" stroke="#f2b33d" strokeWidth="1.6" strokeDasharray="3 3" />
              <circle cx="12" cy="11" r="5" fill="#2fd3ae" />
              <polygon points="24,15 28.5,19.5 24,24 19.5,19.5" fill="#ff7a66" />
              <circle cx="25" cy="8.5" r="2.4" fill="#2fd3ae" />
            </svg>
            Liquidity&nbsp;Vintage
          </Link>
          <nav aria-label="Main">
            <Link href="/#pools">Pools</Link>
            <Link href="/#methodology">Methodology</Link>
            <span className="nav-note">Solana · PumpSwap + Meteora DAMM v2</span>
          </nav>
        </header>
        <main id="main">{children}</main>
        <footer>
          <p className="footer-brand">Liquidity Vintage</p>
          <p>Data by <a href="https://www.coingecko.com" target="_blank" rel="noreferrer">CoinGecko</a>. Gross historical liquidity flows only — not the age or ownership of current liquidity, not financial advice.</p>
        </footer>
      </body>
    </html>
  );
}
