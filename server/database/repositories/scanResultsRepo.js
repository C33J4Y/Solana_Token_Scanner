const db = require('../db');

let _upsertStmt = null;
function getUpsertStmt() {
  if (!_upsertStmt) _upsertStmt = db.prepare(`
  INSERT INTO scan_results (
    mint_address, pair_address, symbol, name, dex_id,
    price_usd, price_native, market_cap, fdv, liquidity_usd,
    volume_24h, volume_1h, volume_5m,
    txns_buys_5m, txns_sells_5m, txns_buys_1h, txns_sells_1h,
    txns_buys_24h, txns_sells_24h,
    price_change_5m, price_change_1h, price_change_24h,
    pair_created_at, rug_score, rug_risk_level,
    is_mintable, is_freezable, lp_locked, holder_count,
    top10_pct, insiders_pct, bundler_pct, snipers_pct, risk_flags, image_url,
    flow_score, chart_score, signal_score, signal_type,
    creator_trust_score, jeet_rate, smart_money_count,
    scan_mode, passed, failed_stage, failed_reason,
    first_seen_at, last_updated_at
  ) VALUES (
    @mintAddress, @pairAddress, @symbol, @name, @dexId,
    @priceUsd, @priceNative, @marketCap, @fdv, @liquidity,
    @volume24h, @volume1h, @volume5m,
    @txnsBuys5m, @txnsSells5m, @txnsBuys1h, @txnsSells1h,
    @txnsBuys24h, @txnsSells24h,
    @priceChange5m, @priceChange1h, @priceChange24h,
    @pairCreatedAt, @rugScore, @rugRiskLevel,
    @isMintable, @isFreezable, @lpLocked, @holderCount,
    @top10Pct, @insidersPct, @bundlerPct, @snipersPct, @riskFlags, @imageUrl,
    @flowScore, @chartScore, @signalScore, @signalType,
    @creatorTrustScore, @jeetRate, @smartMoneyCount,
    @scanMode, @passed, @failedStage, @failedReason,
    @now, @now
  )
  ON CONFLICT(mint_address) DO UPDATE SET
    pair_address = excluded.pair_address,
    price_usd = excluded.price_usd,
    price_native = excluded.price_native,
    market_cap = excluded.market_cap,
    fdv = excluded.fdv,
    liquidity_usd = excluded.liquidity_usd,
    volume_24h = excluded.volume_24h,
    volume_1h = excluded.volume_1h,
    volume_5m = excluded.volume_5m,
    txns_buys_5m = excluded.txns_buys_5m,
    txns_sells_5m = excluded.txns_sells_5m,
    txns_buys_1h = excluded.txns_buys_1h,
    txns_sells_1h = excluded.txns_sells_1h,
    txns_buys_24h = excluded.txns_buys_24h,
    txns_sells_24h = excluded.txns_sells_24h,
    price_change_5m = excluded.price_change_5m,
    price_change_1h = excluded.price_change_1h,
    price_change_24h = excluded.price_change_24h,
    rug_score = excluded.rug_score,
    rug_risk_level = excluded.rug_risk_level,
    lp_locked = excluded.lp_locked,
    image_url = COALESCE(excluded.image_url, scan_results.image_url),
    top10_pct = excluded.top10_pct,
    insiders_pct = excluded.insiders_pct,
    bundler_pct = excluded.bundler_pct,
    snipers_pct = excluded.snipers_pct,
    risk_flags = excluded.risk_flags,
    flow_score = excluded.flow_score,
    chart_score = excluded.chart_score,
    signal_score = excluded.signal_score,
    signal_type = excluded.signal_type,
    creator_trust_score = excluded.creator_trust_score,
    jeet_rate = excluded.jeet_rate,
    smart_money_count = excluded.smart_money_count,
    passed = excluded.passed,
    failed_stage = excluded.failed_stage,
    failed_reason = excluded.failed_reason,
    last_updated_at = excluded.last_updated_at,
    scan_count = scan_results.scan_count + 1
`);
  return _upsertStmt;
}

