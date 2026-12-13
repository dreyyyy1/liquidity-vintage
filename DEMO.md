# Liquidity Vintage demo script

Live app: https://liquidity-vintage.vercel.app

Snapshot shown in this script: **12 December 2026, 15:39 UTC**. Say that timestamp out loud and keep
it visible on screen. If the snapshot is refreshed or a live server key is added before recording,
recheck every number below against the screen first. Do not record stale numbers.

Target: about 2 minutes 45 seconds. Record at a calm pace. If a take runs long, use the 90-second
cut at the end rather than speeding up the voice.

Status, 13 December 2026: the "Before you LP" checklist is approved and live in production at
https://liquidity-vintage.vercel.app (verified 2026-12-13 17:33 UTC; 28 tests passing). The demo
posted on X that day (https://x.com/tayonweb/status/2132161288163807538) was recorded before it,
so that video does **not** show the checklist. Do not describe the posted video as showing it. A
new demo showing the checklist has been approved and will replace that post. For the
re-record, show the WHX checklist after At a glance and use this line, after rechecking the numbers
on screen at recording time (live pool pages move: at 17:33 UTC on 13 Dec, WHX was 3.14x with 51
events and flagged price, sender concentration, and recent removes; ETCHY was 0.25x, 250 events
truncated, 207 of 250 under $100; XFEE was 1.02x with 209 events, not the 207 in the snapshot):

> Before you LP turns that history into five checks, with the rule and evidence on every row. WHX
> flags adds far above the shown price, concentrated senders, and recent removes. It does not give
> a score or tell you to avoid the pool. It tells you what to verify next, including current LP
> holders, locks, and an exit quote at your size.

## Main cut, up to 3 minutes

### 0:00 to 0:20, home page

Screen: open the home page. Keep the headline, WHX example card and snapshot timestamp in frame.

Narration:

> A pool screen tells you how much liquidity is there now. It does not tell you at what prices that
> liquidity arrived, or left. Liquidity Vintage answers that for Solana PumpSwap and Meteora pools,
> using CoinGecko's individual liquidity events. This snapshot is from 12 December 2026 at
> 15:39 UTC.

### 0:20 to 1:05, WHX headline

Screen: click "See the WHX evidence". Show at-a-glance, then scroll slowly to the price bands.

Narration:

> This is WHX. The displayed reserve was about 759 thousand dollars. But look at the history.
> All 3.15 million dollars of gross liquidity adds came in above double the snapshot price.
> Dollar weighted, adds arrived at 3.17 times that price, and removes left at 2.12 times.
> That is 51 real events, from July to December, not a score and not a guess. A reserve number
> alone hides all of it.

### 1:05 to 1:30, evidence and Solana proof

Screen: scroll to sender concentration, then the event table. Turn on hide dust, sort by largest
dollars, and hover or briefly open one Solscan transaction link. Return to the app.

Narration:

> Every number can be checked. One transaction sender moved 40.65 percent of all gross flow.
> Here are the events themselves, with dust filtered out, and each one links to the real Solana
> transaction on Solscan. Sender means transaction sender, not proven owner.

### 1:30 to 1:58, ETCHY opposite and honesty

Screen: go home, open ETCHY / WBTC. Show the truncation warning, at-a-glance and dust count.

Narration:

> ETCHY is the opposite. Dollar weighted adds came in at 0.23 times the snapshot price. It is also
> the honesty test. This pool is truncated at the newest 250 events, back to 19 October, and 208
> of those events are under 100 dollars. The app says so on the card, on the page and in the
> methodology. It never presents a partial history as complete.

### 1:58 to 2:20, XFEE concentration

Screen: go home, open XFEE / SOL. Show at-a-glance and sender concentration.

Narration:

> XFEE looks calm on price. Adds came in at 0.98 times the snapshot price. Concentration tells a
> different story. One sender moved 78.29 percent of gross flow, and the top three moved 92.72
> percent. If you are about to trust this pool, that is the risk you need to see.

### 2:20 to 2:45, paste a pool and close

Screen: go home to paste-a-pool, then scroll to methodology.

Live lookup was tested in deployment on 12 December 2026 (WHX curated page and TROLL / SOL,
`4w2cysotX6czaUGmmWg13hDpY4QEMG2CzeKYEQyK9Ama`, a PumpSwap pool outside the snapshot, both labelled
live). Paste that tested address and show the result. Note curated pool pages are now live too, so
recheck every spoken number against the screen at recording time. Narration:

> You can paste another supported Solana pool and get the same vintage, with the same limits.

If no server key is configured yet, do not pretend live lookup works. Show the curated pools and the
honest no-key state only if needed. Narration:

> The curated pools work from the timestamped snapshot. Live lookup for a pasted pool needs a
> server-side CoinGecko key, and the app says that plainly instead of faking a result.

Closing narration, both versions:

> This is gross historical flow only. It is not who owns the pool now, not a cost basis, and the
> displayed reserve is not guaranteed executable depth. History starts in May 2026. Liquidity
> Vintage shows at what prices the money arrived and left, and lets you check every event.

End screen: home page, live URL, "Data by CoinGecko", snapshot timestamp.

## 90-second cut

### 0:00 to 0:15, home

> A reserve number shows a Solana pool now. Liquidity Vintage shows at what prices its liquidity
> arrived and left, from CoinGecko's individual liquidity events. Snapshot, 12 December 2026,
> 15:39 UTC.

### 0:15 to 0:45, WHX

Click "See the WHX evidence", show at-a-glance and price bands.

> WHX displayed about 759 thousand dollars of reserve. All 3.15 million dollars of gross adds came
> in above double the snapshot price, at 3.17 times dollar weighted. Removes left at 2.12 times.
> Every event links to its Solana transaction.

### 0:45 to 1:10, ETCHY and XFEE

Open ETCHY, show truncation, then XFEE concentration.

> ETCHY is the opposite, adds at 0.23 times, and it is clearly labelled truncated at 250 events.
> XFEE looks calm on price, but one sender moved 78.29 percent of gross flow.

### 1:10 to 1:30, close

Show methodology, then home.

> Gross historical flow only, not current ownership, not a score, and reserve is not guaranteed
> depth. At what prices did the money arrive, and leave? Now you can check.

## Recording checks

- Numbers on screen match this script, or the script is updated first.
- Snapshot timestamp and CoinGecko attribution visible.
- No API key, environment settings, private tabs or notifications in frame.
- Cursor moves slowly, clicks are visible, and no page is left loading.
- Video is under 3 minutes and viewable by anyone with the link, after user approval.
