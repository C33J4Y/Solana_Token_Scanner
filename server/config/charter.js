const fs = require('fs');
const path = require('path');
const logger = require('../utils/logger');

/**
 * Charter config loader — single source of truth for all filter/gate/sizing
 * thresholds. Reads meme_charter.json from the repo root. The user maintains
 * that file manually; nothing in the pipeline should hardcode thresholds.
 *
 * Loaded once and cached. Call reload() to pick up manual edits without a
 * server restart (e.g. from an admin route or a file watcher).
 */

const CHARTER_PATH = path.resolve(__dirname, '../../meme_charter.json');

// Fallback used only if the file is missing/corrupt so the server still boots.
const FALLBACK_CHARTER = {
  charter_name: 'Memecoin Sleeve Charter (fallback)',
  sleeve_size_usd: 1000,
  risk: {
    risk_per_trade_pct: 1.0,
    daily_loss_cap_pct: 3.0,
    weekly_loss_cap_pct: 6.0,
    rug_tolerance_multiple: 2.5,
  },
  liquidity: { max_position_pct_of_pool: 0.5, min_pool_liquidity_usd: 100000 },
  costs: { platform_fee_pct_per_side: 1.0, slippage_pct_per_side: 1.0 },
  discovery_filters: {
    min_liquidity_usd: 100000,
    min_market_cap_usd: 250000,
    max_market_cap_usd: 10000000,
    min_pair_age_hours: 12,
    max_pair_age_hours: 720,
    min_txns_24h: 3000,
    min_volume_24h_usd: 500000,
    min_txns_6h: 500,
    chain: 'solana',
    exclude_boosted: true,
    exclude_ads: true,
  },
  hard_gate: {
    require_lp_locked_or_burned: true,
    require_mint_revoked: true,
    require_freeze_revoked: true,
    max_top10_holders_pct: 30.0,
    max_insiders_pct: 10.0,
    max_bundlers_pct: 5.0,
    max_snipers_pct: 5.0,
  },
  scoring_flags: {
    min_rr_after_costs: 3.0,
    wash_trade_min_traders_per_100k_vol: 40,
    phishing_pct_warn: 20.0,
    thin_holder_count: 2500,
  },
};

let _charter = null;

function load() {
  try {
    const raw = fs.readFileSync(CHARTER_PATH, 'utf8');
    _charter = JSON.parse(raw);
    logger.info(`Charter loaded: ${_charter.charter_name || 'unnamed'}`);
  } catch (err) {
    logger.error(`Failed to load meme_charter.json (${err.message}) — using fallback charter`);
    _charter = FALLBACK_CHARTER;
  }
  return _charter;
}

function getCharter() {
  if (!_charter) load();
  return _charter;
}

function reload() {
  return load();
}

// Convenience getters for the hot-path sections.
function discoveryFilters() {
  return getCharter().discovery_filters || FALLBACK_CHARTER.discovery_filters;
}
function hardGate() {
  return getCharter().hard_gate || FALLBACK_CHARTER.hard_gate;
}
function scoringFlags() {
  return getCharter().scoring_flags || FALLBACK_CHARTER.scoring_flags;
}
function riskConfig() {
  return getCharter().risk || FALLBACK_CHARTER.risk;
}
function liquidityConfig() {
  return getCharter().liquidity || FALLBACK_CHARTER.liquidity;
}
function costsConfig() {
  return getCharter().costs || FALLBACK_CHARTER.costs;
}
function sleeveSizeUsd() {
  return getCharter().sleeve_size_usd || FALLBACK_CHARTER.sleeve_size_usd;
}

module.exports = {
  getCharter,
  reload,
  discoveryFilters,
  hardGate,
  scoringFlags,
  riskConfig,
  liquidityConfig,
  costsConfig,
  sleeveSizeUsd,
  CHARTER_PATH,
};