module.exports = {
  upsert(token) {
    const now = Date.now();
    return getUpsertStmt().run({
      mintAddress: token.mintAddress,
      pairAddress: token.pairAddress || null,
      symbol: token.symbol || null,
      name: token.name || null,
      dexId: token.dexId || null,
      priceUsd: token.priceUsd || 0,
      priceNative: token.priceNative || 0,
      marketCap: token.marketCap || 0,
      fdv: token.fdv || 0,
      liquidity: token.liquidity || 0,
      volume24h: token.volume24h || 0,
      volume1h: token.volume1h || 0,
      volume5m: token.volume5m || 0,
      txnsBuys5m: token.txnsBuys5m || 0,
      txnsSells5m: token.txnsSells5m || 0,
      txnsBuys1h: token.txnsBuys1h || 0,
      txnsSells1h: token.txnsSells1h || 0,
      txnsBuys24h: token.txnsBuys24h || 0,
      txnsSells24h: token.txnsSells24h || 0,
      priceChange5m: token.priceChange5m || 0,
      priceChange1h: token.priceChange1h || 0,
      priceChange24h: token.priceChange24h || 0,
      pairCreatedAt: token.pairCreatedAt || null,
      rugScore: token.rugScore ?? null,
      rugRiskLevel: token.rugRiskLevel || 'unknown',
      isMintable: token.isMintable ? 1 : 0,
      isFreezable: token.isFreezable ? 1 : 0,
      lpLocked: (token.lpLocked || token.lpBurned) ? 1 : 0,
      holderCount: token.holderCount || null,
      top10Pct: token.top10Pct ?? null,
      insidersPct: token.insidersPct ?? null,
      bundlerPct: token.bundlerPct ?? null,
      snipersPct: token.snipersPct ?? null,
      riskFlags: token.riskFlags && token.riskFlags.length ? JSON.stringify(token.riskFlags) : null,
      imageUrl: token.imageUrl || null,
      flowScore: token.flowScore || 0,
      chartScore: token.chartScore || 0,
      signalScore: token.signalScore || 0,
      signalType: token.signalType || 'watch',
      creatorTrustScore: token.creatorTrustScore || 0,
      jeetRate: token.jeetRate || 0,
      smartMoneyCount: token.smartMoneyCount || 0,
      scanMode: token.scanMode || 'alpha',
      passed: token.passed ? 1 : 0,
      failedStage: token.failedStage || null,
      failedReason: token.failedReason || null,
      now,
    });
  },

  getByMint(mintAddress) {
    return db.prepare('SELECT * FROM scan_results WHERE mint_address = ?').get(mintAddress);
  },

  getRecent(limit = 50, mode = null) {
    if (mode) {
      return db.prepare(
        'SELECT * FROM scan_results WHERE scan_mode = ? ORDER BY last_updated_at DESC LIMIT ?'
      ).all(mode, limit);
    }
    return db.prepare(
      'SELECT * FROM scan_results ORDER BY last_updated_at DESC LIMIT ?'
    ).all(limit);
  },

  getSignals(limit = 50) {
    return db.prepare(
      'SELECT * FROM scan_results WHERE passed = 1 ORDER BY signal_score DESC, last_updated_at DESC LIMIT ?'
    ).all(limit);
  },

  getPassRate() {
    const total = db.prepare('SELECT COUNT(*) as count FROM scan_results').get();
    const passed = db.prepare('SELECT COUNT(*) as count FROM scan_results WHERE passed = 1').get();
    return {
      total: total.count,
      passed: passed.count,
      rate: total.count > 0 ? (passed.count / total.count * 100).toFixed(1) : 0,
    };
  },

  search(query, limit = 20) {
    return db.prepare(
      `SELECT * FROM scan_results
       WHERE symbol LIKE ? OR name LIKE ? OR mint_address LIKE ?
       ORDER BY last_updated_at DESC LIMIT ?`
    ).all(`%${query}%`, `%${query}%`, `%${query}%`, limit);
  },

  cleanup(olderThanMs = 7 * 24 * 60 * 60 * 1000) {
    const cutoff = Date.now() - olderThanMs;
    return db.prepare('DELETE FROM scan_results WHERE last_updated_at < ? AND passed = 0').run(cutoff);
  },

  clearAll() {
    return db.prepare('DELETE FROM scan_results').run();
  },
};
