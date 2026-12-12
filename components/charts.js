// Designed data visualisation, drawn from the same analyze() output the
// tables use. Nothing here recomputes a claim differently: plots show the
// real events (time, price ratio, gross USD), bars are exact widths with
// no minimum floor, and every figure also appears as text next to its
// mark. Adds are circles / solid teal with a + label, removes are
// diamonds / striped coral with a − label, so meaning is never colour-only.
import { BAND_LABELS } from '../lib/vintage';
import { usdCompact, pct, count, monthLabel } from '../lib/format';

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

// Log price-ratio domain that always contains 1x, padded so no mark sits
// on the frame. Ticks are the round multiples inside that domain.
function ratioScale(ratios, top, height) {
  let lo = Math.log(Math.min(1, ...ratios));
  let hi = Math.log(Math.max(1, ...ratios));
  if (hi - lo < 0.4) { lo -= 0.2; hi += 0.2; }
  const pad = (hi - lo) * 0.10 + 0.05;
  lo -= pad; hi += pad;
  const y = (r) => top + ((hi - Math.log(r)) / (hi - lo)) * height;
  const ticks = [0.05, 0.1, 0.2, 0.5, 1, 2, 4, 8, 16, 32]
    .filter((t) => Math.log(t) > lo + 0.04 && Math.log(t) < hi - 0.04);
  if (!ticks.includes(1)) ticks.push(1);
  return { y, ticks: ticks.sort((a, b) => a - b) };
}

function monthTicks(t0, t1) {
  const ticks = [];
  const d = new Date(t0);
  let cur = Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + 1, 1);
  while (cur < t1) {
    ticks.push(cur);
    const c = new Date(cur);
    cur = Date.UTC(c.getUTCFullYear(), c.getUTCMonth() + 1, 1);
  }
  const step = Math.ceil(ticks.length / 7) || 1;
  return ticks.filter((_, i) => i % step === 0);
}

const tickLabel = (t) => {
  const d = new Date(t);
  return `${MONTHS[d.getUTCMonth()]} ’${String(d.getUTCFullYear()).slice(2)}`;
};

function Marks({ events, x, y, rMax, rMin }) {
  const priced = events.filter((e) => Number.isFinite(e.ratio) && e.ratio > 0);
  const maxUsd = Math.max(1, ...priced.map((e) => e.volumeUsd || 0));
  // Largest first, so small events stay visible on top of big ones.
  return [...priced].sort((a, b) => b.volumeUsd - a.volumeUsd).map((e) => {
    const r = rMin + (rMax - rMin) * Math.sqrt((e.volumeUsd || 0) / maxUsd);
    const cx = x(new Date(e.timestamp).getTime());
    const cy = y(e.ratio);
    return e.kind === 'add' ? (
      <circle key={e.id} className="pt-add" cx={cx} cy={cy} r={r} />
    ) : (
      <polygon key={e.id} className="pt-remove"
        points={`${cx},${cy - r * 1.25} ${cx + r * 1.25},${cy} ${cx},${cy + r * 1.25} ${cx - r * 1.25},${cy}`} />
    );
  });
}

/* Every priced event: when it moved (x), at what multiple of the shown
   price (y, log scale), and how big it was (mark area ~ gross USD).
   The dashed line is the shown price itself. */
