'use client';

import { useMemo, useState } from 'react';
import { usd, price, multiple, short, txUrl, accountUrl, dateTime, count } from '../lib/format';

// Kind is carried by text and a +/- sign, never by colour alone.
export default function EventTable({ events, tokenSymbol }) {
  const [hideDust, setHideDust] = useState(false);
  const [kind, setKind] = useState('all');
  const [sort, setSort] = useState('date');
  const [shown, setShown] = useState(50);

  const rows = useMemo(() => {
    const filtered = events.filter((e) => (!hideDust || e.volumeUsd >= 100) && (kind === 'all' || e.kind === kind));
    return [...filtered].sort((a, b) => (sort === 'usd' ? b.volumeUsd - a.volumeUsd : new Date(b.timestamp) - new Date(a.timestamp)));
  }, [events, hideDust, kind, sort]);

  const reset = (fn) => (v) => { fn(v); setShown(50); };
  // Status always names the original total, so a filter can never make
  // 42 of 250 read as if 42 were all there was.
  const kindRows = events.filter((e) => kind === 'all' || e.kind === kind);
  const dustHidden = hideDust ? kindRows.filter((e) => e.volumeUsd < 100).length : 0;
  const visible = Math.min(shown, rows.length);
  const remainder = rows.length - shown;
  return (
    <div>
      {/* Sticky region ends at the table, so the toolbar cannot linger
          past it into the show-more button or Methodology. */}
      <div className="event-table-region">
      <div className="controls">
        <div className="segmented" role="group" aria-label="Event kind">
          {[['all', 'All'], ['add', 'Adds'], ['remove', 'Removes']].map(([v, l]) => (
            <button key={v} type="button" aria-pressed={kind === v} className={kind === v ? 'on' : ''} onClick={() => reset(setKind)(v)}>{l}</button>
          ))}
        </div>
        <label className="toggle">
          <input type="checkbox" checked={hideDust} onChange={(e) => reset(setHideDust)(e.target.checked)} />
          Hide dust (&lt; $100)
        </label>
        <div className="segmented" role="group" aria-label="Sort events">
          {[['date', 'Newest'], ['usd', 'Largest $']].map(([v, l]) => (
            <button key={v} type="button" aria-pressed={sort === v} className={sort === v ? 'on' : ''} onClick={() => reset(setSort)(v)}>{l}</button>
          ))}
        </div>
        <span className="hint" role="status" aria-live="polite">Showing {visible} of {count(events.length, 'event')}{kind !== 'all' ? ` · ${kind}s only` : ''}{dustHidden ? ` · ${count(dustHidden, 'dust event')} hidden` : ''}</span>
      </div>
      {rows.length === 0 ? <p className="empty">No events match this filter.</p> : (<>
        <p className="table-scroll-hint">Scroll sideways for sender and transaction →</p>
        <div className="table-wrap">
          <table className="event-table">
            <caption className="visually-hidden">Liquidity events, gross USD and {tokenSymbol} price at the time, each with its Solana transaction link where a hash exists</caption>
            <thead><tr><th scope="col">Time (UTC)</th><th scope="col">Kind</th><th scope="col" className="num">Gross USD</th><th scope="col" className="num">{tokenSymbol} price then</th><th scope="col" className="num">vs shown price</th><th scope="col">Sender</th><th scope="col">Transaction</th></tr></thead>
            <tbody>
              {rows.slice(0, shown).map((e) => (
                <tr key={e.id}>
                  <td className="mono">{dateTime(e.timestamp)}</td>
                  <td><span className={`pill ${e.kind}`}>{e.kind === 'add' ? '+ add' : '− remove'}</span></td>
                  <td className="num">{usd(e.volumeUsd, e.volumeUsd < 100 ? 2 : 0)}</td>
                  <td className="num">{price(e.priceUsd)}</td>
                  <td className="num">{multiple(e.ratio)}</td>
                  <td className="mono">{e.sender ? <a href={accountUrl(e.sender)} target="_blank" rel="noreferrer">{short(e.sender)} ↗</a> : '—'}</td>
                  <td className="mono">{e.txHash ? <a href={txUrl(e.txHash)} target="_blank" rel="noreferrer">{short(e.txHash)} ↗</a> : 'no tx hash'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </>)}
      </div>
      {shown < rows.length && (
        <button type="button" className="ghost" onClick={() => setShown((n) => n + 50)}>Show {Math.min(50, remainder)} more</button>
      )}
    </div>
  );
}
