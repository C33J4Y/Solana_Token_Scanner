# Architecture

How the scanner is put together: the scan loop, data sources, enrichment, the
database, and the real-time layer.

---

## Scan pipeline

One unified loop (`server/services/scanner/index.js`) runs every ~45s:

```
1. DISCOVER   Jupiter trending + top-traded, RugCheck trending, Birdeye screener
              → dedupe into a mint set
2. For each mint (batched, 5 at a time):
   a. enrichBasic(mint)        — DexScreener only (price, liq, mcap, vol, txns, age, boosts)
   b. discovery filter         — charter §2; drop outside the micro-cap band (cheap)
   c. enrichDeep(token)        — survivors only: RugCheck full report, Helius, Birdeye, bundlers
   d. hard gate                — charter §3; the pass/reject decision
   e. persist + emit           — upsert scan_results; log/journal rejections; emit signals
```

A separate **rescan** loop (~30s) re-evaluates near-miss tokens queued during discovery.

### Two-phase enrichment (why)

`enrichBasic` (DexScreener) is cheap and runs on **every** discovered token.
`enrichDeep` (RugCheck full report + Helius + Birdeye + bundler detection) is
expensive and runs **only for tokens that clear the discovery filter**. Since most
discovered tokens fail the micro-cap band, this keeps RugCheck/Helius/Birdeye call
volume low and avoids the rate-limit crashes the earlier single-phase design hit.

---

## Discovery sources

| Source | What it surfaces | Notes |
|---|---|---|
| **Jupiter** trending + top-traded | activity-ranked tokens | primary; ~100 mints/cycle |
| **RugCheck** trending | independent ranking | best-effort (flaky; handled gracefully) |
| **Birdeye** v3 token-list screener | tokens **filtered to the charter band** server-side | throttled to ~every 20 min for free-tier quota; the only source that surfaces qualifying micro-caps *before* they trend |

> GMGN is not usable server-side (Cloudflare fingerprint block). Trench.bot is used
> for bundler data (keyed), not discovery.

---

## External API integrations

`server/services/api/` — each wraps a rate-limited, cached HTTP client
(`utils/apiClient.js`) that also records **live health** (success/failure + latency).

| Service | Key | Provides |
|---|---|---|
| DexScreener | none | price, liquidity, mcap, volume, txns, age, token logos |
| Jupiter | free | trending / top-traded discovery |
| RugCheck | none | full report: authorities, top holders, insiders, LP lock % |
| Birdeye | required | micro-cap screener, OHLCV, unique-trader counts |
| Helius | required | on-chain holder distribution, bundler heuristic |
| Trench.bot | optional | authoritative bundler % |

### Health monitor

`server/services/healthMonitor.js` probes cheap endpoints on an interval so the
dashboard status lights stay fresh even when idle:

- Keyless APIs + Helius: probed every ~2 min.
- Birdeye: probed ~every 20 min (free-tier quota) — so its light may read **grey
  (stale)** when the scanner is idle; it's green while scanning (the screener hits
  it every ~3 min).
- Status per service: `ok` (recent success) · `down` (recent failure) · `no_key` ·
  `stale` (>5 min since last check) · `unknown` (never called).

---

## Database (SQLite / better-sqlite3)

`server/database/` — `data/scanner.db` (git-ignored). Migrations are additive and
idempotent (`migrations.js`).

**Active tables**
- `scan_results` — latest snapshot per token (UNIQUE `mint_address`, upserted each
  scan). Holds pass/fail, gate percentages (top10/insiders/bundler/snipers), image
  URL, etc. *Note: only the latest state is kept — there is no signal history.*
- `gate_rejections` — append-only journal of hard-gate rejections.

**Legacy tables** (present but unused by the current charter-only build): `positions`,
`alerts`, `alert_history`, `watchlist`, `creator_wallets`, `smart_wallets`,
`trade_patterns`, `ohlcv_cache`, `backtest_results`. Kept for now; safe to drop.

---

## Real-time layer

socket.io (`server/services/socketManager.js`):
- `signals` channel → `signals:new` when a token clears the charter.
- `scanner:status` → running state + live API health (dashboard polls this every 30s too).

---

## Frontend

React + Vite (`client/`), proxying `/api` and `/socket.io` to `:3001`.

- **Pages:** `Dashboard` (System Status + live signal cards), `Scanner` (Active
  Filters panel + full scanned table), `TokenDetail` (metrics + charter gate breakdown).
- **State:** Zustand stores (`scannerStore`) + React Query (`useTokenData`, `useCharter`).
- **Key utils:** `gates.js` (client mirror of the hard gate for display),
  `verdict.js` (maps a scan row to a Signal chip or a rejection-reason chip).
- **Sockets:** `hooks/useSocket.js` subscribes to `signals` + `scanner:status`.

### Verdict semantics (Scanner table / cards)

- **Passed** → green **Signal** chip (no tiers — charter-only).
- **Rejected** → reason chip, colored by where it died:
  - 🔴 red = hard-gate failure (Bundlers, Top-10, Insiders, Snipers, Mint/Freeze auth, LP)
  - 🟡 amber = discovery filter (Boosted, Low liq/vol/txns, MCap low/high)
  - ⚪ grey = other (Too new, Too old)
  - Hover a chip for the full `failed_reason`.

---

## Testing

`server/tests/gateRegression.js` (`npm test`) locks in the hard-gate behavior with
fixture cases (CATWIF/TMB/BIF), per-gate independence, and the fail-open/fail-closed
missing-data policy.
