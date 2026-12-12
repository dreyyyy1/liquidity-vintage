export const usd = (n, digits = 0) => (n == null || !Number.isFinite(n) ? '—'
  : `$${Number(n).toLocaleString('en-US', { minimumFractionDigits: digits, maximumFractionDigits: digits })}`);

export const usdCompact = (n) => {
  if (n == null || !Number.isFinite(n)) return '—';
  if (Math.abs(n) >= 1e6) return `$${(n / 1e6).toFixed(2)}M`;
  if (Math.abs(n) >= 1e3) return `$${(n / 1e3).toFixed(1)}k`;
  return usd(n, n < 100 ? 2 : 0);
};

export function price(n) {
  if (n == null || !Number.isFinite(n)) return '—';
  if (n >= 1000) return usd(n, 2);
  if (n >= 1) return `$${n.toFixed(4).replace(/0+$/, '').replace(/\.$/, '')}`;
  return `$${Number(n.toPrecision(4))}`;
}

// "1 event", "2 events". Pass a third argument for irregular plurals.
export const count = (n, singular, plural = `${singular}s`) => `${n} ${n === 1 ? singular : plural}`;
export const multiple = (n) => (n == null || !Number.isFinite(n) ? '—' : `${n.toFixed(2)}x`);
export const pct = (share, digits = 1) => (share == null || !Number.isFinite(share) ? '—' : `${(share * 100).toFixed(digits)}%`);
export const short = (a) => (a ? `${a.slice(0, 4)}…${a.slice(-4)}` : '—');
export const txUrl = (h) => `https://solscan.io/tx/${h}`;
export const accountUrl = (a) => `https://solscan.io/account/${a}`;
export const date = (t) => (t ? String(t).slice(0, 10) : '—');
export const dateTime = (t) => (t ? `${String(t).replace('T', ' ').slice(0, 16)} UTC` : '—');
export const monthLabel = (m) => {
  const [y, mo] = m.split('-');
  return `${['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'][Number(mo) - 1]} ${y}`;
};
