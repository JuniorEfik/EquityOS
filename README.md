# EquityOS

**Build your own market.** EquityOS is a non-custodial programmable stock-index studio on Base. Discover real Coinbase-issued tokenized stocks, compose exact allocation methodologies, publish versioned definitions with a wallet, and inspect transparent concentration and rebalance analytics.

The production app is live on Netlify. [Open EquityOS](https://equityos-253.netlify.app)

`EquityIndexRegistry` is deployed on Base at `0xfE46477c467D964530Deb9B4a867E66396E98A39` in block `68321869`, with an exact Sourcify creation and runtime source match. [View registry](https://basescan.org/address/0xfE46477c467D964530Deb9B4a867E66396E98A39)

## What it does

- Retrieves the live, keyless [Base Tokenized Stocks API](https://docs.base.org/sdks/tokenized-stocks/overview), including cursor pagination and zero-supply assets. Issuer icons load through a restricted same-origin proxy with DNS fallback; missing icons retain ticker fallbacks.
- Uses token contract addresses—not tickers—as canonical identity and handles missing metadata, NAV, supply, paused features, and service failures explicitly.
- Builds indexes with 1–20 unique constituents and integer basis-point weights totaling exactly 10,000. Includes reordering, equal weights, local drafts, JSON export, and immediate previews.
- Registers public definitions through a dedicated, custody-free Solidity registry on Base (`8453`). Owners can update definitions, transfer ownership, and change active status.
- Reads Explore, Dashboard, My Indexes, featured indexes, direct index pages, and version history from the configured registry and its events.
- Reads B20 raw/UI supply, raw/UI wallet balances, current/scheduled multipliers, and `effectiveAt` onchain.
- Calculates concentration, observed value drift, threshold alerts, and non-executable rebalance previews from explicit raw balances and fresh total-return NAV.

EquityOS is not an exchange, broker, custodian, fund, stock issuer, or investment adviser. It does not trade, mint, redeem, hold, lend, borrow, or leverage assets.

## Run locally

Prerequisites: Node.js 22+, npm, Foundry, and a Chromium-compatible browser for E2E tests.

```bash
test -f .env.local || cp .env.example .env.local
npm ci
npm run dev
```

Open `http://localhost:3000`. Stock discovery works without a registry. New checkouts without `NEXT_PUBLIC_REGISTRY_ADDRESS` show an explicit unconfigured state rather than sample data; this workspace already contains the real deployment values.

### Environment

| Variable | Required | Purpose |
|---|---|---|
| `RPC_URL` | No | Server-side Base RPC URL. Defaults to `https://mainnet.base.org`. |
| `NEXT_PUBLIC_REGISTRY_ADDRESS` | For registry features | Verified `EquityIndexRegistry` deployment on Base. No default is invented. |
| `NEXT_PUBLIC_REGISTRY_DEPLOYMENT_BLOCK` | For recent history | Deployment block used as the lower event-query bound. |
| `NEXT_PUBLIC_WALLETCONNECT_PROJECT_ID` | No | Enables WalletConnect in addition to injected/Coinbase wallets. |
| `TOKENIZED_STOCKS_API_URL` | No | Official API base; defaults to the Coinbase endpoint. Server-only. |
| `BASESCAN_API_KEY` | For verification | Used in the contract verification shell. |

EquityOS reads Base through `/api/base-rpc` and stock data through `/api/stocks`. The Netlify deploy sets `RPC_URL` as a function secret for that deploy. The `NEXT_PUBLIC_` registry settings and WalletConnect project ID are included in the browser build. Wallets handle transaction signing and submission.

Do not put private keys in `.env.local`, source files, browser variables, or the application. Use an encrypted Foundry keystore for deployment.

## Verify the build

```bash
npm run check
npm run contracts:test
npm run test:e2e
npm audit
```

- `npm run check`: TypeScript, ESLint, and Vitest unit/component tests.
- `npm run contracts:test`: Foundry tests for registry behavior, failures, access control, events, and fuzzed allocations.
- `npm run test:e2e`: production build plus real Chromium desktop/mobile flows. The test server explicitly clears registry configuration to preserve unconfigured-state coverage and prevent accidental mainnet transactions. Live tests call the actual stock API; no wallet transaction is broadcast. Set `CHROME_PATH` if Chrome is not at `/usr/bin/google-chrome`.
- `cd contracts && forge fmt --check && forge lint`: Solidity formatting and lint checks.

Current executed evidence includes 68 Vitest tests, 18 Foundry tests, 6 Playwright tests, zero npm-audit vulnerabilities, and a successful Next.js production build.

## How Base and B20 are used

The app uses wagmi/viem with Base mainnet only. It validates the wallet chain, tracks the submitted definition through edits, and requires a successful receipt with the expected event from the configured registry before showing success. Explorer links use the mined transaction hash, and drafts survive cancellations or unrelated receipts. The registry stores definitions only; it cannot receive custody or move stock tokens.

B20 raw balances do not rebase during multiplier-based corporate actions. Share-equivalent display uses:

```text
balanceOfUI = balanceOf × uiMultiplier / 1e18
```

Pending changes are shown only when `effectiveAt` is later than the latest Base block timestamp. Raw token units remain the accounting base.

Chainlink NAV is already a **total-return reference**. Rebalance valuation therefore uses raw token balances × fresh NAV and does **not** multiply by `uiMultiplier` again. NAV is not an execution price. Missing, invalid, future-dated, zero, or older-than-24-hour values block valuation previews.

## Registry deployment

Deployment required `DEPLOY_CONFIRM=true`, an exact chain-ID check, an encrypted Foundry account, simulation, funding verification, and separate explicit broadcast approval.

- Transaction: [`0x27491e4ba058b134ad40c3f9fb39dbdd5fa41c52a43a0a1473c3eab84c2b60ac`](https://basescan.org/tx/0x27491e4ba058b134ad40c3f9fb39dbdd5fa41c52a43a0a1473c3eab84c2b60ac)
- Deployment block: `68321869`; gas used: `1,752,181`.
- Source verification: [Sourcify exact match](https://sourcify.dev/#/lookup/0xfE46477c467D964530Deb9B4a867E66396E98A39), verified on December 9, 2026. Basescan source verification remains pending.

## Known limitations

- Basescan source verification is pending. Sourcify verification and read-only deployment smoke checks are complete.
- NAV follows 24/5 equity-market feed behavior and can be stale overnight, on weekends, during holidays, or corporate actions. Freshness labels do not make it a tradable quote.
- The official API does not provide wallet positions, cost basis, trade history, P&L, reliable sector classifications, or historical performance. EquityOS does not invent them.
- Rebalance previews are only as reliable as entered/onchain balances and fresh NAV. They are not orders, quotes, tax guidance, or personalized recommendations.
- Full multiplier-event/corporate-action reconstruction is not claimed. Current and pending B20 reads are provided; complete historical analysis needs an indexer.
- Event history uses one RPC request for at most the latest 2,000 blocks, clamped to the configured deployment block. Older events are omitted; complete history requires an indexer or explorer.
- Drafts are browser-local and can be lost with site data. Onchain names/descriptions are public and may be permanent.
- This is an engineering review, not a formal external security audit or a legal/regulatory determination. Tokenized-stock eligibility restrictions apply, including exclusion of US persons.