export function EventPlot({ events, theme = 'dark', label }) {
  const priced = events.filter((e) => Number.isFinite(e.ratio) && e.ratio > 0);
  if (!priced.length) return null;
  const W = 760; const H = 356; const L = 52; const R = 18; const T = 16; const B = 38;
  let t0 = Math.min(...priced.map((e) => new Date(e.timestamp).getTime()));
  let t1 = Math.max(...priced.map((e) => new Date(e.timestamp).getTime()));
  if (t1 - t0 < 864e5) { t0 -= 432e5; t1 += 432e5; }
  const tPad = (t1 - t0) * 0.035;
  t0 -= tPad; t1 += tPad;
  const x = (t) => L + ((t - t0) / (t1 - t0)) * (W - L - R);
  const { y, ticks } = ratioScale(priced.map((e) => e.ratio), T, H - T - B);
  return (
    <svg className={`plot plot-${theme}`} viewBox={`0 0 ${W} ${H}`} role="img" aria-label={label}>
      {ticks.map((t) => (
        <g key={t}>
          <line className={t === 1 ? 'plot-one' : 'plot-grid'} x1={L} x2={W - R} y1={y(t)} y2={y(t)} />
          <text className={t === 1 ? 'plot-tick plot-tick-one' : 'plot-tick'} x={L - 9} y={y(t) + 4} textAnchor="end">{t}x</text>
        </g>
      ))}
      {monthTicks(t0, t1).map((t) => (
        <g key={t}>
          <line className="plot-grid-v" x1={x(t)} x2={x(t)} y1={T} y2={H - B} />
          <text className="plot-tick" x={x(t)} y={H - B + 24} textAnchor="middle">{tickLabel(t)}</text>
        </g>
      ))}
      <Marks events={priced} x={x} y={y} rMin={4.4} rMax={21} />
    </svg>
  );
}

export function PlotLegend({ shownPrice = 'shown price' }) {
  return (
    <p className="plot-legend">
      <span><i className="dot-add" aria-hidden="true" /> + add</span>
      <span><i className="dot-remove" aria-hidden="true" /> − remove</span>
      <span><i className="dash-key" aria-hidden="true" /> 1x = {shownPrice}</span>
      <span className="legend-note">mark size = gross USD · price axis is log scale</span>
    </p>
  );
}

/* Card-sized version of the same real event plot. Decorative: the card's
   numbers are all in text, and the pool page carries the labelled plot. */
export function MiniPlot({ events }) {
  const priced = events.filter((e) => Number.isFinite(e.ratio) && e.ratio > 0);
  if (!priced.length) return null;
  const W = 340; const H = 116; const L = 30; const R = 10; const T = 10; const B = 12;
  let t0 = Math.min(...priced.map((e) => new Date(e.timestamp).getTime()));
  let t1 = Math.max(...priced.map((e) => new Date(e.timestamp).getTime()));
  if (t1 - t0 < 864e5) { t0 -= 432e5; t1 += 432e5; }
  const tPad = (t1 - t0) * 0.05;
  t0 -= tPad; t1 += tPad;
  const x = (t) => L + ((t - t0) / (t1 - t0)) * (W - L - R);
  const { y } = ratioScale(priced.map((e) => e.ratio), T, H - T - B);
  return (
    <svg className="plot plot-light mini-plot" viewBox={`0 0 ${W} ${H}`} aria-hidden="true">
      <line className="plot-one" x1={L} x2={W - R} y1={y(1)} y2={y(1)} />
      <text className="plot-tick plot-tick-one" x={L - 5} y={y(1) + 4} textAnchor="end">1x</text>
      <Marks events={priced} x={x} y={y} rMin={2.5} rMax={10} />
    </svg>
  );
}

const money = (v) => (v ? usdCompact(v) : '—');
const subScale = (v, max) => (v > 0 && max && v / max < 0.01
  ? <span className="sub-scale"> · bar below visible scale</span> : null);

/* Price bands as diverging bars around the band itself: removes grow
   left, adds grow right, one shared USD scale, exact widths. */
