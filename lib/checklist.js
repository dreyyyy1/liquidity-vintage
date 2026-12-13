// "Before you LP" decision checklist.
//
// This is deliberately not a score and not a buy/avoid verdict. Each row
// applies one published, mechanical rule to exactly the CoinGecko events
// and pool fields already shown on the page, prints the evidence behind the
// result, and names what still has to be checked outside this data.
//
// Gross historical flow is not current ownership, liquidity age, cost
// basis, or executable depth. A transaction sender is not a proven owner.
// Sparse histories therefore return "insufficient" for ratio checks instead
// of dressing two transactions up as a pattern.

export const CHECKLIST_THRESHOLDS = Object.freeze({
  minimumEventsForRatios: 30,
  minimumPricedAdds: 5,
  dollarWeightedAddMultiple: 1.5,
  pricedAddsAbove2xShare: 0.25,
  topSenderShare: 0.5, // strictly over 50%
  top3SenderShare: 0.8,
  recentWindowDays: 30,
  recentRemovesReserveShare: 0.1,
  dustEventShare: 0.5,
  dustUsd: 100,
});

export const CHECKLIST_STATUS_LABELS = Object.freeze({
  flag: 'Check this',
  clear: 'No flag in shown events',
  insufficient: 'Not enough history',
  verify: 'Verify outside this page',
});

const DAY_MS = 24 * 60 * 60 * 1000;
const sumUsd = (events) => events.reduce((total, event) => total + (event.volumeUsd || 0), 0);
const largest = (events) => events.reduce(
  (best, event) => (!best || event.volumeUsd > best.volumeUsd ? event : best),
  null,
);

function check(id, title, status, metrics) {
  return { id, title, status, statusLabel: CHECKLIST_STATUS_LABELS[status], ...metrics };
}

/**
 * Build the five checklist rows for one pool.
 *
 * @param {object} pool CoinGecko pool fields, including reserveUsd and truncated.
 * @param {object} analysis Result of analyze(pool) from lib/vintage.js.
 * @param {string|Date} referenceTime Data timestamp. "Recent" is the 30 days
 * ending at this timestamp, never an unlabelled wall-clock "now" applied to
 * an older snapshot.
 */
