const { createApiClient } = require('../../utils/apiClient');
const logger = require('../../utils/logger');

/**
 * Trench.bot client — PRIMARY bundler source (spec §3a option 2).
 *
 * Trench.bot's bundle_advanced endpoint is purpose-built for launch-bundle
 * detection and is reachable server-side (unlike GMGN, which is Cloudflare
 * fingerprint-blocked). It requires an API key:
 *
 *   GET https://trench.bot/api/bundle_advanced/{mint}
 *   -> 401 {"success":false,"error":"API key required"}   (without key)
 *
 * Set TRENCH_API_KEY in .env to activate. Until then getBundleInfo() returns
 * null and the hybrid detector falls back to the Helius heuristic.
 *
 * The auth header name is not publicly documented; default is X-API-Key and is
 * overridable via TRENCH_API_KEY_HEADER (e.g. "Authorization" with a
 * "Bearer <key>" value) without a code change.
 */

const apiKey = process.env.TRENCH_API_KEY || null;
const keyHeader = process.env.TRENCH_API_KEY_HEADER || 'X-API-Key';
const BASE = process.env.TRENCH_API_BASE || 'https://trench.bot';

const headers = { Accept: 'application/json' };
if (apiKey) headers[keyHeader] = apiKey;

const { cachedGet } = createApiClient({
  baseURL: BASE,
  headers,
  rateLimitConfig: { maxRequests: 30, windowMs: 60000 },
  cacheTTL: 300000, // bundle composition is near-static; cache 5 min
  name: 'trench',
});

function isConfigured() {
  return !!apiKey;
}

/**
 * Fetch bundle info for a mint.
 * Returns { bundlerPct, bundledAtLaunchPct, totalBundles, source } or null.
 * bundlerPct = supply % CURRENTLY held by bundle wallets (matches GMGN's figure).
 */
async function getBundleInfo(mint) {
  if (!apiKey) return null;
  try {
    const raw = await cachedGet(`/api/bundle_advanced/${mint}`, {}, 300000);
    return parseBundle(raw);
  } catch (err) {
    logger.debug(`Trench bundle info failed for ${mint.slice(0, 8)}: ${err.message}`);
    return null;
  }
}

function parseBundle(raw) {
  if (!raw || typeof raw !== 'object') return null;
  if (raw.success === false) return null;
  const d = raw.data && typeof raw.data === 'object' ? raw.data : raw;

  // Current holdings by bundle wallets — the number that matches GMGN "bundlers"
  const held = pickPct(d, [
    'total_holding_percentage', 'total_holding_percent', 'holding_percentage',
    'current_holding_percentage', 'bundler_holding_percentage',
  ]);
  // Fallback: % of supply bundled at launch (may over-state if bundlers sold)
  const bundled = pickPct(d, [
    'total_percentage_bundled', 'total_bundled_percentage', 'percentage_bundled',
    'bundled_percentage',
  ]);

  const bundlerPct = held != null ? held : bundled;
  if (bundlerPct == null) return null;

  return {
    bundlerPct,
    bundledAtLaunchPct: bundled,
    totalBundles: d.total_bundles ?? d.bundle_count ?? null,
    source: 'trench',
  };
}

function pickPct(obj, keys) {
  for (const k of keys) {
    if (obj[k] == null) continue;
    let v = parseFloat(obj[k]);
    if (!Number.isFinite(v)) continue;
    if (v > 0 && v <= 1) v = v * 100; // fraction → percent
    return Math.round(v * 100) / 100;
  }
  return null;
}

module.exports = { isConfigured, getBundleInfo, BASE };
