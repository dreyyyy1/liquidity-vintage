import { buildBeforeLpChecklist } from '../lib/checklist';
import { count, date, dateTime, multiple, pct, short, txUrl, usd } from '../lib/format';

// Status is carried by a symbol and words, never by colour alone.
const STATUS_MARKS = { flag: '!', clear: '✓', insufficient: '?', verify: '↗' };

function TxLink({ event, children }) {
  if (!event?.txHash) return null;
  return (
    <a href={txUrl(event.txHash)} target="_blank" rel="noreferrer">
      {children || `Solana tx ${short(event.txHash)}`} ↗
    </a>
  );
}

function rowCopy(row, { pool, analysis, fetchedAt, shownPrice }) {
  if (row.id === 'price-history') {
    return {
      evidence: row.pricedAddCount ? (
        <>
          Dollar-weighted adds <strong>{multiple(row.dollarWeightedAddMultiple)}</strong> the {shownPrice}.{' '}
          <strong>{usd(row.addsAbove2xUsd)}</strong> of {usd(row.pricedAddUsd)} priced gross adds
          ({pct(row.addsAbove2xShare)}, {count(row.addsAbove2xCount, 'add')}) arrived above 2x it.
          {row.status === 'insufficient' && ' This history is too small to use that ratio as a flag or a clearance.'}
        </>
      ) : <>No shown add carries a usable price, so there is no price-history ratio to judge.</>,
      next: row.status === 'flag'
        ? 'Check why the price is now below where much of the historical liquidity arrived, then check current LP holders and any lock or burn. Those adds do not prove anyone is still in the pool.'
        : 'Check current LP holders and any lock or burn anyway. Historical adds are not a cost basis for anyone still in the pool.',
      rule: 'Flag rule: dollar-weighted adds at least 1.50x, or at least 25% of priced gross adds above 2x. Needs 30 shown events and 5 priced adds.',
    };
  }

  if (row.id === 'sender-concentration') {
    return {
      evidence: row.senderCount ? (
        <>
          Top sender <strong>{pct(row.topSenderShare)}</strong> of gross flow; top three{' '}
          <strong>{pct(row.top3SenderShare)}</strong>, across {count(row.senderCount, 'distinct sender')}.
          {row.topSender?.largest?.txHash && <> Largest top-sender transaction: <TxLink event={row.topSender.largest} />.</>}
        </>
      ) : <>No transaction senders are shown.</>,
      next: row.senderCount
        ? 'Open the largest sender transactions, then check current LP holders and any lock or burn. A sender can be a wallet, router, or program, not a proven owner.'
        : 'Check current LP holders and any lock or burn on Solscan. This page has no sender history to assess.',
      rule: 'Flag rule: one sender over 50% of gross flow, or the top three at least 80%. Needs 30 shown events.',
    };
  }

  if (row.id === 'recent-removes') {
    return {
      evidence: row.windowEnd && pool.reserveUsd ? (
        <>
          <strong>{usd(row.recentRemoveUsd)}</strong> of shown gross removes in {count(row.recentRemoveCount, 'event')} in the
          30 days ending {dateTime(fetchedAt)}, equal to <strong>{pct(row.recentRemoveReserveShare)}</strong> of the
          displayed reserve.
          {row.largestRecentRemove && (
            <> Largest: {usd(row.largestRecentRemove.volumeUsd)} on {date(row.largestRecentRemove.timestamp)}
              {row.largestRecentRemove.txHash && <> · <TxLink event={row.largestRecentRemove} /></>}.</>
          )}
          {row.recentWindowMayBeIncomplete && ' The 250-event cap may omit older removes inside this window, so the shown total can be too low.'}
        </>
      ) : <>A recent-remove comparison needs shown events, a data timestamp, and a displayed reserve.</>,
      next: row.largestRecentRemove
        ? 'Open the largest recent remove, then check the current reserve and LP holders for exits after this data timestamp.'
        : 'Check the current reserve and LP holders for exits after this data timestamp.',
      rule: 'Flag rule: gross removes in that 30-day window at least 10% of displayed reserve. Gross removes can exceed reserve because adds and swaps also move a pool.',
    };
  }

  if (row.id === 'history-coverage') {
    let evidence;
    if (!row.eventCount) {
      evidence = <>CoinGecko returned <strong>0 liquidity events</strong> for this supported pool. There is no history here to assess.</>;
    } else if (row.sparse) {
      evidence = (
        <>
          Only <strong>{count(row.eventCount, 'liquidity event')}</strong>, {date(row.first)} to {date(row.last)};{' '}
          {row.dustCount} under $100. Read the transactions, not the ratios.
        </>
      );
    } else {
      evidence = (
        <>
          <strong>{count(row.eventCount, 'event')}</strong>, {date(row.first)} to {date(row.last)}
          {row.truncated ? ', truncated at the newest 250-event cap' : ', with no truncation reported'}.{' '}
          <strong>{row.dustCount} of {row.eventCount}</strong> ({pct(row.dustShare)}) are under $100;
          median event {usd(row.medianEventUsd, 2)}.
        </>
      );
    }
    return {
      evidence,
      next: row.truncated
        ? 'Do not treat this as the pool’s full history. Check older Solscan activity if the decision depends on it, and use the USD-weighted figures rather than event counts.'
        : 'If the decision depends on activity CoinGecko does not return, check the pool on Solscan. History here begins in May 2026 and is capped at 250 events.',
      rule: 'Flag rule: truncated history, or at least 50% of shown events under $100. Under 30 events is not enough history.',
    };
  }

  return {
    evidence: row.reserveUsd ? (
      <>
        Displayed reserve <strong>{usd(row.reserveUsd)}</strong>. Shown gross flow over time is{' '}
        {usd(row.totalGrossUsd)} ({pct(row.grossFlowReserveShare)} of that reserve), which is context,
        not depth: adds, removes, and swaps all move reserves between events.
      </>
    ) : <>CoinGecko did not report a usable displayed reserve, so depth cannot even be framed from this page.</>,
    next: 'Quote both entry and exit at the size you are considering, check route and slippage, and verify current LP holders and any lock or burn before committing.',
    rule: 'No pass or fail here. A reported reserve is not guaranteed executable depth.',
  };
}