export function buildBeforeLpChecklist(pool, analysis, referenceTime) {
  const t = CHECKLIST_THRESHOLDS;
  const events = analysis.events || [];
  const sparse = events.length > 0 && events.length < t.minimumEventsForRatios;
  const reserveUsd = Number.isFinite(pool.reserveUsd) && pool.reserveUsd > 0 ? pool.reserveUsd : null;

  // 1. Price history. The >2x share uses priced gross adds as its
  // denominator; an unpriced add is never silently counted as below 2x.
  const pricedAdds = events.filter((e) => e.kind === 'add' && Number.isFinite(e.ratio));
  const pricedAddUsd = sumUsd(pricedAdds);
  const addsAbove2x = pricedAdds.filter((e) => e.ratio > 2);
  const addsAbove2xUsd = sumUsd(addsAbove2x);
  const addsAbove2xShare = pricedAddUsd ? addsAbove2xUsd / pricedAddUsd : null;
  const priceFlag = (
    (Number.isFinite(analysis.vwAddMultiple) && analysis.vwAddMultiple >= t.dollarWeightedAddMultiple)
    || (addsAbove2xShare != null && addsAbove2xShare >= t.pricedAddsAbove2xShare)
  );
  const priceStatus = sparse || pricedAdds.length < t.minimumPricedAdds
    ? 'insufficient'
    : priceFlag ? 'flag' : 'clear';

  // 2. Sender concentration. Over half from one sender is always a flag;
  // so is at least 80% from the top three, even if no single sender crosses
  // half. These are gross-flow shares, not current ownership.
  const concentrationFlag = (
    (analysis.topSenderShare != null && analysis.topSenderShare > t.topSenderShare)
    || (analysis.top3SenderShare != null && analysis.top3SenderShare >= t.top3SenderShare)
  );
  const concentrationStatus = sparse || !events.length || analysis.topSenderShare == null
    ? 'insufficient'
    : concentrationFlag ? 'flag' : 'clear';

  // 3. Recent removes. A truncated page contains the newest events, so the
  // 30-day window is complete only when the oldest shown event is at or
  // before the window start. If shown removes already cross the threshold,
  // that is still a real flag; if they do not, missing in-window events mean
  // the row cannot honestly be cleared.
  const referenceMs = Date.parse(referenceTime);
  const windowStartMs = Number.isFinite(referenceMs)
    ? referenceMs - t.recentWindowDays * DAY_MS
    : null;
  const recentRemoves = windowStartMs == null ? [] : events.filter((e) => {
    const at = Date.parse(e.timestamp);
    return e.kind === 'remove' && at > windowStartMs && at <= referenceMs;
  });
  const recentRemoveUsd = sumUsd(recentRemoves);
  const recentRemoveReserveShare = reserveUsd ? recentRemoveUsd / reserveUsd : null;
  const oldestShownMs = analysis.first ? Date.parse(analysis.first) : null;
  const recentWindowMayBeIncomplete = Boolean(
    pool.truncated && windowStartMs != null
    && (!Number.isFinite(oldestShownMs) || oldestShownMs > windowStartMs),
  );
  let recentStatus;
  if (!events.length || !reserveUsd || windowStartMs == null) recentStatus = 'insufficient';
  else if (recentRemoveReserveShare >= t.recentRemovesReserveShare) recentStatus = 'flag';
  else if (sparse || recentWindowMayBeIncomplete) recentStatus = 'insufficient';
  else recentStatus = 'clear';

  // 4. Coverage and dust.
  const dustShare = events.length ? analysis.dustCount / events.length : null;
  const coverageStatus = !events.length || sparse
    ? 'insufficient'
    : pool.truncated || dustShare >= t.dustEventShare ? 'flag' : 'clear';

  // 5. Depth cannot be derived from a reported reserve or historical gross
  // flow, so this row has no pass state. The ratio is context only: gross
  // flow over time can legitimately be far below or far above the reserve
  // shown at one timestamp, and swaps also move reserves between events.
  const grossFlowReserveShare = reserveUsd ? analysis.totalGrossUsd / reserveUsd : null;

  return [
    check('price-history', 'Adds far above the shown price', priceStatus, {
      pricedAddCount: pricedAdds.length,
      pricedAddUsd,
      addsAbove2xCount: addsAbove2x.length,
      addsAbove2xUsd,
      addsAbove2xShare,
      dollarWeightedAddMultiple: analysis.vwAddMultiple,
    }),
    check('sender-concentration', 'Sender concentration', concentrationStatus, {
      topSenderShare: analysis.topSenderShare,
      top3SenderShare: analysis.top3SenderShare,
      senderCount: analysis.senders.length,
      topSender: analysis.senders[0] || null,
    }),
    check('recent-removes', 'Removes in the last 30 days of data', recentStatus, {
      windowDays: t.recentWindowDays,
      windowStart: windowStartMs == null ? null : new Date(windowStartMs).toISOString(),
      windowEnd: windowStartMs == null ? null : new Date(referenceMs).toISOString(),
      recentRemoveCount: recentRemoves.length,
      recentRemoveUsd,
      recentRemoveReserveShare,
      largestRecentRemove: largest(recentRemoves),
      recentWindowMayBeIncomplete,
    }),
    check('history-coverage', 'History coverage and dust', coverageStatus, {
      eventCount: events.length,
      truncated: Boolean(pool.truncated),
      sparse,
      dustCount: analysis.dustCount,
      dustShare,
      medianEventUsd: analysis.medianEventUsd,
      first: analysis.first,
      last: analysis.last,
    }),
    check('depth-to-verify', 'Depth still to prove', reserveUsd ? 'verify' : 'insufficient', {
      reserveUsd,
      totalGrossUsd: analysis.totalGrossUsd,
      grossFlowReserveShare,
    }),
  ];
}
