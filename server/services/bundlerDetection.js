const trench = require('./api/trench');
const logger = require('../utils/logger');

/**
 * Bundler detection — the dominant kill-signal in manual testing.
 *
 * Bundlers spread launch supply across many similarly-sized wallets so top-10
 * looks clean (e.g. CATWIF: top-10 healthy but bundlers ~12.8%). Top-10 alone
 * will NOT catch this, so this is the gate that makes the system robust.
 *
 * HYBRID sourcing (GMGN is Cloudflare fingerprint-blocked server-side, so it is
 * not used):
 *   1. Trench.bot (keyed) — purpose-built bundle API. Authoritative when a
 *      TRENCH_API_KEY is set and the call succeeds (estimated=false).
 *   2. Helius/on-chain heuristic — same-size wallet clustering from the current
 *      holder set. No extra RPC calls; coarse; flagged estimated=true. Catches
 *      obvious even-split bundles but will under-report sophisticated ones.
 *
 * NOTE: bundlers are intentionally NOT derived from RugCheck insiderNetworks —
 * that conflated bundlers with insiders (they must gate independently, per the
 * CATWIF/TMB/BIF cases). Insiders are sourced separately in api/index.js.
 *
 * Returns { bundlerPct, estimated, source, bundledAtLaunchPct? }.
 * null bundlerPct => unknown; the hard gate treats unknown as fail-open+flag.
 */
async function detectBundlers(token, _rugData) {
  // --- 1. Trench.bot (authoritative when keyed) ---
  if (trench.isConfigured()) {
    try {
      const t = await trench.getBundleInfo(token.mintAddress);
      if (t && t.bundlerPct != null) {
        return {
          bundlerPct: t.bundlerPct,
          bundledAtLaunchPct: t.bundledAtLaunchPct ?? null,
          estimated: false,
          source: 'trench',
        };
      }
    } catch (err) {
      logger.debug(`Trench lookup errored for ${token.mintAddress.slice(0, 8)}: ${err.message}`);
    }
  }

  // --- 2. Helius/on-chain heuristic (coarse, no extra calls) ---
  const pcts = collectHolderPcts(token, _rugData);
  if (pcts.length >= 4) {
    const est = estimateBundlerPct(pcts);
    if (est != null) return { bundlerPct: est, estimated: true, source: 'heuristic' };
  }

  return { bundlerPct: null, estimated: false, source: 'none' };
}

/**
 * Gather per-holder supply percentages, excluding pool/LP accounts.
 * Prefers RugCheck topHolders (true %); falls back to Helius largestAccounts.
 */
function collectHolderPcts(token, rugData) {
  const holders = Array.isArray(rugData?.topHolders) ? rugData.topHolders : null;
  if (holders && holders.length > 0) {
    return holders
      .filter((h) => !isPoolHolder(h))
      .map((h) => (typeof h.pct === 'number' ? h.pct : h.percentage || 0))
      .filter((p) => p > 0);
  }

  const accts = Array.isArray(token.largestAccounts) ? token.largestAccounts : [];
  const nonPool = accts.filter((a) => !a.isLP && !a.isPool);
  const total = nonPool.reduce((s, a) => s + (a.uiAmount || 0), 0);
  if (total <= 0) return [];
  return nonPool.map((a) => ((a.uiAmount || 0) / total) * 100).filter((p) => p > 0);
}

/**
 * Estimate bundled supply as the largest cluster of similarly-sized wallets.
 * Launch bundles split supply into near-equal small-but-not-dust holdings.
 * Coarse by design — Trench is the accurate path.
 */
function estimateBundlerPct(pcts) {
  const candidates = pcts.filter((p) => p >= 0.3 && p <= 4.0);
  if (candidates.length < 4) return null;

  let best = 0;
  for (const anchor of candidates) {
    const lo = anchor * 0.75;
    const hi = anchor * 1.25;
    const cluster = candidates.filter((p) => p >= lo && p <= hi);
    if (cluster.length >= 4) {
      const sum = cluster.reduce((s, p) => s + p, 0);
      if (sum > best) best = sum;
    }
  }
  return best > 0 ? round2(best) : null;
}

function isPoolHolder(h) {
  if (!h) return false;
  const label = `${h.owner || ''} ${h.type || ''} ${h.tag || ''}`.toLowerCase();
  if (/amm|pool|lp|raydium|meteora|orca|market/.test(label)) return true;
  return h.isPool === true || h.isLP === true;
}

function round2(n) {
  return Math.round(n * 100) / 100;
}

module.exports = { detectBundlers };