export default function BeforeLpChecklist({ pool, analysis, fetchedAt, shownPrice }) {
  const rows = buildBeforeLpChecklist(pool, analysis, fetchedAt);
  return (
    <>
      <div className="section-head checklist-head">
        <p className="section-no">The decision</p>
        <h2>Before you LP</h2>
        <p>
          Five checks from exactly the CoinGecko events and pool fields shown here. A flag means
          investigate that point, not avoid the pool. No score, no verdict, and not financial advice.
        </p>
      </div>
      <ol className="lp-checklist">
        {rows.map((row, index) => {
          const copy = rowCopy(row, { pool, analysis, fetchedAt, shownPrice });
          return (
            <li className={`lp-check ${row.status}`} key={row.id}>
              <div className="lp-check-status">
                <span className="lp-check-mark" aria-hidden="true">{STATUS_MARKS[row.status]}</span>
                <span>{row.statusLabel}</span>
              </div>
              <div className="lp-check-body">
                <p className="lp-check-no">{String(index + 1).padStart(2, '0')}</p>
                <h3>{row.title}</h3>
                <p className="lp-check-evidence">{copy.evidence}</p>
                <p className="lp-check-next"><strong>What to check next:</strong> {copy.next}</p>
                <p className="lp-check-rule">{copy.rule}</p>
              </div>
            </li>
          );
        })}
      </ol>
      <p className="checklist-limit">
        This checklist cannot see current ownership, liquidity age, cost basis, locks, or executable
        depth. It turns the shown gross history into questions to answer before you choose a size.
      </p>
    </>
  );
}