export function BandChart({ bands, grossAddUsd, grossRemoveUsd }) {
  const max = Math.max(0, ...bands.flatMap((b) => [b.addUsd, b.removeUsd]));
  const w = (v) => `${max ? (v / max) * 100 : 0}%`;
  return (
    <div className="bands">
      <div className="band-head" aria-hidden="true">
        <span className="bh-remove">− Removes</span>
        <span className="bh-mid">price vs shown</span>
        <span className="bh-add">+ Adds</span>
      </div>
      {bands.map((b) => {
        const empty = b.addCount + b.removeCount === 0;
        return (
          <div className={`band-row${empty ? ' empty-band' : ''}`} key={b.band}>
            <div className="band-side side-remove">
              <p className="band-value">
                {b.removeCount
                  ? <><strong>− {usdCompact(b.removeUsd)}</strong> <small>{grossRemoveUsd ? `${pct(b.removeUsd / grossRemoveUsd, 0)} · ` : ''}{count(b.removeCount, 'event')}</small>{subScale(b.removeUsd, max)}</>
                  : <span className="no-flow">no removes</span>}
              </p>
              <div className="div-track" aria-hidden="true"><div className="div-bar remove" style={{ width: w(b.removeUsd) }} /></div>
            </div>
            <div className="band-name">
              <strong>{b.band}</strong>
              <small>{empty ? 'no gross flow in this band' : BAND_LABELS[b.band]}</small>
            </div>
            <div className="band-side side-add">
              <p className="band-value">
                {b.addCount
                  ? <><strong>+ {usdCompact(b.addUsd)}</strong> <small>{grossAddUsd ? `${pct(b.addUsd / grossAddUsd, 0)} · ` : ''}{count(b.addCount, 'event')}</small>{subScale(b.addUsd, max)}</>
                  : <span className="no-flow">no adds</span>}
              </p>
              <div className="div-track" aria-hidden="true"><div className="div-bar add" style={{ width: w(b.addUsd) }} /></div>
            </div>
          </div>
        );
      })}
    </div>
  );
}

/* Monthly cohorts as columns off one baseline: adds up, removes down,
   shared scale. The ledger under it (caller) carries counts and the
   largest transaction link for each month. */
export function MonthChart({ months }) {
  const max = Math.max(0, ...months.flatMap((m) => [m.addUsd, m.removeUsd]));
  // Exact share of the bar area (container minus its value label).
  const h = (v) => `calc((100% - 34px) * ${max ? v / max : 0})`;
  return (
    <div className="month-chart">
      {months.map((m) => (
        <div className="month-col" key={m.month}>
          <div className="month-up">
            <span className="month-value add-text">{m.addUsd ? `+${money(m.addUsd)}` : '—'}</span>
            <div className="col-bar add" aria-hidden="true" style={{ height: h(m.addUsd) }} />
          </div>
          <div className="month-down">
            <div className="col-bar remove" aria-hidden="true" style={{ height: h(m.removeUsd) }} />
            <span className="month-value remove-text">{m.removeUsd ? `−${money(m.removeUsd)}` : '—'}</span>
          </div>
          <span className="month-name">{monthLabel(m.month)}</span>
        </div>
      ))}
    </div>
  );
}

/* Who moved the gross flow, as one 100% bar: top sender, the next two,
   everyone else. Shares are analyze()'s, widths exact. */
export function ShareBar({ topShare, top3Share, senderCount }) {
  if (topShare == null) return null;
  const next2 = Math.max(0, (top3Share ?? topShare) - topShare);
  const rest = Math.max(0, 1 - topShare - next2);
  const parts = [
    { key: 'top', share: topShare, label: 'Top sender' },
    { key: 'next', share: next2, label: 'Next 2 senders' },
    { key: 'rest', share: rest, label: `All other senders (${count(Math.max(0, senderCount - 3), 'sender')})` },
  ].filter((p) => p.share > 0.0005);
  return (
    <figure className="share">
      <div className="share-bar" aria-hidden="true">
        {parts.map((p) => <div key={p.key} className={`share-seg ${p.key}`} style={{ width: `${p.share * 100}%` }} />)}
      </div>
      <figcaption className="share-legend">
        {parts.map((p) => (
          <span key={p.key}><i className={`share-dot ${p.key}`} aria-hidden="true" /> {p.label} <strong>{pct(p.share)}</strong></span>
        ))}
        <span className="legend-note">share of gross flow, not ownership</span>
      </figcaption>
    </figure>
  );
}
