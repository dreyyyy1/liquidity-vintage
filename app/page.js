import Link from 'next/link';
import snapshot from '../lib/snapshot';
import PoolSearch from '../components/PoolSearch';
import { Attribution, HonestyNote, Methodology, PoolCard } from '../components/ui';
import { EventPlot, PlotLegend } from '../components/charts';
import { analyze } from '../lib/vintage';
import { date, dateTime, multiple, pct, price, usd, count } from '../lib/format';

export default function Home() {
  const featured = snapshot.pools.filter((p) => p.role === 'featured');
  const curated = snapshot.pools.filter((p) => p.role === 'curated');
  const coverage = snapshot.pools.filter((p) => p.role.startsWith('coverage'));
  const { probe } = snapshot;

  // The headline example is recomputed from the cached events on every
  // render, never typed in. tests/snapshot.test.mjs pins the same numbers.
  const whx = snapshot.pools.find((p) => p.name === 'WHX / ANTFUN') || featured[0];
  const w = analyze(whx);
  const sym = w.orientation.token?.symbol;
  const over2x = w.bands.find((b) => b.band === '>2x');

  return (
    <>
      <section className="hero">
        <div className="kicker-row">
          <p className="eyebrow">Trading &amp; financial markets · Solana liquidity research</p>
          <p className="kicker-date">Snapshot {dateTime(snapshot.fetchedAt)}</p>
        </div>
        <h1>
          At what prices did this pool&apos;s liquidity <em className="word-add">arrive</em>,
          and <em className="word-remove">leave</em>?
        </h1>
        <div className="hero-sub">
          <p className="lede">
            A reserve number only shows a pool as it stands. Liquidity Vintage replays the liquidity
            adds and removes CoinGecko returns (the newest 250 at most), so a trader or LP can see what price the money moved at,
            when it moved, and how few senders moved it, then open the Solana transaction behind it. A
            &ldquo;Before you LP&rdquo; checklist turns that history into what to verify next, without a score.
          </p>
          <div className="cta-row">
            <Link className="cta primary" href={`/pool/${whx.address}`}>See the WHX evidence</Link>
            <Link className="cta" href="#pools">Compare three real pools</Link>
            <Link className="cta" href="#check">Paste a pool address</Link>
          </div>
        </div>

        {/* The evidence board: every WHX event CoinGecko returned, plotted
            at its real time, price multiple and gross USD. */}
        <div className="board">
          <div className="board-head">
            <p className="headline-label">Real example · {whx.name} on Meteora DAMM v2</p>
            <p className="board-meta">snapshot {dateTime(snapshot.fetchedAt)} · {count(w.events.length, 'event')}</p>
          </div>
          <div className="board-grid">
            <div className="board-story">
              <p className="board-figure">
                <strong>{multiple(w.vwAddMultiple)}</strong>
                <span>dollar-weighted add price vs the snapshot {sym} price</span>
              </p>
              <p className="headline-text">
                {over2x.addUsd >= w.grossAddUsd - 0.01 ? 'All' : 'Of its gross adds,'}{' '}
                <strong>{usd(over2x.addUsd)}</strong>{over2x.addUsd >= w.grossAddUsd - 0.01 ? ' of gross liquidity adds' : ''} in its{' '}
                {count(w.events.length, 'event')} arrived at <strong>more than double</strong> the snapshot{' '}
                {sym} price. Dollar-weighted, adds came in at <strong>{multiple(w.vwAddMultiple)}</strong>{' '}
                that price ({price(w.vwAddUsd)} vs {price(w.orientation.currentPriceUsd)}), removes left at{' '}
                <strong>{multiple(w.vwRemoveMultiple)}</strong>, and one transaction sender accounts for{' '}
                <strong>{pct(w.topSenderShare)}</strong> of all gross flow, against a displayed reserve of{' '}
                {usd(whx.reserveUsd)}.
              </p>
              <p className="board-note">
                Events {date(w.first)} to {date(w.last)}. Historical gross flows, not who owns the pool now
                and not how old its liquidity is. Displayed reserve is not guaranteed executable depth.
              </p>
            </div>
            <figure className="board-plot">
              <EventPlot events={w.events} theme="dark"
                label={`Scatter plot of all ${w.events.length} ${whx.name} liquidity events: time across, ${sym} price as a multiple of the snapshot price up, mark size by gross USD. Every add sits above the 2x line; the dashed line is the snapshot price. The same events are listed in full on the pool page.`} />
              <PlotLegend shownPrice="snapshot price" />
            </figure>
          </div>
        </div>

        <div className="why-row">
          <div className="why">
            <h2>Why this is possible now</h2>
            <p>
              CoinGecko&apos;s Onchain API returns individual <strong>liquidity events</strong>, not just a
              reserve total: add or remove, timestamp, USD size, both token prices at the time, transaction
              sender, and Solana transaction hash. Its coverage for this endpoint is Solana PumpSwap and
              Meteora DAMM v2, with history from May 2026, which is exactly the scope of this app. A reserve
              and 24h volume figure cannot answer the question above; the event list can.
            </p>
          </div>
          <div className="proof">
            <div><strong>{probe.poolsPassed}/{probe.poolsProbed}</strong><span>probed pools passed the screen*</span></div>
            <div><strong>{probe.eventsCached.toLocaleString('en-US')}</strong><span>cached liquidity events</span></div>
            <div><strong>2 DEXes</strong><span>PumpSwap + Meteora DAMM v2</span></div>
            <div><strong>May 2026</strong><span>event history begins</span></div>
          </div>
        </div>
        <p className="hint">* Screen fixed before fetching events: {probe.screen}. Snapshot fetched {dateTime(snapshot.fetchedAtStart)} to {dateTime(snapshot.fetchedAt)}. Pools that returned nothing, came back sparse, or hit the 250-event cap are labelled, not hidden.</p>
        <Attribution fetchedAt={snapshot.fetchedAt} mode="cached snapshot" />
      </section>

      <section id="pools">
        <div className="section-head">
          <p className="section-no">01 · The pools</p>
          <h2>Start with three real pools</h2>
          <p>
            One click, no wallet, no key needed for the snapshot. &ldquo;VW&rdquo; is the dollar-weighted
            average price, so a $12 dust event cannot outweigh a $2M add. Every multiple is versus the
            labelled snapshot price, not a live price.
          </p>
        </div>
        <div className="grid three">{featured.map((p) => <PoolCard key={p.address} pool={p} featured />)}</div>
        <HonestyNote />

        <div className="check-panel">
          <div className="section-head" id="check">
            <p className="section-no">02 · Your pool</p>
            <h2>Check another pool</h2>
            <p>Solana PumpSwap or Meteora DAMM v2. Unsupported, unknown, empty, and sparse pools each get their own honest state.</p>
          </div>
          <PoolSearch />
        </div>

        <div className="section-head"><h2>More pools that passed</h2><p>Every number recomputed from cached CoinGecko events.</p></div>
        <div className="grid three">{curated.map((p) => <PoolCard key={p.address} pool={p} />)}</div>
        <div className="section-head"><h2>Coverage, honestly</h2><p>Real probed pools where the data is empty or sparse. No vintage is invented to fill them.</p></div>
        <div className="grid">{coverage.map((p) => <PoolCard key={p.address} pool={p} />)}</div>
        <Attribution fetchedAt={snapshot.fetchedAt} mode="cached snapshot" />
      </section>

      <section id="methodology">
        <div className="section-head">
          <p className="section-no">03 · The method</p>
          <h2>Methodology and limits</h2>
          <p>What this can say, and what it refuses to say.</p>
        </div>
        <Methodology />
      </section>
    </>
  );
}
