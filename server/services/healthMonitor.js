const { dexscreener, jupiter, rugcheck, helius, birdeye } = require('./api');
const logger = require('../utils/logger');

/**
 * API health prober. Makes cheap real calls on an interval so the dashboard
 * status lights stay fresh even when the scanner is idle. Health itself is
 * recorded in apiClient from the actual request outcomes — this just keeps the
 * registry warm.
 *
 * Quota-aware: keyless services + Helius are probed every cycle (all cheap).
 * Birdeye is probed far less often (free-tier daily cap). Trench is left to
 * passive tracking from real scanner usage (no stable health mint to ping).
 */
const SOL_MINT = 'So11111111111111111111111111111111111111112';
const CHECK_INTERVAL_MS = 120000; // 2 min
const BIRDEYE_EVERY_N = 10;       // ~every 20 min

let _interval = null;
let _cycle = 0;

async function runHealthChecks() {
  _cycle++;
  const jobs = [
    dexscreener.getLatestTokenProfiles(),
    jupiter.getTopTrending('1h'),
    rugcheck.getNewTokens(),
  ];
  if (helius.isConfigured()) jobs.push(helius.getTokenSupply(SOL_MINT));
  if (birdeye.isConfigured() && _cycle % BIRDEYE_EVERY_N === 1) {
    jobs.push(birdeye.getTokenPrice(SOL_MINT));
  }
  await Promise.allSettled(jobs);
}

function startHealthMonitor(intervalMs = CHECK_INTERVAL_MS) {
  if (_interval) return;
  runHealthChecks().catch((e) => logger.error(`Health check error: ${e.message}`));
  _interval = setInterval(
    () => runHealthChecks().catch((e) => logger.error(`Health check error: ${e.message}`)),
    intervalMs
  );
  logger.info(`API health monitor started (every ${Math.round(intervalMs / 1000)}s)`);
}

function stopHealthMonitor() {
  if (_interval) {
    clearInterval(_interval);
    _interval = null;
  }
}

module.exports = { startHealthMonitor, stopHealthMonitor, runHealthChecks };
