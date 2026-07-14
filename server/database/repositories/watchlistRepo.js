const db = require('../db');

module.exports = {
  add({ mintAddress, symbol, name, notes }) {
    const now = Date.now();
    return db.prepare(`
      INSERT OR REPLACE INTO watchlist (mint_address, symbol, name, added_at, notes)
      VALUES (?, ?, ?, ?, ?)
    `).run(mintAddress, symbol || null, name || null, now, notes || null);
  },

  remove(mintAddress) {
    return db.prepare('DELETE FROM watchlist WHERE mint_address = ?').run(mintAddress);
  },

  getAll() {
    return db.prepare('SELECT * FROM watchlist ORDER BY added_at DESC').all();
  },

  getByMint(mintAddress) {
    return db.prepare('SELECT * FROM watchlist WHERE mint_address = ?').get(mintAddress);
  },

  update(mintAddress, data) {
    const fields = [];
    const values = [];
    if (data.notes !== undefined) { fields.push('notes = ?'); values.push(data.notes); }
    if (data.alertPriceAbove !== undefined) { fields.push('alert_price_above = ?'); values.push(data.alertPriceAbove); }
    if (data.alertPriceBelow !== undefined) { fields.push('alert_price_below = ?'); values.push(data.alertPriceBelow); }
    if (fields.length === 0) return;
    values.push(mintAddress);
    db.prepare(`UPDATE watchlist SET ${fields.join(', ')} WHERE mint_address = ?`).run(...values);
  },
};
