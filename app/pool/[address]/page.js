import Link from 'next/link';
import snapshot, { snapshotPool } from '../../../lib/snapshot';
import { fetchLivePool, hasServerKey } from '../../../lib/coingecko.server';
import { choosePoolSource } from '../../../lib/coingecko-adapter';
import { analyze, BAND_LABELS, directionOf, DEX_NAMES } from '../../../lib/vintage';
import { usd, usdCompact, price, multiple, pct, short, txUrl, accountUrl, date, dateTime, monthLabel, count } from '../../../lib/format';
import EventTable from '../../../components/EventTable';
import { Attribution, HonestyNote, Methodology, PoolCard } from '../../../components/ui';

export const dynamic = 'force-dynamic';

// Per-pool tab title from the snapshot only: metadata must never spend a
// live CoinGecko call, so an uncached pool keeps the generic title.
export async function generateMetadata({ params }) {
  const { address } = await params;
  const cached = snapshotPool(address);
  if (!cached) return { title: 'Pool vintage — Liquidity Vintage' };
  return {
    title: `${cached.name} — Liquidity Vintage`,
    description: `At what prices and times liquidity entered and left ${cached.name} on Solana, from CoinGecko liquidity events. Gross historical flows, not current ownership.`,
  };
}

const BASE58 = /^[1-9A-HJ-NP-Za-km-z]{32,44}$/;

function State({ title, children }) {
  return (
    <section>
      <p className="eyebrow"><Link href="/">← All pools</Link></p>
      <h1 className="page-title">{title}</h1>
      <div className="state-card">{children}</div>
      <h2>Curated pools you can open now</h2>
      <div className="grid three">{snapshot.pools.filter((p) => p.role === 'featured').map((p) => <PoolCard key={p.address} pool={p} />)}</div>
      <Attribution fetchedAt={snapshot.fetchedAt} mode="cached snapshot" />
    </section>
  );
}

// Decorative: the exact USD figure and event count sit next to every bar,
// and adds/removes differ by label and pattern, not colour alone.
function Bar({ value, max, kind }) {
  // Exact width, no minimum: a floor would exaggerate tiny flow. Values
  // too small to see are labelled in text by FlowLine instead.
  return (
    <div className="bar-track" aria-hidden="true">
      <div className={`bar ${kind}`} style={{ width: `${max ? (value / max) * 100 : 0}%` }} />
    </div>
  );
}

function FlowLine({ kind, value, max, children }) {
  return (
    <div className="bar-line">
      <span className={`bar-label ${kind}-text`}>{kind === 'add' ? '+ Adds' : '− Removes'}</span>
      <Bar value={value} max={max} kind={kind} />
      <span>{children}{value > 0 && max && value / max < 0.01 ? <span className="sub-scale"> · bar below visible scale</span> : null}</span>
    </div>
  );
}

function Legend() {
  return (
    <p className="legend">
      <span><i className="swatch add" aria-hidden="true" /> + Adds (solid)</span>
      <span><i className="swatch remove" aria-hidden="true" /> − Removes (striped)</span>
      <span className="muted">Bar length is gross USD, on one shared scale.</span>
    </p>
  );
}

