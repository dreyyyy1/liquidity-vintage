# Liquidity Vintage

**At what prices did this pool's liquidity arrive, and leave?**

A reserve number only shows a Solana pool as it stands. Liquidity Vintage replays the liquidity
adds and removes CoinGecko returns for the pool (the newest 250 at most), so a trader or LP can see what price the money moved
at, when it moved, and how few senders moved it, then open the Solana transaction behind it. A
"Before you LP" checklist turns that shown history into what to verify next, without a score or
buy/avoid verdict.

Built during the Long Tail CoinGecko API Hackathon (new project, built from 1 Dec 2026 onwards),
Trading & Financial Markets. Data by [CoinGecko](https://www.coingecko.com).

**Live app:** https://liquidity-vintage.vercel.app

## Screenshots

Real screenshots of the app before the "Before you LP" checklist was deployed on 13 December 2026,
so the checklist now live on every pool page is not pictured below. Snapshot fetched
**2026-12-12, 15:38–15:39 UTC**; multiples are versus the labelled snapshot price, not a live price.

![Liquidity Vintage home page: at what prices did this pool's liquidity arrive and leave, with the WHX example showing dollar-weighted adds at 3.17x the snapshot price](docs/screenshots/01-home.png)

*Home: the WHX headline. Snapshot 2026-12-12 15:39 UTC.*

![WHX ANTFUN pool page showing at-a-glance vintage, key numbers, and USD-weighted price bands with all gross adds above double the snapshot price](docs/screenshots/02-whx-vintage.png)

*WHX / ANTFUN: at a glance, key numbers, and price-band evidence. Snapshot 2026-12-12 15:39 UTC.*

![ETCHY WBTC pool page with a truncated-history warning for the newest 250 events and dollar-weighted adds at 0.23x the snapshot price](docs/screenshots/03-etchy-truncated.png)

*ETCHY / WBTC: the opposite vintage, labelled truncated. Snapshot 2026-12-12 15:39 UTC.*

![XFEE sender concentration showing one sender at 78.3 percent of gross flow, above the event table with dust filter, sort controls, and Solana transaction links](docs/screenshots/04-xfee-concentration-events.png)

*XFEE / SOL: sender concentration and the events behind the numbers. Snapshot 2026-12-12 15:39 UTC.*

## The 30-second demo

Snapshot fetched **2026-12-12, 15:38–15:39 UTC**. Every number in the app is recomputed from the
cached events on each render, not hard-coded, and `tests/snapshot.test.mjs` pins the figures below
to that snapshot so the copy cannot silently go stale. Multiples are versus the labelled snapshot
price, never a live price.

1. **WHX / ANTFUN** (Meteora DAMM v2, `A6BkiDaFm1mjYDWjkXE5G1AtzxUsY1w2vfCtLYxswPsm`) — 51 events
   (35 adds, 16 removes, 2026-07-24 to 2026-12-10, not truncated). All **$3,145,092.04** of gross
   adds arrived in the **>2x** band. Dollar-weighted, adds came in at **3.17x** the snapshot WHX
   price ($0.1702 vs $0.05365), removes left at **2.12x** ($2,105,239.52 gross), one transaction
   sender moved **40.65%** of all gross flow, and the displayed reserve was **$759,322.25**.
   A reserve screen shows the last number only.
2. **ETCHY / WBTC** (Meteora DAMM v2, `A17Ssu23iAdcwLx5YkZ7QxpgdLptpcsegfL9dBZJPhx2`) — the opposite
   vintage, and the honesty test: dollar-weighted adds at **0.23x** the snapshot price, 208 of 250
   events under $100, and the pool labelled **truncated** at the newest 250 events (back to
   2026-10-19) rather than presented as a full history.
3. **XFEE / SOL** (Meteora DAMM v2, `HbZ73YQ7UV3AQf2ZzhZrJYtzM937gJiCV2hFUmKxsKqz`) — 207 events,
   dollar-weighted adds at **0.98x**, so price says little and concentration says a lot: the top
   sender moved **78.29%** of gross flow, the top three 92.72%, across 26 senders.

Then paste any Solana PumpSwap or Meteora DAMM v2 pool address, or open the two coverage examples:
RTP.BET / SOL returned zero events and JOB / SOL returned two. Both are shown as they are.

Each pool page answers three questions first (at what price, when, how concentrated), then gives a
five-row "Before you LP" checklist and the evidence behind it: USD-weighted price bands, monthly
cohorts, sender concentration, and every shown event with
a working dust filter, add/remove split, sort, and a Solscan transaction link where a hash exists.

## Why CoinGecko makes this possible

CoinGecko's Onchain API returns individual **liquidity events**, not just a reserve total: add or
remove, timestamp, USD size, both token prices at the time, transaction sender, and Solana
transaction hash. Its coverage for this endpoint is Solana PumpSwap and Meteora DAMM v2, with
history from May 2026, which is exactly the scope of this app. Reserve and 24h volume cannot answer
the question above; the event list can.

Selection was fixed before fetching events, then screened: 20 Solana pools probed across both DEXes,
**9 of 20** passed a pre-set screen (≥30 events, ≥8 senders, ≥5 adds, ≥5 removes, ≥14 days span),
from **1,595** cached events. The app ships those 9 plus one empty and one sparse probed pool.

## Honesty rules

These are enforced in the copy, not just intended:

- **Gross liquidity-flow vintage only.** Never the age or ownership of current liquidity: liquidity
  is fungible, swaps move reserves between events, and history before May 2026 is unavailable. A
  dollar-weighted add price is not a cost basis for anyone still in the pool.
- No score, buy/avoid verdict, fee-APR planner, IL calculator, alert, or best-pool ranking. Not
  financial advice. Checklist flags are mechanical prompts to investigate, with every threshold
  printed beside its row; sparse history is never cleared by a ratio.
- Solana PumpSwap + Meteora DAMM v2 coverage, history from **May 2026**, capped at 5 pages /
  250 events per pool with truncation labelled on the card, the pool page, and the at-a-glance story.
- Sparse (<30 events) and empty pools are shown as they are. Bands are USD-weighted so dust cannot
  dominate, the dust count and median event are printed, and the event table has a working
  "hide dust (< $100)" filter.
- Sender concentration is prominent, and a sender is a transaction sender (wallet, router, or
  program), not a proven owner.
- Stable-base pools are shown from the non-stable side and labelled (e.g. SOL in a USDC/SOL pool).
- Displayed reserve is CoinGecko's reported reserve, not guaranteed executable depth.
- CoinGecko attribution and a snapshot or live timestamp appear on every data screen. Snapshot
  multiples say "snapshot price"; nothing cached is called today's price.
- An event with no usable kind, timestamp, or USD size is dropped and counted on the page. An event
  with no matching token price is excluded from price math and counted. Missing numbers become
  null, never 0.

## Run it

```bash
npm install
npm test            # 28 mock, checklist + snapshot tests, no key, no network
npm run build
npm start           # or: npm run dev
```

No API key is needed: the app works fully from `data/snapshot.json`.

Optional live data: set a CoinGecko Pro key as a **server-side** environment variable in your
deployment host (or copy `.env.example` to `.env.local` locally). The key holder adds it themselves;
never commit it, never prefix it with `NEXT_PUBLIC_`, never paste it into chat or client code.

```bash
COINGECKO_API_KEY=your-coingecko-pro-api-key
```

The key is read only in `lib/coingecko.server.js` (a `server-only` module), sent only as the
`x-cg-pro-api-key` header to `pro-api.coingecko.com`, and never reaches client code, logs, or this
repository. With a key present, a pool page attempts live pool metadata plus liquidity events (8s
timeout per request, 5-page/250-event cap, 5-minute server cache) and falls back to the labelled
snapshot on failure. Without a key, a pasted pool outside the snapshot shows an honest "live lookup
needs the server key" state.

Status of the live path, plainly: proven in deployment on 2026-12-12. After the key holder added
the server-side Production variable and redeployed, the app's own Node `fetch` transport returned
labelled live CoinGecko data for the curated WHX / ANTFUN pool and for TROLL / SOL
(`4w2cysotX6czaUGmmWg13hDpY4QEMG2CzeKYEQyK9Ama`, PumpSwap), a supported pool outside the snapshot
(29 events at 17:21 UTC), plus clean invalid-address and pool-not-found states. Home and screenshots
remain the labelled 15:39 UTC snapshot; live pool pages say so and use the live lookup price, so
their multiples can differ slightly from the snapshot figures above. The adapter logic is also
mock-tested end to end.

Status, 13 December 2026: the "Before you LP" checklist is live in production at
https://liquidity-vintage.vercel.app (verified 2026-12-13 17:33 UTC on WHX, ETCHY, XFEE, and the
non-snapshot TROLL / SOL pool), with 28 tests passing. The demo posted on X on 13 December 2026
(https://x.com/tayonweb/status/2132161288163807538) was recorded before the checklist was added,
so that video does not show the checklist. A new demo showing the checklist has been approved and will replace that post. Check the
live deployment itself for the current UI.

## Tests

```bash
npm test    # node --test "tests/*.test.mjs"  (Node built-in runner, no extra dependencies)
```

- `tests/coingecko-adapter.test.mjs` — the live adapter with an injected mock transport, so no key
  and no network: cursor pagination and dedupe, unsupported DEX (events never requested), not
  found, empty events, the 5-page/250-event truncation cap and the exact-end case, timeout and
  mid-pagination failure falling back to the snapshot, invalid and missing event fields, malformed
  responses, missing numbers as null, and stable-base orientation.
- `tests/snapshot.test.mjs` — pins the demo numbers above, the coverage examples, and the snapshot
  window to `data/snapshot.json`. Refreshing the snapshot fails these loudly instead of leaving
  stale copy.
- `tests/checklist.test.mjs` — the published "Before you LP" thresholds, WHX/ETCHY/XFEE and
  sparse/empty outputs, unpriced adds, the exact 30-day boundary, truncation inside that window,
  and missing reserve or timestamp states.

## How the CoinGecko API is used

Base: `https://pro-api.coingecko.com/api/v3`, header `x-cg-pro-api-key`.

| Endpoint | Used for |
|---|---|
| `GET /onchain/networks/solana/dexes` | Verified the `pumpswap` and `meteora-damm-v2` dex IDs (probe). |
| `GET /onchain/pools/megafilter` | Selected liquid and mid Solana pools per DEX (`include=base_token,quote_token,dex`, age and volume floors), with reserve, 24h volume, and base/quote USD prices (probe). |
| `GET /onchain/networks/solana/pools/{pool_address}/liquidity_events?per_page=50` | The product. Cursor pagination via `meta.next_cursor`, up to 5 pages. Fields used: kind, tx hash, sender, timestamp, base/quote token addresses, amounts and USD prices, `volume_in_usd`. Snapshot and live. |
| `GET /onchain/networks/solana/pools/{address}?include=base_token,quote_token,dex` | Live pool metadata for a pasted address ([docs](https://docs.coingecko.com/reference/pool-address.md)). |

Unsupported DEXes, unknown pools, empty event lists, sparse pools, truncation, and request failures
each get their own state.

## How Solana is used

Every event that carries a hash, every monthly cohort (its largest transaction), and every top sender
links to the real Solana transaction or account on Solscan (`https://solscan.io/tx/<tx_hash>`), so
the events behind any aggregate can be checked against the chain. Aggregates are computed in
`lib/vintage.js` from exactly the events listed on the page. No wallet connection, no transactions,
no signing.

## Methodology

- Event USD is CoinGecko's `volume_in_usd` (both tokens combined). Gross adds/removes sum it by kind.
- Price orientation: the pool's base token, unless the base is a stablecoin and the quote is not,
  then the non-stable side, labelled. Event prices are matched by token address; unmatched events
  are excluded from price math and counted.
- Bands divide each event's price at the time by the shown (labelled snapshot or live) price:
  `<0.5x`, `0.5-0.9x`, `0.9-1.1x`, `1.1-2x`, `>2x`, USD-weighted, with a plain-English descriptor,
  USD figure, share, and event count next to every bar.
- "VW" is the dollar-weighted average event price. "Above / near / below" uses the same 0.9–1.1x
  window as the bands.
- Monthly cohorts group gross flow by UTC month; sender concentration groups gross flow by
  `tx_from_address`.
- "Before you LP" has five rows, derived only from the shown events and pool fields. Price flags
  at dollar-weighted adds of at least 1.50x or at least 25% of priced gross adds above 2x;
  concentration at one sender over 50% of gross flow or the top three at least 80%; recent removes
  at gross removes of at least 10% of displayed reserve in the 30 days ending at the labelled data
  timestamp; coverage at truncation or at least 50% of events under $100. Ratio rows need 30 shown
  events, and the price row also needs 5 priced adds. Depth has no pass state, because a reported
  reserve is not executable depth. A truncated page cannot clear recent removes when the cap may
  have omitted older events inside the 30-day window.
- Calculations live in `lib/vintage.js` and `lib/checklist.js` and run identically on snapshot and
  live data.
- Accessibility: meaning is never colour-only (+/− labels, solid vs striped bars, figures beside
  every bar), text contrast on panels is 6.7:1 or better, and there are focus rings, a skip link,
  table captions and column scopes, `aria-pressed` filter buttons, a live result count, loading and
  error states, and a single-column mobile layout.

## Project layout

```text
app/                    home, /pool/[address] (+ loading), error, not-found (Next.js, JavaScript)
components/             pool search, event table (dust/kind/sort controls), shared UI
lib/vintage.js          pure vintage calculations
lib/checklist.js        published Before you LP rules over the shown events
lib/coingecko-adapter.js  parsing, pagination cap, fallback decisions (no key, no network)
lib/coingecko.server.js   server-only transport; the only module that reads the key
lib/snapshot.js         cached snapshot loader
tests/                  Node built-in tests: mock adapter + pinned snapshot numbers
data/snapshot.json      cached probe snapshot with fetched-at timestamps
data/probe-cache/       cached live pool-by-address test response
scripts/build-snapshot.mjs  rebuilds the snapshot from cached probe responses (no network)
DEMO.md                timed demo script (main cut and 90-second cut)
```

`scripts/build-snapshot.mjs` documents exactly how the snapshot was assembled; it reads a probe
cache directory passed as an argument, which is not bundled here beyond `data/probe-cache/`. The
snapshot itself is included, so the app and tests run without it.

Attribution: Data by [CoinGecko](https://www.coingecko.com).

## License

Code is [MIT](LICENSE). CoinGecko data remains subject to CoinGecko's terms, with attribution as above.
