# Roadmap

Current state: a charter-only micro-cap scanner. Discovery filter → hard gate is
the entire pass/reject decision. Paper trading, scoring/signal tiers, alerts,
journal, backtest, and the trenches mode have all been removed to keep it focused.

---

## Near-term

- [ ] **Add `TRENCH_API_KEY`** — enables exact bundler % (the Helius heuristic
      fallback works without it, but under-reports sophisticated bundles).
- [ ] **Rejections review page** — UI for the `gate_rejections` journal
      (endpoints already exist: `/api/scanner/rejections[/stats]`).
- [ ] **In-app charter editor** — edit thresholds and hit the reload endpoint
      instead of editing `meme_charter.json` by hand (the read-only Active Filters
      panel is the foundation).
- [ ] **Birdeye health light** — widen its staleness window (~22 min) so it shows
      green off its last successful probe instead of grey between the quota-limited
      checks.

## Planned feature — pre-entry filter

Reimplement the removed entry-validation checks as **explicit charter gates** under
a new `pre_entry` section in `meme_charter.json`:

- **Dev / creator wallet checks (priority — "check dev wallets before entering"):**
  - Dev/creator sold > X% of allocation → reject
  - Deployer has ≥ N prior rugs → reject (needs `creator_wallets` populated via
    Helius wallet tracing)
  - Verify current dev-wallet holdings / behavior before signalling
- **Entry-timing guards:**
  - 5m price change > +30% → chasing a vertical pump → reject
  - 24h price change > +900% → too-late entry → reject

## Nice-to-have

- [ ] **Signal history / log** — `scan_results` keeps only the latest snapshot per
      token, so once a token stops passing there's no record it was ever a signal.
      An append-only signal-event log would give a reviewable "signals fired today".
- [ ] **Per-filter hit counts** in the Active Filters panel (e.g. "142 dropped on
      liquidity today") to show which filter does the most work.
- [ ] **OHLCV background refresh** if price/chart context is ever wanted again.

## Cleanup / tech debt

- [ ] Drop unused legacy DB tables (positions, alerts, watchlist, backtest_results,
      creator_wallets, smart_wallets, trade_patterns, ohlcv_cache).
- [ ] Remove orphaned files: `client/src/components/shared/{ScoreGauge,Sparkline}.jsx`,
      `server/database/repositories/{watchlistRepo,ohlcvRepo}.js`, the now-unused
      `/api/tokens/:mint/ohlcv` route, and the vestigial `risk`/`costs`/`scoring_flags`
      sections in `meme_charter.json`.
- [ ] `git init` + first commit to lock in the baseline.
