const db = require('../db');

/**
 * Hard-gate rejection journal. Every token rejected by a hard gate is recorded
 * here so rejections are queryable (the user journals these) and so the scanner
 * can de-dupe — the same CA isn't re-surfaced on every scan cycle.
 */
module.exports = {
  record({ mintAddress, symbol, name, gateFailed, actual, threshold, scanMode, warnings }) {
    return db.prepare(`
      INSERT INTO gate_rejections (
        mint_address, symbol, name, gate_failed, actual_value, threshold,
        scan_mode, warnings, rejected_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).run(
      mintAddress,
      symbol || null,
      name || null,
      gateFailed,
      actual != null ? String(actual) : null,
      threshold != null ? String(threshold) : null,
      scanMode || null,
      warnings && warnings.length ? JSON.stringify(warnings) : null,
      Date.now()
    );
  },

  /**
   * Was this CA rejected within the given window? Used to skip re-processing.
   */
  wasRecentlyRejected(mintAddress, windowMs = 6 * 60 * 60 * 1000) {
    const cutoff = Date.now() - windowMs;
    const row = db.prepare(
      'SELECT 1 FROM gate_rejections WHERE mint_address = ? AND rejected_at > ? LIMIT 1'
    ).get(mintAddress, cutoff);
    return !!row;
  },

  getRecent(limit = 100) {
    return db.prepare(
      'SELECT * FROM gate_rejections ORDER BY rejected_at DESC LIMIT ?'
    ).all(limit);
  },

  getByGate(gate, limit = 100) {
    return db.prepare(
      'SELECT * FROM gate_rejections WHERE gate_failed = ? ORDER BY rejected_at DESC LIMIT ?'
    ).all(gate, limit);
  },

  /**
   * Rejection counts grouped by gate — shows which gate is killing the most.
   */
  getStats() {
    return db.prepare(`
      SELECT gate_failed, COUNT(*) AS count
      FROM gate_rejections
      GROUP BY gate_failed
      ORDER BY count DESC
    `).all();
  },

  cleanup(olderThanMs = 30 * 24 * 60 * 60 * 1000) {
    const cutoff = Date.now() - olderThanMs;
    return db.prepare('DELETE FROM gate_rejections WHERE rejected_at < ?').run(cutoff);
  },
};