function Detail({ pool, mode, fetchedAt, notice }) {
  const a = analyze(pool);
  const o = a.orientation;
  const sym = o.token?.symbol || '?';
  const shownPrice = mode === 'live' ? 'live lookup price' : 'snapshot price';
  const bandMax = Math.max(0, ...a.bands.flatMap((b) => [b.addUsd, b.removeUsd]));
  const monthMax = Math.max(0, ...a.months.flatMap((m) => [m.addUsd, m.removeUsd]));
  const biggestAddBand = [...a.bands].sort((x, y) => y.addUsd - x.addUsd)[0];
  const busiest = [...a.months].sort((x, y) => (y.addUsd + y.removeUsd) - (x.addUsd + x.removeUsd))[0];
  const addDirection = directionOf(a.vwAddMultiple);
  const sparse = a.events.length > 0 && a.events.length < 30;
  const restSenders = a.senders.slice(5);
  const rest = restSenders.length ? {
    senders: restSenders.length,
    share: restSenders.reduce((n, s) => n + s.share, 0),
    addUsd: restSenders.reduce((n, s) => n + s.addUsd, 0),
    removeUsd: restSenders.reduce((n, s) => n + s.removeUsd, 0),
    count: restSenders.reduce((n, s) => n + s.count, 0),
  } : null;

  return (
    <>
      <section>
        <p className="eyebrow"><Link href="/">← All pools</Link> · {DEX_NAMES[pool.dex] || pool.dex} · Solana</p>
        <h1 className="page-title">{pool.name}</h1>
        <p className="mono muted">
          <a href={accountUrl(pool.address)} target="_blank" rel="noreferrer">{pool.address} ↗</a>
          {pool.poolCreatedAt ? ` · pool created ${date(pool.poolCreatedAt)}` : ''}
        </p>
        <p><span className={`mode ${mode === 'live' ? 'live' : ''}`}>{mode === 'live' ? 'Live CoinGecko data' : 'Cached snapshot'}</span>{' '}
          <span className="muted">{dateTime(fetchedAt)}{notice ? ` · ${notice}` : ''} · every multiple below is versus the {shownPrice}</span></p>
        {o.flipped && <p className="warn">Stable-base pool: the base token is {pool.baseToken.symbol}, so all prices below are shown from the non-stable {sym} side.</p>}
        {o.bothStable && <p className="warn">Both tokens look like stablecoins, so price bands will cluster near 1x and say little. Prices are shown for {sym}.</p>}
        {pool.truncated && <p className="warn strong">Truncated history: CoinGecko had more events than the 5-page / 250-event cap. This is the newest {count(a.events.length, 'event')} only{a.first ? `, back to ${date(a.first)}` : ''}, not the pool&apos;s full vintage.</p>}
        {sparse && <p className="warn strong">Sparse pool: only {count(a.events.length, 'liquidity event')} returned. Read the transactions, not the ratios.</p>}

        {a.events.length === 0 ? (
          <div className="state-card">
            <h2>No liquidity events returned</h2>
            <p>CoinGecko returned an empty event list for this supported pool. That can mean no add/remove activity in its coverage window (history begins May 2026), or activity it does not index. The displayed reserve below is real reported data, not guaranteed executable depth, and no vintage is invented to fill the gap.</p>
          </div>
        ) : (
          <>
            <h2 className="glance-title">At a glance</h2>
            <div className="glance">
              <div>
                <span>1 · At what price?</span>
                <strong>{a.vwAddMultiple != null ? `${multiple(a.vwAddMultiple)} ${addDirection}` : 'No priced adds'}</strong>
                <p>
                  {a.vwAddMultiple != null
                    ? <>Dollar-weighted, {usd(a.grossAddUsd)} of gross adds arrived {addDirection} the {shownPrice} of {price(o.currentPriceUsd)} {sym}
                      {biggestAddBand?.addUsd ? <>, the largest share ({usd(biggestAddBand.addUsd)}) in the {biggestAddBand.band} band, {BAND_LABELS[biggestAddBand.band]}</> : ''}. </>
                    : <>No add in these events carries a usable {sym} price. </>}
                  {a.vwRemoveMultiple != null
                    ? <>Removes left at {multiple(a.vwRemoveMultiple)}, {directionOf(a.vwRemoveMultiple)} it.</>
                    : <>No priced removes.</>}
                </p>
              </div>
              <div>
                <span>2 · When?</span>
                <strong>{busiest ? monthLabel(busiest.month) : '—'}</strong>
                <p>
                  {count(a.events.length, 'event')} from {date(a.first)} to {date(a.last)}
                  {pool.truncated ? ', and older events exist beyond the 250-event cap' : ''}.
                  {busiest ? ` The heaviest month was ${monthLabel(busiest.month)}: ${usd(busiest.addUsd + busiest.removeUsd)} of gross flow in ${count(busiest.count, 'event')}.` : ''}
                </p>
              </div>
              <div>
                <span>3 · How concentrated?</span>
                <strong>{pct(a.topSenderShare)} top sender</strong>
                <p>
                  One transaction sender moved {pct(a.topSenderShare)} of all gross flow, the top three{' '}
                  {pct(a.top3SenderShare)}, across {count(a.senders.length, 'distinct sender')}. A sender is a wallet,
                  router, or program, not a proven owner.
                </p>
              </div>
            </div>
            <HonestyNote />
          </>
        )}

        <div className="section-head"><h2>Key numbers</h2><p>Gross historical flow versus the {shownPrice}, {dateTime(fetchedAt)}.</p></div>
        <div className="stat-grid">
          <div><span>{sym} {shownPrice}</span><strong>{price(o.currentPriceUsd)}</strong><small>{o.flipped ? 'non-stable side' : 'base token'}</small></div>
          <div><span>Displayed reserve</span><strong>{usd(pool.reserveUsd)}</strong><small>not guaranteed executable depth</small></div>
          <div><span>24h volume</span><strong>{usd(pool.volumeH24Usd)}</strong><small>as reported at {mode} time</small></div>
          <div><span>Events</span><strong>{a.events.length}</strong><small>{count(a.adds, 'add')} · {count(a.removes, 'remove')}{pool.truncated ? ' · truncated' : ''}</small></div>
          <div><span>VW add price</span><strong>{multiple(a.vwAddMultiple)}</strong><small>{price(a.vwAddUsd)} vs {shownPrice}</small></div>
          <div><span>VW remove price</span><strong>{multiple(a.vwRemoveMultiple)}</strong><small>{price(a.vwRemoveUsd)} vs {shownPrice}</small></div>
          <div><span>Gross adds</span><strong>{usdCompact(a.grossAddUsd)}</strong><small>{pool.reserveUsd ? `${((a.grossAddUsd / pool.reserveUsd) * 100).toFixed(1)}% of displayed reserve, gross over time` : 'gross over time'}</small></div>
          <div><span>Gross removes</span><strong>{usdCompact(a.grossRemoveUsd)}</strong><small>{pool.reserveUsd ? `${((a.grossRemoveUsd / pool.reserveUsd) * 100).toFixed(1)}% of displayed reserve, gross over time` : 'gross over time'}</small></div>
        </div>

        {a.events.length > 0 && (
          <>
            <div className="section-head">
              <h2>Evidence: price bands</h2>
              <p>Each event&apos;s {sym} price at the time, divided by the {shownPrice} of {price(o.currentPriceUsd)}, USD-weighted. 1x would mean it moved at exactly that price.</p>
            </div>
            <Legend />
            <div className="bands">
              {a.bands.map((b) => (b.addCount + b.removeCount === 0 ? (
                <div className="band-row empty-band" key={b.band}>
                  <strong>{b.band}<small className="block muted">{BAND_LABELS[b.band]}</small></strong>
                  <p className="no-flow">No gross flow in this band.</p>
                </div>
              ) : (
                <div className="band-row" key={b.band}>
                  <strong>{b.band}<small className="block muted">{BAND_LABELS[b.band]}</small></strong>
                  <div>
                    <FlowLine kind="add" value={b.addUsd} max={bandMax}>{usdCompact(b.addUsd)} <small>{a.grossAddUsd ? `${pct(b.addUsd / a.grossAddUsd, 0)} · ` : ''}{count(b.addCount, 'event')}</small></FlowLine>
                    <FlowLine kind="remove" value={b.removeUsd} max={bandMax}>{usdCompact(b.removeUsd)} <small>{a.grossRemoveUsd ? `${pct(b.removeUsd / a.grossRemoveUsd, 0)} · ` : ''}{count(b.removeCount, 'event')}</small></FlowLine>
                  </div>
                </div>
              )))}
            </div>
            <p className="hint">
              Dust check: {a.dustCount} of {count(a.events.length, 'event')} {a.dustCount === 1 ? 'is' : 'are'} under $100 (median event {usd(a.medianEventUsd, 2)}).
              Bands are USD-weighted so dust cannot dominate; filter it out in the event table below.
              {a.unpricedCount ? ` ${count(a.unpricedCount, 'event')} had no matching ${sym} price and ${a.unpricedCount === 1 ? 'is' : 'are'} excluded from price math.` : ''}
              {pool.invalidEvents ? ` ${count(pool.invalidEvents, 'returned event')} had no usable kind, timestamp, or USD size and ${pool.invalidEvents === 1 ? 'was' : 'were'} dropped.` : ''}
            </p>

            <div className="section-head"><h2>Monthly cohorts</h2><p>Gross flow by UTC month, oldest first. Each cohort links its largest transaction.</p></div>
            <Legend />
            <div className="bands">
              {a.months.map((m) => (
                <div className="band-row" key={m.month}>
                  <strong>{monthLabel(m.month)}<small className="block muted">{count(m.count, 'event')} · {count(m.senders, 'sender')}</small></strong>
                  <div>
                    <FlowLine kind="add" value={m.addUsd} max={monthMax}>{usdCompact(m.addUsd)}</FlowLine>
                    <FlowLine kind="remove" value={m.removeUsd} max={monthMax}>{usdCompact(m.removeUsd)}</FlowLine>
                    {m.largest?.txHash && <p className="hint">Largest: {m.largest.kind} {usd(m.largest.volumeUsd)} on {date(m.largest.timestamp)} · <a href={txUrl(m.largest.txHash)} target="_blank" rel="noreferrer">Solana tx {short(m.largest.txHash)} ↗</a></p>}
                  </div>
                </div>
              ))}
            </div>

            <div className="section-head"><h2>Sender concentration</h2><p>Gross flow by transaction sender, a wallet, router, or program. Percentages are share of all gross flow in these events, adds plus removes. Not current ownership.</p></div>
            <div className="concentration">
              <div><span>Top sender</span><strong>{pct(a.topSenderShare)}</strong><small>of gross flow</small></div>
              <div><span>Top 3 senders</span><strong>{pct(a.top3SenderShare)}</strong><small>of gross flow</small></div>
              <div><span>Distinct senders</span><strong>{a.senders.length}</strong><small>in these events</small></div>
              <div><span>Largest remove</span><strong>{a.largestRemove ? usdCompact(a.largestRemove.volumeUsd) : '—'}</strong>
                {a.largestRemove?.txHash && <small><a href={txUrl(a.largestRemove.txHash)} target="_blank" rel="noreferrer">Solana tx ↗</a>{pool.reserveUsd ? ` · ${((a.largestRemove.volumeUsd / pool.reserveUsd) * 100).toFixed(1)}% of displayed reserve` : ''}</small>}</div>
            </div>
            <div className="table-wrap">
              <table>
                <caption className="visually-hidden">Top five transaction senders by gross liquidity flow, plus all other senders combined where there are more. Gross share is not current ownership.</caption>
                <thead><tr><th scope="col">Sender</th><th scope="col" className="num">Gross share</th><th scope="col" className="num">Adds</th><th scope="col" className="num">Removes</th><th scope="col" className="num">Events</th><th scope="col">Largest tx</th></tr></thead>
                <tbody>{a.senders.slice(0, 5).map((s) => (
                  <tr key={s.sender}>
                    <td className="mono"><a href={accountUrl(s.sender)} target="_blank" rel="noreferrer">{short(s.sender)} ↗</a></td>
                    <td className="num"><strong>{pct(s.share)}</strong></td>
                    <td className="num">{usdCompact(s.addUsd)}</td><td className="num">{usdCompact(s.removeUsd)}</td><td className="num">{s.count}</td>
                    <td className="mono">{s.largest?.txHash ? <a href={txUrl(s.largest.txHash)} target="_blank" rel="noreferrer">{short(s.largest.txHash)} ↗</a> : '—'}</td>
                  </tr>))}
                  {rest && (
                    <tr>
                      <td>All other senders <small>({count(rest.senders, 'sender')})</small></td>
                      <td className="num"><strong>{pct(rest.share)}</strong></td>
                      <td className="num">{usdCompact(rest.addUsd)}</td><td className="num">{usdCompact(rest.removeUsd)}</td><td className="num">{rest.count}</td>
                      <td>—</td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>

            <div className="section-head"><h2>The events behind the numbers</h2><p>Filter dust, split adds and removes, open the Solana transaction. Aggregates above are computed from exactly these events.</p></div>
            <EventTable events={a.events} tokenSymbol={sym} />
          </>
        )}
        <Attribution fetchedAt={fetchedAt} mode={mode === 'live' ? 'live' : 'cached snapshot'} />
      </section>
      <section id="methodology">
        <div className="section-head"><h2>Methodology and limits</h2><p>Coverage: Solana PumpSwap + Meteora DAMM v2, history from May 2026, 250-event cap.</p></div>
        <Methodology />
      </section>
    </>
  );
}

export default async function PoolPage({ params }) {
  const { address } = await params;
  if (!BASE58.test(address || '')) {
    return (
      <State title="That is not a Solana pool address">
        <p>Pool addresses are 32–44 base58 characters. Check the address and try again, or open a curated pool below.</p>
        <p><Link className="cta" href="/#check">Paste another address</Link></p>
      </State>
    );
  }
  const cached = snapshotPool(address);

  if (hasServerKey()) {
    const live = await fetchLivePool(address);
    const source = choosePoolSource(live, cached);
    if (source === 'live') {
      // Keep curated labelling out of live data; numbers are live-recomputed.
      return <Detail pool={live.pool} mode="live" fetchedAt={live.fetchedAt} />;
    }
    if (source === 'unsupported') {
      return (
        <State title="Unsupported DEX">
          <p><strong>{live.pool.name}</strong> is on <code>{live.pool.dex}</code>. CoinGecko liquidity-event coverage is Solana PumpSwap and Meteora DAMM v2, so there is no vintage to show for this pool. Displayed reserve at lookup ({dateTime(live.fetchedAt)}): {usd(live.pool.reserveUsd)}, not guaranteed executable depth.</p>
        </State>
      );
    }
    if (source === 'snapshot-fallback') {
      return <Detail pool={cached} mode="snapshot" fetchedAt={snapshot.fetchedAt}
        notice={`live lookup ${live.status === 'not-found' ? 'did not find this pool' : 'failed'}, so this is the labelled cached snapshot`} />;
    }
    if (source === 'not-found') {
      return <State title="Pool not found on CoinGecko"><p>CoinGecko has no Solana pool at <span className="mono">{address}</span>. It may be a token or wallet address, a pool on another chain, or not indexed yet.</p></State>;
    }
    return (
      <State title="Live lookup failed">
        <p>{live.error || 'The CoinGecko request did not complete.'} This pool is not in the cached snapshot, so there is nothing honest to show yet.</p>
        <p><a className="cta" href={`/pool/${address}`}>Try the lookup again</a></p>
      </State>
    );
  }

  if (cached) return <Detail pool={cached} mode="snapshot" fetchedAt={snapshot.fetchedAt} />;
  return (
    <State title="Live lookup needs the server key">
      <p><span className="mono">{address}</span> is not in the cached snapshot, and this deployment has no server-side CoinGecko key configured, so a live pool and liquidity-events lookup cannot run. With <code>COINGECKO_API_KEY</code> set on the server, this same URL fetches the pool live (Solana PumpSwap and Meteora DAMM v2 coverage, 250-event cap). The snapshot pools below need no key.</p>
    </State>
  );
}
