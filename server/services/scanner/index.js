const { jupiter, rugcheck, enrichBasic, enrichDeep, birdeye } = require('../api');
const { runPipeline, runDiscoveryFilter } = require('../filters/pipeline');
const { RescanQueue } = require('./rescanQueue');
const scanResultsRepo = require('../../database/repositories/scanResultsRepo');
const rejectionsRepo = require('../../database/repositories/rejectionsRepo');
const charter = require('../../config/charter');
const logger = require('../../utils/logger');

const SCAN_INTERVAL_MS = 45000;   // one unified discovery+scoring cycle
const RESCAN_INTERVAL_MS = 30000; // re-evaluate near-miss tokens
const BIRDEYE_EVERY_N_CYCLES = 4; // throttle the screener (~every 3 min) for quota

/**
 * Unified micro-cap scanner.
 *
 * There is a single scan loop (the old trenches/alpha split was removed once the
 * charter governed both). Discovery pulls from complementary sources so the gate
 * sees as much of the qualifying universe as possible:
 *   - Jupiter trending + top-traded (activity-ranked)
 *   - RugCheck trending (independent ranking; best-effort, flaky)
 *   - Birdeye v3 token-list screener (filters to the charter mcap/liq/vol band —
 *     the only source that surfaces qualifying micro-caps BEFORE they trend).
 *     Throttled to conserve the Birdeye daily quota.
 */
class Scanner {
  constructor(socketManager) {
    this.socketManager = socketManager;
    this.isRunning = false;
    this.mode = null;
    this.tokensScanned = 0;
    this.lastScanAt = null;
    this._scanInterval = null;
    this._rescanInterval = null;
    this._scanRunning = false;
    this._rescanRunning = false;
    this._cycle = 0;
    this.rescanQueue = new RescanQueue();
  }

  async start() {
    if (this.isRunning) {
      logger.warn('Scanner already running');
      return;
    }
    this.isRunning = true;
    this.mode = 'scan';
    logger.info('Scanner starting (unified micro-cap scan)');
    this.socketManager.emitScannerStatus({ isRunning: true, mode: 'scan' });

    this._runScan().catch((e) => logger.error(`Initial scan error: ${e.message}`));
    this._scanInterval = setInterval(() => this._runScan(), SCAN_INTERVAL_MS);
    this._rescanInterval = setInterval(() => this._runRescanCycle(), RESCAN_INTERVAL_MS);
  }

  stop() {
    this.isRunning = false;
    this.mode = null;
    if (this._scanInterval) { clearInterval(this._scanInterval); this._scanInterval = null; }
    if (this._rescanInterval) { clearInterval(this._rescanInterval); this._rescanInterval = null; }
    logger.info('Scanner stopped');
    this.socketManager.emitScannerStatus({ isRunning: false, mode: null });
  }

  async _runScan() {
    if (this._scanRunning) {
      logger.debug('Scan: skipping cycle, previous still processing');
      return;
    }
    this._scanRunning = true;
    try {
      this._cycle++;
      const df = charter.discoveryFilters();
      const useBirdeye = birdeye.isConfigured() && (this._cycle % BIRDEYE_EVERY_N_CYCLES === 1);

      const [trending, topTraded, rugTrending, beList] = await Promise.allSettled([
        jupiter.getTopTrending('1h'),
        jupiter.getTopTraded('24h'),
        rugcheck.getTrendingTokens(),
        useBirdeye
          ? birdeye.getTokenListFiltered({
              minLiquidity: df.min_liquidity_usd,
              minMarketCap: df.min_market_cap_usd,
              maxMarketCap: df.max_market_cap_usd,
              minVolume: df.min_volume_24h_usd,
              limit: 50,
            })
          : Promise.resolve([]),
      ]);

      const mints = new Set();
      const counts = { jupTrending: 0, jupTraded: 0, rug: 0, birdeye: 0 };

      for (const [res, key] of [[trending, 'jupTrending'], [topTraded, 'jupTraded']]) {
        if (res.status === 'fulfilled' && Array.isArray(res.value)) {
          for (const m of res.value) {
            if (typeof m === 'string') { if (!mints.has(m)) counts[key]++; mints.add(m); }
          }
        }
      }
      if (rugTrending.status === 'fulfilled') {
        for (const m of extractMints(rugTrending.value)) { if (!mints.has(m)) counts.rug++; mints.add(m); }
      }
      if (beList.status === 'fulfilled' && Array.isArray(beList.value)) {
        for (const t of beList.value) {
          const m = t?.address;
          if (m && typeof m === 'string') { if (!mints.has(m)) counts.birdeye++; mints.add(m); }
        }
      }

      if (mints.size === 0) return;
      logger.info(
        `Scan #${this._cycle}: ${mints.size} tokens ` +
        `(jupTrend:${counts.jupTrending}, jupTraded:${counts.jupTraded}, rug:${counts.rug}, ` +
        `birdeye:${counts.birdeye}${useBirdeye ? '' : ' [throttled]'})`
      );

      const list = [...mints];
      const c = { enriched: 0, noPrice: 0, errored: 0, passed: 0, requeued: 0, skipped: 0 };
      for (let i = 0; i < list.length; i += 5) {
        const batch = list.slice(i, i + 5);
        const results = await Promise.allSettled(batch.map((m) => this._processToken(m)));
        for (const r of results) {
          if (r.status === 'fulfilled' && r.value) {
            const v = r.value;
            if (v === 'no_price') c.noPrice++;
            else if (v === 'requeued') c.requeued++;
            else if (v === 'rejected_cached') c.skipped++;
            else { c.enriched++; if (v === 'passed') c.passed++; }
          } else if (r.status === 'rejected') c.errored++;
        }
      }
      logger.info(
        `Scan done: ${list.length} → ${c.enriched} enriched ` +
        `(${c.noPrice} no price, ${c.errored} err, ${c.requeued} requeued, ${c.skipped} skip-cached) → ${c.passed} passed`
      );
      this.lastScanAt = Date.now();
    } catch (err) {
      logger.error(`Scan error: ${err.message}`);
    } finally {
      this._scanRunning = false;
    }
  }

