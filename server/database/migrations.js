const db = require('./db');
const logger = require('../utils/logger');

function runMigrations() {
  logger.info('Running database migrations...');

  db.exec(`
    -- Core scan results from the scanner engine
    CREATE TABLE IF NOT EXISTS scan_results (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      mint_address TEXT NOT NULL UNIQUE,
      pair_address TEXT,
      symbol TEXT,
      name TEXT,
      dex_id TEXT,
      price_usd REAL,
      price_native REAL,
      market_cap REAL,
      fdv REAL,
      liquidity_usd REAL,
      volume_24h REAL,
      volume_1h REAL,
      volume_5m REAL,
      txns_buys_5m INTEGER DEFAULT 0,
      txns_sells_5m INTEGER DEFAULT 0,
      txns_buys_1h INTEGER DEFAULT 0,
      txns_sells_1h INTEGER DEFAULT 0,
      txns_buys_24h INTEGER DEFAULT 0,
      txns_sells_24h INTEGER DEFAULT 0,
      price_change_5m REAL DEFAULT 0,
      price_change_1h REAL DEFAULT 0,
      price_change_24h REAL DEFAULT 0,
      pair_created_at INTEGER,
      rug_score REAL,
      rug_risk_level TEXT DEFAULT 'unknown',
      is_mintable INTEGER DEFAULT 0,
      is_freezable INTEGER DEFAULT 0,
      lp_locked INTEGER DEFAULT 0,
      top_holder_pct REAL,
      holder_count INTEGER,
      flow_score REAL DEFAULT 0,
      chart_score REAL DEFAULT 0,
      signal_score REAL DEFAULT 0,
      signal_type TEXT DEFAULT 'watch',
      creator_trust_score REAL DEFAULT 0,
      jeet_rate REAL DEFAULT 0,
      smart_money_count INTEGER DEFAULT 0,
      scan_mode TEXT DEFAULT 'alpha',
      passed INTEGER DEFAULT 0,
      failed_stage INTEGER,
      failed_reason TEXT,
      first_seen_at INTEGER NOT NULL,
      last_updated_at INTEGER NOT NULL,
      scan_count INTEGER DEFAULT 1
    );

    -- Paper trading positions
    CREATE TABLE IF NOT EXISTS positions (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      mint_address TEXT NOT NULL,
      pair_address TEXT,
      symbol TEXT,
      name TEXT,
      entry_price REAL NOT NULL,
      entry_time INTEGER NOT NULL,
      exit_price REAL,
      exit_time INTEGER,
      size_usd REAL NOT NULL,
      size_tokens REAL DEFAULT 0,
      current_price REAL,
      pnl_usd REAL DEFAULT 0,
      pnl_percent REAL DEFAULT 0,
      peak_price REAL,
      exit_reason TEXT,
      hold_duration_minutes INTEGER DEFAULT 0,
      scan_mode TEXT,
      status TEXT DEFAULT 'open',
      trailing_stop_pct REAL DEFAULT 25,
      take_profit_pct REAL DEFAULT 100,
      time_limit_minutes INTEGER DEFAULT 480,
      user_rating TEXT,
      user_notes TEXT,
      user_tags TEXT,
      created_at INTEGER NOT NULL
    );

    -- OHLCV cache for backtest and charts
    CREATE TABLE IF NOT EXISTS ohlcv_cache (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      mint_address TEXT NOT NULL,
      timestamp INTEGER NOT NULL,
      interval TEXT NOT NULL,
      open REAL,
      high REAL,
      low REAL,
      close REAL,
      volume REAL,
      UNIQUE(mint_address, timestamp, interval)
    );

    -- Watchlist
    CREATE TABLE IF NOT EXISTS watchlist (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      mint_address TEXT NOT NULL UNIQUE,
      symbol TEXT,
      name TEXT,
      added_at INTEGER NOT NULL,
      notes TEXT,
      alert_price_above REAL,
      alert_price_below REAL
    );

    -- Creator wallet tracking
    CREATE TABLE IF NOT EXISTS creator_wallets (
      wallet_address TEXT PRIMARY KEY,
      tokens_created INTEGER DEFAULT 0,
      tokens_rugged INTEGER DEFAULT 0,
      trust_score REAL DEFAULT 50,
      first_seen_at INTEGER,
      last_updated_at INTEGER
    );

    -- Smart money wallet tracking
    CREATE TABLE IF NOT EXISTS smart_wallets (
      wallet_address TEXT PRIMARY KEY,
      label TEXT,
      win_rate REAL DEFAULT 0,
      total_trades INTEGER DEFAULT 0,
      total_pnl_usd REAL DEFAULT 0,
      last_seen_at INTEGER,
      tracked_since INTEGER
    );

    -- Trade pattern insights cache
    CREATE TABLE IF NOT EXISTS trade_patterns (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      pattern_type TEXT NOT NULL,
      pattern_value TEXT,
      confidence REAL DEFAULT 0,
      sample_size INTEGER DEFAULT 0,
      last_calculated INTEGER
    );

    -- Alerts
    CREATE TABLE IF NOT EXISTS alerts (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      type TEXT NOT NULL,
      mint_address TEXT,
      symbol TEXT,
      condition_json TEXT NOT NULL,
      is_active INTEGER DEFAULT 1,
      last_triggered_at INTEGER,
      created_at INTEGER NOT NULL
    );

    -- Alert history
    CREATE TABLE IF NOT EXISTS alert_history (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      alert_id INTEGER REFERENCES alerts(id),
      triggered_at INTEGER NOT NULL,
      message TEXT,
      data_json TEXT
    );

    -- Backtest results
    CREATE TABLE IF NOT EXISTS backtest_results (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT,
      config_json TEXT NOT NULL,
      results_json TEXT,
      total_return_pct REAL,
      win_rate REAL,
      max_drawdown REAL,
      sharpe_ratio REAL,
      total_trades INTEGER,
      created_at INTEGER NOT NULL
    );

    -- Hard-gate rejections (journal + de-dupe source)
    CREATE TABLE IF NOT EXISTS gate_rejections (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      mint_address TEXT NOT NULL,
      symbol TEXT,
      name TEXT,
      gate_failed TEXT NOT NULL,
      actual_value TEXT,
      threshold TEXT,
      scan_mode TEXT,
      warnings TEXT,
      rejected_at INTEGER NOT NULL
    );

    -- Indexes
    CREATE INDEX IF NOT EXISTS idx_scan_mint ON scan_results(mint_address);
    CREATE INDEX IF NOT EXISTS idx_scan_signal ON scan_results(signal_type);
    CREATE INDEX IF NOT EXISTS idx_scan_mode ON scan_results(scan_mode);
    CREATE INDEX IF NOT EXISTS idx_scan_passed ON scan_results(passed);
    CREATE INDEX IF NOT EXISTS idx_scan_time ON scan_results(last_updated_at);
    CREATE INDEX IF NOT EXISTS idx_positions_status ON positions(status);
    CREATE INDEX IF NOT EXISTS idx_positions_mint ON positions(mint_address);
    CREATE INDEX IF NOT EXISTS idx_ohlcv_lookup ON ohlcv_cache(mint_address, interval, timestamp);
    CREATE INDEX IF NOT EXISTS idx_alerts_active ON alerts(is_active);
    CREATE INDEX IF NOT EXISTS idx_rejections_mint ON gate_rejections(mint_address);
    CREATE INDEX IF NOT EXISTS idx_rejections_time ON gate_rejections(rejected_at);
  `);

  // Additive columns for existing tables (SQLite has no ADD COLUMN IF NOT EXISTS)
  addColumnIfMissing('positions', 'stop_pct', 'REAL');
  addColumnIfMissing('positions', 'target_pct', 'REAL');
  addColumnIfMissing('positions', 'rr_after_costs', 'REAL');
  addColumnIfMissing('positions', 'size_basis', 'TEXT');
  addColumnIfMissing('positions', 'sub_charter', 'INTEGER DEFAULT 0');

  // Persist charter gate/flag data on scan results for review
  addColumnIfMissing('scan_results', 'top10_pct', 'REAL');
  addColumnIfMissing('scan_results', 'insiders_pct', 'REAL');
  addColumnIfMissing('scan_results', 'bundler_pct', 'REAL');
  addColumnIfMissing('scan_results', 'snipers_pct', 'REAL');
  addColumnIfMissing('scan_results', 'risk_flags', 'TEXT');
  addColumnIfMissing('scan_results', 'image_url', 'TEXT');

  logger.info('Database migrations complete');
}

/**
 * Add a column to an existing table only if it isn't already present.
 */
function addColumnIfMissing(table, column, definition) {
  const cols = db.prepare(`PRAGMA table_info(${table})`).all();
  if (cols.some((c) => c.name === column)) return;
  db.exec(`ALTER TABLE ${table} ADD COLUMN ${column} ${definition}`);
  logger.info(`Migration: added ${table}.${column}`);
}

module.exports = { runMigrations };
