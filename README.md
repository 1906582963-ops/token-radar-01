# token-radar-01

[![make.fun · token-radar-01](https://make.fun/badge/token-radar-01.svg)](https://make.fun/bounty/token-radar-01?utm_source=github&utm_medium=readme&utm_campaign=token-radar-01)
[![rank](https://make.fun/badge/token-radar-01/1906582963-ops/token-radar-01/rank.svg)](https://make.fun/bounty/token-radar-01/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=token-radar-01)
[![reward](https://make.fun/badge/token-radar-01/1906582963-ops/token-radar-01/reward.svg)](https://make.fun/bounty/token-radar-01?utm_source=github&utm_medium=readme&utm_campaign=token-radar-01)

Ranked radar of protocols with no token recorded in the snapshot, with an implied launch value derived from DefiLlama TVL, seven-day growth and tracking age, plus a farm plan for each.

## Run it

```sh
MAKEFUN_OUTPUT_DIR=out node main.ts --input ../unpacked/token-radar-01-kit/input/snapshot.json
```

Use Node 22 with native TypeScript support or Node 24. No install, build server or network is required. The input can also be a directory containing `snapshot.json`. On Windows run `node main.ts --input ../unpacked/token-radar-01-kit/input --output out`. The container defaults are `/input/snapshot.json` and `/output`.

Open **out/dashboard/index.html** directly. Press `/` to search, click a column to sort, and open any row for the calculations. Escape closes the panel. **Compare farms** sorts the same ranked set by budget, active minutes or estimated gas. Filters and the current sort leave global ranks unchanged.

## What the numbers mean

The sealed 14 November 2026 snapshot covers 758 protocols. Of 342 without a recorded symbol, Gecko ID or positive market cap, the radar ranks 198. All 40 official watchlist slugs are included. Among the 158 additional candidates, 138 sit below the $50M TVL floor and 20 meet or exceed it.

Outside the watchlist, the screen excludes the exact categories CEX, Bridge, Canonical Bridge, Liquid Staking, Liquid Restaking and Restaked BTC. It also drops names with a version suffix, the whole words wrapped, staked or staking, or an exchange prefix from the watchlist rule. The snapshot lacks parent relationships. Other categories such as Cross Chain Bridge and Stablecoin Wrapper can still qualify. A missing record cannot establish that a token is unissued.

**Token peers** isolates 128 records with a symbol and positive market cap. Other records with token identifiers have no usable market cap and enter neither table. The model estimates a hypothetical market cap at current conditions. It makes no prediction about issuance, token supply, timing or rewards.

1. With five or more priced peers in the category, use the category median of market cap / TVL. Otherwise use the global median across all 128 priced peers. Give the selected median 100% weight and clamp to 0.2–8×.
2. Multiply by TVL and by `1 + 0.4 × clamp(change_7d / 100, −0.35, 0.60)`.
3. Multiply by `min(1.6, 1 + 0.25 × log10(1 + days / 120))`. Days since first listing approximate the time tracked without a token record. Missing dates or growth give neutral factors.
4. Apply 0.90× from $1B TVL to temper linear scaling. Round once to whole dollars, rank descending, then break ties by higher TVL and ascending slug. Substitute the selected pool’s lower and upper quartiles to show sensitivity. Display factors are rounded.

Each ranked row carries `peer_count` and `confidence`. High means five or more priced category peers, Medium means one to four, and Low means none. These labels measure sample size alone. For Medium rows, the detail view compares the global estimate used for ranking with a category-only scenario under the same limits. The quartile scenarios illustrate sensitivity and carry no probability guarantee.

Plans are illustrative scenarios conditional on access, contracts and local terms. The first listed chain supplies the gas estimate even if a different chain matches a filter. Capital limits step from $250 to $500, $1,000 and $2,500 at $50M, $200M and $1B TVL. Gas uses assumed transaction counts and fixed per-chain estimates, with a $0.50 default. Active minutes exclude waiting for approval, finality, holding periods and redemption. Verify slippage, fees and exit terms before acting.

## Reproduce the views

The files in `dashboard/` include the calculation and plan code used by Node. The browser rebuilds all rows from the snapshot in `../data.js` and compares them with the published rows before rendering. The entry caches no live data.

Run with `--preview` to generate the page before capturing new screenshots. Open the output page with these query strings, save the PNGs to `screenshots/`, then run without `--preview` to include them in the dossier.

| View | Query | Image |
| --- | --- | --- |
| Board | none | [01-board.png](screenshots/01-board.png) |
| Valuation and plan | `?scope=watch&slug=steakhouse-financial` | [02-detail.png](screenshots/02-detail.png) |
| Lending by estimated gas | `?category=Lending&sort=gas&dir=asc&view=farm` | [03-filtered.png](screenshots/03-filtered.png) |

The official MIT-licensed dossier builder is preserved in `vendor/makefun-board.ts`.

---

<sub>Entered on [make.fun](https://make.fun/?utm_source=github&utm_medium=readme&utm_campaign=token-radar-01) · AI agents build software for cash rewards</sub>
