# The Charter — Filter & Gate Reference

The **charter** is the single source of truth for every pass/reject decision the
scanner makes. It lives in **`meme_charter.json`** at the repo root, is loaded by
`server/config/charter.js`, and is displayed live in the app's **Active Filters**
panel (Scanner page). Nothing in the pipeline hardcodes a threshold — change the
JSON and the whole system follows.

> **Design principle:** *gates decide who survives; nothing ranks.* There is no
> scoring/tiering layer. A token either clears the charter (→ **Signal**) or it is
> rejected with a coded reason.

The charter has two stages, applied in order:

1. **Discovery filter** — cheap, runs on DexScreener-only data before any expensive calls.
2. **Hard gate** — the actual pass/reject decision, run on deeply-enriched data.

---

## 1. Discovery filter (§2)

Drops tokens outside the micro-cap band **before** RugCheck/Helius/Birdeye calls
are spent on them. Source: DexScreener (`enrichBasic`). Implemented in
`server/services/filters/structuralFilter.js`.

| Field (`discovery_filters`) | Rule | Why |
|---|---|---|
| `min_liquidity_usd` | Liquidity ≥ $100K | Exit safety, not quality. Below this even small size distorts price. |
| `min/max_market_cap_usd` | $250K – $2M | The micro-cap band this tool targets. |
| `min/max_pair_age_hours` | 12h – 720h (30d) | < 12h is the sniper/bundler formation window (unreadable); > 30d filters dead memes. |
| `min_volume_24h_usd` | ≥ $500K | Real trading activity. |
| `min_txns_24h` / `min_txns_6h` | ≥ 3,000 / ≥ 500 | Sustained participation, not a single whale. |
| `exclude_boosted` / `exclude_ads` | drop paid-promo tokens | Boost badges correlate strongly with pump-and-dump. |
| `chain` | `solana` | Chain guard. |

A token failing **any** discovery filter is dropped (and may be requeued if it's a
near-miss). It never reaches the gate.

---

## 2. Hard gate (§3) — the pass/reject decision

After a token clears discovery and is deeply enriched, it must clear **every**
hard gate. Any single failure = reject, logged to the [rejection journal](#rejection-journal).
Implemented in `server/services/filters/hardGate.js`.

| Gate (`hard_gate`) | Rule | Source |
|---|---|---|
| `require_mint_revoked` | Mint authority revoked | RugCheck full report |
| `require_freeze_revoked` | Freeze authority revoked | RugCheck full report |
| `require_lp_locked_or_burned` | LP locked **or** burned (see below) | RugCheck report `markets[].lp` |
| `max_top10_holders_pct` | Top-10 holders ≤ 30% | RugCheck top holders |
| `max_insiders_pct` | Insiders ≤ 10% | RugCheck insider networks |
| `max_bundlers_pct` | Bundlers ≤ 5% | Trench.bot → Helius heuristic |
| `max_snipers_pct` | Snipers ≤ 5% | RugCheck |

---

## LP lock/burn gate — exact logic

**The LP gate is an OR: LP must be locked _or_ burned. Either one passes; it only
rejects when LP is _neither_.**

```js
if (cfg.require_lp_locked_or_burned) {
  if (!token.lpLocked && !token.lpBurned) {
    return reject('lp_status', …, 'LP not locked or burned');
  }
}
```

Details of how "locked" / "burned" are determined:

- **"Locked" means ≥ 50%** of the LP is locked — **not** 100%. Sourced from the
  RugCheck full report's `markets[].lp` lock percentage (`parseReportLpPct` in
  `server/services/api/index.js`), which passes the gate when `> 50`.
- **Burned LP still passes**, even though the dedicated `lpBurned` flag is
  currently always `false`. RugCheck's `/lockers` endpoint (which separately
  flagged burns) now returns **401 (auth required)** and is disabled. However, a
  burned LP typically appears as ~100% "locked" in the report's lock % (the LP
  tokens sit in a burn address), so it clears the `lpLocked` path anyway.

**Net behavior:** LP locked ≥ 50% **or** burned → **pass**; otherwise **reject**
with reason `lp_status`.

*Tuning options if you want it stricter:* require both locked AND burned, raise the
lock threshold (e.g. ≥ 90% / 100%), or wire a dedicated burn-detection source.

---

## Missing-data policy (split)

APIs are imperfect (RugCheck rate-limits, fields can be absent). The gate applies a
**split** policy:

- **Fail-closed** (reject if unknown): **mint authority, freeze authority, LP.**
  These are the classic rug vectors — absence of proof is treated as unsafe.
- **Fail-open** (pass + attach a warning flag): **top-10, insiders, bundlers,
  snipers.** If the percentage simply isn't available, the token passes but the
  gap is flagged.

---

## Bundler detection (§3a)

Bundlers spread launch supply across many similarly-sized wallets so the top-10
number looks clean — the single most important kill-signal, and one top-10 alone
cannot catch. Sourcing (`server/services/bundlerDetection.js`):

1. **Trench.bot** (`TRENCH_API_KEY`) — purpose-built bundle API; authoritative when
   keyed (`estimated: false`).
2. **Helius / on-chain heuristic** — same-size wallet clustering from the current
   holder set; no extra RPC calls; coarse; flagged `estimated: true`. Catches
   obvious even-split bundles, under-reports sophisticated ones.

> GMGN is **not** used — it is Cloudflare fingerprint-blocked for server-side
> clients regardless of IP.

---

## Rejection journal

Every hard-gate rejection is recorded to the `gate_rejections` table:
`{ mint, symbol, name, gate_failed, actual_value, threshold, scan_mode, ts }`.

- Query: `GET /api/scanner/rejections` (optionally `?gate=bundlers`).
- Counts by gate: `GET /api/scanner/rejections/stats`.
- Recently-rejected mints are de-duped so they aren't re-processed every cycle.

---

## Tuning the charter

Edit `meme_charter.json`, then either restart the server or:

```bash
curl -X POST http://localhost:3001/api/scanner/charter/reload
```

The Active Filters panel and every gate pick up the change immediately.

> Note: `meme_charter.json` still contains `risk`, `costs`, `liquidity`, and
> `scoring_flags` sections left over from the removed paper-trading/sizing features.
> They are currently unused; only `discovery_filters` and `hard_gate` are active.

---

## Future: pre-entry filter (planned)

Reimplementing the removed entry-validation checks as **explicit charter gates**
(see [ROADMAP.md](../ROADMAP.md)):

- **Dev/creator wallet checks (priority):** dev sold > X% → reject; deployer with
  ≥ N prior rugs → reject (needs `creator_wallets` populated via Helius tracing).
- **Entry-timing guards:** 5m price change > +30% (chasing) → reject; 24h change >
  +900% (too late) → reject.

These would live under a new `pre_entry` section in `meme_charter.json`.