  /**
   * Re-evaluate near-miss tokens queued for rescan.
   */
  async _runRescanCycle() {
    if (this._rescanRunning) return;
    this._rescanRunning = true;
    try {
      const due = this.rescanQueue.getDueForRescan();
      if (due.length === 0) return;
      logger.info(`Rescan: ${due.length} tokens due for re-evaluation`);

      let passed = 0;
      for (const { mintAddress, scanCount } of due) {
        try {
          const result = await this._processToken(mintAddress);
          if (result === 'passed') {
            this.rescanQueue.remove(mintAddress);
            passed++;
            logger.info(`Rescan: ${mintAddress.slice(0, 8)} PASSED on attempt #${scanCount + 1}`);
          } else if (result !== 'requeued') {
            this.rescanQueue.remove(mintAddress);
          }
        } catch (err) {
          logger.error(`Rescan ${mintAddress.slice(0, 8)} failed: ${err.message}`);
        }
      }
      if (passed > 0) logger.info(`Rescan complete: ${passed}/${due.length} tokens now pass filters`);
    } catch (err) {
      logger.error(`Rescan cycle error: ${err.message}`);
    } finally {
      this._rescanRunning = false;
    }
  }

  async _processToken(mintAddress) {
    const mode = 'scan';
    try {
      this.tokensScanned++;

      // De-dupe: skip CAs a hard gate rejected recently (don't re-surface them)
      if (rejectionsRepo.wasRecentlyRejected(mintAddress)) {
        return 'rejected_cached';
      }

      // Phase A: cheap DexScreener-only enrichment
      const basic = await enrichBasic(mintAddress);
      if (!basic || !basic.priceUsd) {
        return 'no_price';
      }

      // Discovery filter (charter §2) — drop before any expensive enrichment
      const discovery = runDiscoveryFilter(basic, mode);
      if (!discovery.passed) {
        const dropped = {
          ...basic,
          passed: false,
          scanMode: mode,
          failedStage: discovery.failedStage,
          failedReason: discovery.failedReason,
        };
        scanResultsRepo.upsert(dropped);
        // Only requeue tokens that can plausibly pass later (near-misses), not
        // ones failing un-satisfiable criteria — handled inside maybeEnqueue.
        if (this.rescanQueue.maybeEnqueue(mintAddress, dropped, mode)) return 'requeued';
        return 'saved';
      }

      // Phase B: deep enrichment (RugCheck full report, Helius, Birdeye, bundlers)
      const token = await enrichDeep(basic);

      // Charter hard gate — the entire pass/reject decision (no scoring layer)
      const result = await runPipeline(token, { mode });
      scanResultsRepo.upsert(result);

      // Log hard-gate rejections to the journal (and enable de-dupe)
      if (!result.passed && result.failedStage === 'hard_gate') {
        try {
          rejectionsRepo.record({
            mintAddress,
            symbol: result.symbol,
            name: result.name,
            gateFailed: result.gateFailed,
            actual: result.gateActual,
            threshold: result.gateThreshold,
            scanMode: mode,
            warnings: result.gateWarnings,
          });
        } catch (e) {
          logger.error(`Failed to record gate rejection: ${e.message}`);
        }
        logger.info(
          `GATE REJECT ${result.symbol || mintAddress.slice(0, 8)} | ${result.gateFailed}: ${result.failedReason}`
        );
      }

      if (result.passed) {
        this.socketManager.emitSignal(result);
        logger.info(
          `SIGNAL ${result.symbol || mintAddress.slice(0, 8)} | ` +
          `MCap: $${((result.marketCap || 0) / 1000).toFixed(0)}K | ` +
          `Liq: $${((result.liquidity || 0) / 1000).toFixed(0)}K | ` +
          `Top10: ${result.top10Pct != null ? result.top10Pct + '%' : '—'} | ` +
          `Bundler: ${result.bundlerPct != null ? result.bundlerPct + '%' + (result.bundlerEstimated ? '~' : '') : '—'}`
        );
        return 'passed';
      }

      if (this.rescanQueue.maybeEnqueue(mintAddress, result, mode)) {
        return 'requeued';
      }
      return 'saved';
    } catch (err) {
      logger.error(`Process token ${mintAddress.slice(0, 8)} failed: ${err.message}`);
      return 'error';
    }
  }
}

/**
 * Defensive mint extraction for sources with uncertain/variable shapes
 * (RugCheck trending returns array-of-strings, array-of-objects, or {data:[]}).
 */
function extractMints(val) {
  if (!val) return [];
  if (Array.isArray(val)) {
    return val
      .map((x) => (typeof x === 'string' ? x : x?.mint || x?.address || x?.tokenAddress))
      .filter((m) => typeof m === 'string');
  }
  if (typeof val === 'object' && Array.isArray(val.data)) return extractMints(val.data);
  return [];
}

module.exports = { Scanner };
