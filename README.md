# SOL Scanner

> A charter-gated Solana **micro-cap memecoin scanner**. It continuously discovers newly-active micro-caps and surfaces only the ones that clear a configurable set of hard safety gates (the **charter**). No paper trading, no scoring black box — a token either passes the charter or it doesn't.

**⚠️ For educational / research use only. Not financial advice. No real funds are traded.**

---

## What it does

The scanner runs a single loop that:

1. **Discovers** actively-traded Solana tokens from multiple sources (Jupiter, RugCheck, Birdeye).
2. **Filters** them to a micro-cap band (the charter's discovery filters) — cheaply, before any expensive calls.
3. **Gates** the survivors through hard rug-vector checks (authorities, LP, holder concentration, bundlers, snipers).
4. **Signals** anything that clears the gate — shown live on the dashboard and in the scanner table.

**Core principle:** *gates decide who survives; nothing ranks.* The charter (`meme_charter.json`) is the single source of truth for every pass/reject decision.

---

## Features

- **Unified micro-cap scanner** — one scan loop, discovery from Jupiter trending/top-traded, RugCheck trending, and a Birdeye market-cap–filtered screener.
- **Charter hard gate** — mint/freeze authority, LP lock/burn, top-10 %, insiders %, bundlers %, snipers % — all tunable in one JSON file.
- **Bundler detection** — Trench.bot API (authoritative, keyed) with a Helius on-chain heuristic fallback.
- **Two-phase enrichment** — cheap DexScreener filter first, expensive RugCheck/Helius/Birdeye only for survivors (protects rate limits).
- **Live API health lights** — dashboard status reflects *real* request outcomes + latency, not hardcoded values.
- **Gate-rejection journal** — every rejected token is logged with the gate it failed and the actual-vs-threshold values.
- **Active Filters panel** — the charter is displayed in-app so you always see what's gating the list.
- **Token detail** — per-token charter gate breakdown, metrics, holders, logos.

---

## How it works

```
 Discovery sources                Cheap filter            Expensive checks        Decision
 ─────────────────                ───────────             ────────────────        ────────
 Jupiter trending  ┐                                    ┌ RugCheck full report
 Jupiter traded    ├─► dedupe ─►  enrichBasic  ─► DISCOVERY ─► enrichDeep  ─► HARD GATE ─► Signal ✅
 RugCheck trending ┤              (DexScreener)   FILTER    │  Helius / Birdeye              or
 Birdeye screener  ┘                              (charter) └ Trench bundlers      Reject (reason) ❌
```

- **Discovery filter** drops tokens outside the charter band (liquidity / market cap / age / volume / txns, and boosted/ads) *before* spending API calls on them.
- **Hard gate** is the entire pass/reject decision. Clearing it **is** the signal.
- Rejections are logged to a queryable journal; recently-rejected tokens are de-duped so they aren't re-surfaced every cycle.

See **[docs/ARCHITECTURE.md](docs/ARCHITECTURE.md)** for the full pipeline and **[docs/CHARTER.md](docs/CHARTER.md)** for the charter/gate reference.

---

## The charter (at a glance)

All thresholds live in **`meme_charter.json`** and are shown live in the app's **Active Filters** panel.

| Discovery (who gets deep-scanned) | Hard gate (pass / reject) |
|---|---|
| Liquidity ≥ $100K | Mint authority must be revoked |
| Market cap $250K – $2M | Freeze authority must be revoked |
| Pair age 12h – 30d | LP locked **or** burned (≥ 50%) |
| 24h volume ≥ $500K | Top-10 holders ≤ 30% |
| 24h txns ≥ 3,000 · 6h txns ≥ 500 | Insiders ≤ 10% |
| Boosted / ads excluded | Bundlers ≤ 5% · Snipers ≤ 5% |

**Missing-data policy (split):** authorities & LP **fail-closed** (reject if unknown); concentration %s **fail-open** (pass + flag). Full detail in [docs/CHARTER.md](docs/CHARTER.md).

---

## Tech stack

| Layer | Stack |
|---|---|
| Frontend | React 18, Vite, TailwindCSS v4, Zustand, React Query, socket.io-client |
| Backend | Node.js, Express, socket.io, better-sqlite3, node-cron |
| Data APIs | DexScreener, Jupiter, RugCheck (no key) · Birdeye, Helius, Trench.bot (keyed) |

---

## Quick start

### Prerequisites
- Node.js 18+
- API keys: **Birdeye** and **Helius** (free tiers), **Jupiter** (free). **Trench.bot** is optional (enables exact bundler %).

### Install & configure
```bash
npm install                 # installs client + server workspaces
cp .env.example .env        # then fill in your API keys
```

`.env`:
```
BIRDEYE_API_KEY=...         # https://birdeye.so  (free: ~1000 req/day)
HELIUS_API_KEY=...          # https://helius.dev  (free: ~100k credits/day)
JUPITER_API_KEY=...         # https://portal.jup.ag
TRENCH_API_KEY=...          # https://trench.bot  (optional — exact bundler %)
PORT=3001
```

### Run
```bash
npm run dev                 # server (:3001) + client (:5173) together
# or individually:
npm run dev:server
npm run dev:client
```
Open **http://localhost:5173**, then hit **Start** on the Dashboard or Scanner to begin scanning.

### Test
```bash
npm test                    # charter hard-gate regression suite
```

---

## Configuration

- **`meme_charter.json`** — every filter/gate threshold. Edit it and either restart, or `POST /api/scanner/charter/reload` to apply without a restart. Changes are reflected live in the Active Filters panel.
- **`.env`** — API keys + server config.

---

## API reference

**Scanner**
| Method | Endpoint | Purpose |
|---|---|---|
| GET | `/api/scanner/status` | running state, tokens scanned, live API health |
| POST | `/api/scanner/start` · `/stop` | control the scan loop |
| GET | `/api/scanner/results?signals=true&limit=` | scanned tokens (all, or signals only) |
| GET | `/api/scanner/stats` | pass rate, totals |
| GET | `/api/scanner/charter` | active charter (thresholds) |
| POST | `/api/scanner/charter/reload` | re-read `meme_charter.json` |
| GET | `/api/scanner/rejections` · `/rejections/stats` | gate-rejection journal |
| DELETE | `/api/scanner/results` | clear scanned results |

**Tokens**
| Method | Endpoint | Purpose |
|---|---|---|
| GET | `/api/tokens/:mint` | full enriched token (on-demand deep enrich) |
| GET | `/api/tokens/:mint/report` | raw RugCheck report |
| GET | `/api/tokens/:mint/holders` | top holders (Helius) |
| GET | `/api/tokens/search?q=` | search scanned tokens |

---

## Project structure

```
meme_charter.json          # charter — single source of truth for all gates
server/
  index.js                 # express + socket.io + health monitor bootstrap
  config/charter.js        # charter loader (+ hot reload)
  services/
    scanner/index.js       # the unified scan loop
    filters/
      structuralFilter.js  # discovery filter (charter §2)
      hardGate.js          # hard gate (charter §3)  ← the pass/reject decision
      pipeline.js          # discovery → gate orchestration
    bundlerDetection.js    # Trench → Helius heuristic
    healthMonitor.js       # periodic API health probes
    api/                   # dexscreener, jupiter, rugcheck, birdeye, helius, trench
  database/                # better-sqlite3 (scan_results, gate_rejections, …)
  routes/                  # scanner, tokens
client/
  src/
    pages/                 # Dashboard, Scanner, TokenDetail
    components/
      scanner/CharterFilters.jsx   # the Active Filters panel
      dashboard/                   # MarketHealth (status lights), SignalCard
    utils/                 # gates.js, verdict.js, formatters.js
docs/
  CHARTER.md               # charter & gate reference (incl. LP logic)
  ARCHITECTURE.md          # pipeline, data sources, DB, sockets
ROADMAP.md                 # pending work & future filters
```

---

## Roadmap

See **[ROADMAP.md](ROADMAP.md)**. Highlights:
- Add `TRENCH_API_KEY` for exact bundler numbers (heuristic fallback works without it).
- Pre-entry **dev-wallet filter** (dev sold %, deployer rug history) + entry-timing guards — as new charter gates.
- Rejections review page; in-app charter editor.

---

## Disclaimer

This project is a **paper/research tool for educational purposes only**. It performs no trades, holds no funds, and provides no financial advice. Memecoins are extremely high-risk. Always do your own research.
