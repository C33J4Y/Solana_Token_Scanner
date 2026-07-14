const db = require('../db');

let _insertStmt = null;
let _bulkInsertTxn = null;

function getInsertStmt() {
  if (!_insertStmt) {
    _insertStmt = db.prepare(`
      INSERT OR REPLACE INTO ohlcv_cache
        (mint_address, timestamp, interval, open, high, low, close, volume)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?)
    `);
  }
  return _insertStmt;
}

function getBulkInsertTxn() {
  if (!_bulkInsertTxn) {
    _bulkInsertTxn = db.transaction((candles) => {
      const stmt = getInsertStmt();
      for (const c of candles) {
        stmt.run(c.mintAddress, c.timestamp, c.interval, c.open, c.high, c.low, c.close, c.volume);
      }
    });
  }
  return _bulkInsertTxn;
}

module.exports = {
  bulkInsert(candles) {
    if (!candles || candles.length === 0) return;
    getBulkInsertTxn()(candles);
  },

  get(mintAddress, interval, fromTs, toTs) {
    return db.prepare(`
      SELECT * FROM ohlcv_cache
      WHERE mint_address = ? AND interval = ? AND timestamp >= ? AND timestamp <= ?
      ORDER BY timestamp ASC
    `).all(mintAddress, interval, fromTs, toTs);
  },

  getLatest(mintAddress, interval, limit = 100) {
    return db.prepare(`
      SELECT * FROM ohlcv_cache
      WHERE mint_address = ? AND interval = ?
      ORDER BY timestamp DESC LIMIT ?
    `).all(mintAddress, interval, limit).reverse();
  },

  hasData(mintAddress, interval, fromTs, toTs) {
    const count = db.prepare(`
      SELECT COUNT(*) as count FROM ohlcv_cache
      WHERE mint_address = ? AND interval = ? AND timestamp >= ? AND timestamp <= ?
    `).get(mintAddress, interval, fromTs, toTs);
    return count.count > 0;
  },

  cleanup(olderThanMs = 30 * 24 * 60 * 60 * 1000) {
    const cutoff = Date.now() - olderThanMs;
    return db.prepare('DELETE FROM ohlcv_cache WHERE timestamp < ?').run(cutoff);
  },
};
