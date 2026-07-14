const logger = require('../../utils/logger');

/**
 * Re-scan Queue for Near-Miss Tokens
 *
 * Tokens that narrowly fail structural filters get queued for re-evaluation.
 * A token at 5 minutes old with thin liquidity might be a great play at 30 minutes
 * once liquidity builds and holders grow.
 *
 * Queue rules:
 *  - Only tokens that failed structural filter (stage 3) or holder analysis
 *  - Must have failed by a narrow margin (not catastrophic failures)
 *  - Max 3 rescans per token
 *  - Rescan delay increases: 2min → 5min → 15min
 *  - Queue auto-cleans tokens older than 1 hour
 */

const RESCAN_DELAYS = [2 * 60 * 1000, 5 * 60 * 1000, 15 * 60 * 1000]; // 2m, 5m, 15m
const MAX_RESCANS = 3;
const MAX_QUEUE_AGE = 60 * 60 * 1000; // 1 hour
const MAX_QUEUE_SIZE = 200;

// Failure reasons that indicate a near-miss (worth re-scanning)
const RESCANNABLE_PATTERNS = [
  /mcap.*< min/,          // Market cap just below threshold
  /liquidity.*< min/,     // Liquidity not yet built up
  /age.*< min/,           // Too young — will mature
  /holder score.*< min/,  // Holder count growing
  /liq\/mcap/,            // Liquidity ratio improving
  /LP not locked/,        // LP might get locked soon
];

// Failure reasons that should NOT be rescanned (permanent issues)
const NON_RESCANNABLE_PATTERNS = [
  /mint authority/,        // Structural — won't change
  /freeze authority/,      // Structural — won't change
  /RugCheck: danger/,      // High risk
  /single wallet holds/,   // Whale problem unlikely to resolve quickly
  /snipers hold/,          // Insider issue
  /serial rugger/,         // Creator history
  /dev sold/,              // Already dumped
];

class RescanQueue {
  constructor() {
    this._queue = new Map(); // mintAddress → { scanCount, nextScanAt, mode, addedAt, lastReason }
  }

  /**
   * Evaluate whether a failed token should be queued for rescan.
   * @param {string} mintAddress
   * @param {Object} failResult - The pipeline result with failedStage/failedReason
   * @param {string} mode - 'alpha' or 'trenches'
   * @returns {boolean} Whether the token was queued
   */
  maybeEnqueue(mintAddress, failResult, mode) {
    // Only rescan structural or holder analysis failures
    if (failResult.failedStage !== 3 && failResult.failedStage !== 'holder_analysis') {
      return false;
    }

    const reason = failResult.failedReason || '';

    // Check if this is a non-rescannable failure
    if (NON_RESCANNABLE_PATTERNS.some((p) => p.test(reason))) {
      return false;
    }

    // Check if this matches a near-miss pattern
    const isNearMiss = RESCANNABLE_PATTERNS.some((p) => p.test(reason));
    if (!isNearMiss) {
      return false;
    }

    // Check if already in queue
    const existing = this._queue.get(mintAddress);
    if (existing) {
      if (existing.scanCount >= MAX_RESCANS) {
        this._queue.delete(mintAddress);
        return false;
      }
      // Update for next rescan
      existing.scanCount++;
      existing.nextScanAt = Date.now() + RESCAN_DELAYS[Math.min(existing.scanCount - 1, RESCAN_DELAYS.length - 1)];
      existing.lastReason = reason;
      return true;
    }

    // Queue size limit
    if (this._queue.size >= MAX_QUEUE_SIZE) {
      this._cleanup();
      if (this._queue.size >= MAX_QUEUE_SIZE) {
        return false; // Still full after cleanup
      }
    }

    // Add to queue
    this._queue.set(mintAddress, {
      scanCount: 1,
      nextScanAt: Date.now() + RESCAN_DELAYS[0],
      mode,
      addedAt: Date.now(),
      lastReason: reason,
    });

    logger.debug(`Rescan queued: ${mintAddress.slice(0, 8)} (reason: ${reason})`);
    return true;
  }

  /**
   * Get all tokens due for rescan right now.
   * @returns {Array<{ mintAddress: string, mode: string, scanCount: number }>}
   */
  getDueForRescan() {
    const now = Date.now();
    const due = [];

    for (const [mintAddress, entry] of this._queue) {
      if (entry.nextScanAt <= now) {
        due.push({
          mintAddress,
          mode: entry.mode,
          scanCount: entry.scanCount,
        });
      }
    }

    return due;
  }

  /**
   * Remove a token from the queue (e.g., after it passes on rescan).
   */
  remove(mintAddress) {
    this._queue.delete(mintAddress);
  }

  /**
   * Get queue stats for monitoring.
   */
  getStats() {
    const now = Date.now();
    let dueCount = 0;
    for (const entry of this._queue.values()) {
      if (entry.nextScanAt <= now) dueCount++;
    }
    return {
      queueSize: this._queue.size,
      dueForRescan: dueCount,
    };
  }

  /**
   * Remove stale entries older than MAX_QUEUE_AGE.
   */
  _cleanup() {
    const cutoff = Date.now() - MAX_QUEUE_AGE;
    for (const [key, entry] of this._queue) {
      if (entry.addedAt < cutoff || entry.scanCount >= MAX_RESCANS) {
        this._queue.delete(key);
      }
    }
  }
}

module.exports = { RescanQueue };
