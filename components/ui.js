import Link from 'next/link';
import { analyze, directionOf, DEX_NAMES } from '../lib/vintage';
import { usdCompact, multiple, pct, dateTime, count } from '../lib/format';
import { MiniPlot } from './charts';

export function Attribution({ fetchedAt, mode }) {
  return (
    <p className="attribution">
      Data by <a href="https://www.coingecko.com" target="_blank" rel="noreferrer">CoinGecko</a> Onchain API
      {mode ? ` · ${mode}` : ''}{fetchedAt ? ` · ${dateTime(fetchedAt)}` : ''} · Solana transactions via Solscan links
    </p>
  );
}

export function HonestyNote() {
  return (
    <div className="honesty">
      <strong>Gross flow vintage, not current-liquidity age.</strong>{' '}
      Adds and removes are historical gross flows. Liquidity is fungible, swaps move reserves between
      events, and history before May 2026 is not available, so this page never claims how old the
      liquidity in the pool now is, or who owns it. Displayed reserve is CoinGecko&apos;s reported
      reserve, not guaranteed executable depth. No score, ranking, or advice.
    </div>
  );
}

export function Methodology() {
  return (
    <div className="method-grid">
      <div><p className="method-no">01</p><h3>What is counted</h3><p>Every add/remove liquidity event CoinGecko returns for the pool, newest first, capped at 5 pages of 50 (250 events). If a next cursor remains, the pool is labelled truncated and only the newest events are shown. Event USD is CoinGecko&apos;s <code>volume_in_usd</code> for both tokens combined. An event with no usable kind, timestamp, or USD size is dropped and counted, never guessed.</p></div>
      <div><p className="method-no">02</p><h3>Price bands</h3><p>Each event&apos;s token price at the time is divided by the shown price (snapshot or live, always labelled with its timestamp), then USD-weighted into &lt;0.5x, 0.5–0.9x, 0.9–1.1x, 1.1–2x and &gt;2x bands. USD weighting means dust events cannot dominate the picture; the event table also has a working hide-dust filter.</p></div>
      <div><p className="method-no">03</p><h3>Orientation</h3><p>Prices are shown for the pool&apos;s base token, unless the base is a stablecoin and the quote is not. Then the non-stable side is displayed and labelled, for example SOL in a USDC/SOL pool, because a $1 stablecoin vintage tells you nothing.</p></div>
      <div><p className="method-no">04</p><h3>Senders, not owners</h3><p>Concentration groups gross flow by transaction sender. A sender can be a wallet, router, or program, and gross share is not current ownership. Every event and cohort links to its Solana transaction where a tx hash exists, so you can check the chain yourself.</p></div>
      <div><p className="method-no">05</p><h3>Coverage limits</h3><p>CoinGecko liquidity-event coverage is Solana PumpSwap and Meteora DAMM v2, with history beginning May 2026. Some real pools return sparse or zero events; those states are shown as they are, not filled in.</p></div>
      <div><p className="method-no">06</p><h3>Dollar-weighted price</h3><p>&ldquo;VW&rdquo; weights each event price by its gross USD, so big moves count more than dust. Compared with the shown price it answers one narrow question: at roughly what price did the money that moved, move? It is not a cost basis for anyone still in the pool.</p></div>
      <div><p className="method-no">07</p><h3>Before you LP</h3><p>Five mechanical checks use only the shown events and pool fields: adds far above the shown price, sender concentration, removes in the 30 days ending at the data timestamp, coverage and dust, and depth still to prove. Every threshold is printed beside its row. A flag means investigate, not avoid; sparse history is not cleared, and there is no combined score or verdict.</p></div>
    </div>
  );
}

// Cards only ever show the cached snapshot, so they say "snapshot", not
// "now". The strip is the pool's real events — time across, price multiple
// up, dashed line at the snapshot price — never a decorative sparkline.
export function PoolCard({ pool, featured = false }) {
  const a = analyze(pool);
  const sym = a.orientation.token?.symbol;
  const direction = directionOf(a.vwAddMultiple);
  return (
    <Link className={`pool-card${featured ? ' featured' : ''}`} href={`/pool/${pool.address}`}>
      <div className="card-top">
        <h3>{pool.name}</h3>
        <span className="dex">{DEX_NAMES[pool.dex] || pool.dex}</span>
      </div>
      {/* Label space is always reserved so stats line up across a row. */}
      <p className="card-label" aria-hidden={pool.label ? undefined : 'true'}>{pool.label || '\u00a0'}</p>
      {a.events.length === 0 ? (
        <>
          <p className="card-figure"><strong>—</strong><span>no events returned</span></p>
          <p className="empty">CoinGecko returned no liquidity events for this pool in the snapshot. Displayed reserve {usdCompact(pool.reserveUsd)} is still shown, with no vintage invented.</p>
        </>
      ) : (
        <>
          <p className="card-figure">
            <strong className={direction === 'above' ? 'hot' : direction === 'below' ? 'cool' : ''}>{multiple(a.vwAddMultiple)}</strong>
            <span>VW add price{direction ? <><br />{direction} the snapshot {sym} price</> : <><br />{sym} terms</>}</span>
          </p>
          <MiniPlot events={a.events} />
          <p className="mini-caption">every event · + add ●&ensp;− remove ◆&ensp;dashed = snapshot price</p>
          <div className="card-stats">
            <div><span>Gross adds</span><strong>{usdCompact(a.grossAddUsd)}</strong><small>{count(a.adds, 'add')} · {count(a.removes, 'remove')}</small></div>
            <div><span>Top sender</span><strong>{pct(a.topSenderShare)}</strong><small>of gross flow, not ownership</small></div>
            <div><span>Displayed reserve</span><strong>{usdCompact(pool.reserveUsd)}</strong><small>{count(a.events.length, 'event')}{pool.truncated ? ' · truncated' : ''}</small></div>
          </div>
          {pool.truncated && <p className="warn">Truncated: newest {count(a.events.length, 'event')} only (250-event cap).</p>}
          {a.events.length < 30 && <p className="warn">Sparse: only {count(a.events.length, 'event')} returned. Read the transactions, not the ratios.</p>}
        </>
      )}
      <span className="open">Open vintage <span aria-hidden="true">→</span></span>
    </Link>
  );
}
