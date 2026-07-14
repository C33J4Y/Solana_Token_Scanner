const charter = require('../../config/charter');

/**
 * DISCOVERY FILTER (spec §2) — charter-driven, replaces the old hardcoded
 * structural thresholds. Runs on the cheap DexScreener-only enrichment
 * (enrichBasic) BEFORE any RugCheck/Helius calls, so expensive enrichment and
 * the hard gate only fire for survivors.
 *
 * A token failing ANY of these is dropped before scoring. Authority / LP /
 * holder checks are NO LONGER here — they moved to the hard gate (hardGate.js).
 *
 * Per the charter-replaces-both-modes decision, mode no longer changes the
 * thresholds; it only labels the discovery source. Every scan uses the charter.
 */
function structuralFilter(token, _mode = 'alpha') {
  const cfg = charter.discoveryFilters();
  const reasons = [];

  // Chain
  if (cfg.chain && token.chainId && token.chainId !== cfg.chain) {
    reasons.push(`chain ${token.chainId} != ${cfg.chain}`);
  }

  // Liquidity floor (exit safety — see charter rationale, do not lower)
  if (cfg.min_liquidity_usd != null && token.liquidity < cfg.min_liquidity_usd) {
    reasons.push(`liquidity $${fmtK(token.liquidity)} < min $${fmtK(cfg.min_liquidity_usd)}`);
  }

  // Market cap band
  if (cfg.min_market_cap_usd != null && token.marketCap < cfg.min_market_cap_usd) {
    reasons.push(`mcap $${fmtK(token.marketCap)} < min $${fmtK(cfg.min_market_cap_usd)}`);
  }
  if (cfg.max_market_cap_usd != null && token.marketCap > cfg.max_market_cap_usd) {
    reasons.push(`mcap $${fmtM(token.marketCap)} > max $${fmtM(cfg.max_market_cap_usd)}`);
  }

  // Pair age band (hours)
  if (token.pairCreatedAt) {
    const ageHours = (Date.now() - token.pairCreatedAt) / 3600000;
    if (cfg.min_pair_age_hours != null && ageHours < cfg.min_pair_age_hours) {
      reasons.push(`age ${ageHours.toFixed(1)}h < min ${cfg.min_pair_age_hours}h`);
    }
    if (cfg.max_pair_age_hours != null && ageHours > cfg.max_pair_age_hours) {
      reasons.push(`age ${(ageHours / 24).toFixed(0)}d > max ${(cfg.max_pair_age_hours / 24).toFixed(0)}d`);
    }
  } else if (cfg.min_pair_age_hours != null) {
    // No creation timestamp — cannot verify it's past the sniper-formation window
    reasons.push('pair age unknown');
  }

  // 24h transactions
  const txns24h = (token.txnsBuys24h || 0) + (token.txnsSells24h || 0);
  if (cfg.min_txns_24h != null && txns24h < cfg.min_txns_24h) {
    reasons.push(`24h txns ${txns24h} < min ${cfg.min_txns_24h}`);
  }

  // 6h transactions
  const txns6h = (token.txnsBuys6h || 0) + (token.txnsSells6h || 0);
  if (cfg.min_txns_6h != null && txns6h < cfg.min_txns_6h) {
    reasons.push(`6h txns ${txns6h} < min ${cfg.min_txns_6h}`);
  }

  // 24h volume
  if (cfg.min_volume_24h_usd != null && (token.volume24h || 0) < cfg.min_volume_24h_usd) {
    reasons.push(`24h vol $${fmtK(token.volume24h)} < min $${fmtK(cfg.min_volume_24h_usd)}`);
  }

  // Exclude paid promotion (DexScreener has no native filter — enforced here)
  if (cfg.exclude_boosted && token.hasActiveBoost) {
    reasons.push('boosted token (paid promo — excluded)');
  }
  if (cfg.exclude_ads && Array.isArray(token.labels) && token.labels.some((l) => /ad|promoted/i.test(String(l)))) {
    reasons.push('advertised token (excluded)');
  }

  if (reasons.length > 0) {
    return { passed: false, failedStage: 3, failedReason: reasons.join('; ') };
  }
  return { passed: true };
}

function fmtK(n) {
  return `${((n || 0) / 1000).toFixed(0)}K`;
}
function fmtM(n) {
  return `${((n || 0) / 1e6).toFixed(1)}M`;
}

module.exports = { structuralFilter };
