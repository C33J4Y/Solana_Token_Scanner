const dexscreener = require('./dexscreener');
const jupiter = require('./jupiter');
const birdeye = require('./birdeye');
const helius = require('./helius');
const rugcheck = require('./rugcheck');
const trench = require('./trench');
const { detectBundlers } = require('../bundlerDetection');
const logger = require('../../utils/logger');

/**
 * Two-phase token enrichment.
 *
 *  enrichBasic(mint) — DexScreener only (price, liquidity, mcap, volume, txns,
 *    age, boosts). Cheap. Run the charter DISCOVERY FILTER against this first so
 *    the expensive calls below only fire for survivors.
 *
 *  enrichDeep(token) — RugCheck full report + lockers + Helius largest accounts
 *    + Birdeye overview + bundler detection. Feeds the HARD GATE and the
 *    trust/risk scoring flags. Only call for tokens that clear discovery.
 *
 *  enrichToken(mint) — convenience: basic + deep in one shot (back-compat).
 */

async function enrichBasic(mintAddress) {
  const dexResult = await dexscreener.getTokenPairs(mintAddress).catch(() => null);
  const dexData = dexResult;

  let primaryPair = null;
  if (Array.isArray(dexData)) {
    primaryPair = dexData.sort((a, b) => (b.liquidity?.usd || 0) - (a.liquidity?.usd || 0))[0];
  } else if (dexData && !Array.isArray(dexData)) {
    primaryPair = dexData;
  }

  const boostsActive = primaryPair?.boosts?.active || 0;

  return {
    mintAddress,
    // DexScreener data
    pairAddress: primaryPair?.pairAddress || null,
    chainId: primaryPair?.chainId || null,
    dexId: primaryPair?.dexId || null,
    name: primaryPair?.baseToken?.name || null,
    symbol: primaryPair?.baseToken?.symbol || null,
    priceUsd: parseFloat(primaryPair?.priceUsd) || 0,
    priceNative: parseFloat(primaryPair?.priceNative) || 0,
    marketCap: primaryPair?.marketCap || primaryPair?.fdv || 0,
    fdv: primaryPair?.fdv || 0,
    liquidity: primaryPair?.liquidity?.usd || 0,
    volume24h: primaryPair?.volume?.h24 || 0,
    volume6h: primaryPair?.volume?.h6 || 0,
    volume1h: primaryPair?.volume?.h1 || 0,
    volume5m: primaryPair?.volume?.m5 || 0,
    priceChange5m: primaryPair?.priceChange?.m5 || 0,
    priceChange1h: primaryPair?.priceChange?.h1 || 0,
    priceChange24h: primaryPair?.priceChange?.h24 || 0,
    txnsBuys5m: primaryPair?.txns?.m5?.buys || 0,
    txnsSells5m: primaryPair?.txns?.m5?.sells || 0,
    txnsBuys1h: primaryPair?.txns?.h1?.buys || 0,
    txnsSells1h: primaryPair?.txns?.h1?.sells || 0,
    txnsBuys6h: primaryPair?.txns?.h6?.buys || 0,
    txnsSells6h: primaryPair?.txns?.h6?.sells || 0,
    txnsBuys24h: primaryPair?.txns?.h24?.buys || 0,
    txnsSells24h: primaryPair?.txns?.h24?.sells || 0,
    pairCreatedAt: primaryPair?.pairCreatedAt || null,
    // Promotion signals (charter excludes boosted/ads)
    boosts: boostsActive,
    hasActiveBoost: boostsActive > 0,
    info: primaryPair?.info || {},
    imageUrl: primaryPair?.info?.imageUrl || null,
    labels: primaryPair?.labels || [],
    // Defaults for deep fields (populated by enrichDeep)
    rugScore: null,
    rugRiskLevel: 'unknown',
    isMintable: null,
    isFreezable: null,
    lpLocked: false,
    lpBurned: false,
    lpLockPct: 0,
    top10Pct: null,
    insidersPct: null,
    snipersPct: null,
    bundlerPct: null,
    bundlerEstimated: false,
    phishingPct: 0,
    holderCount: null,
    uniqueWallet24h: null,
    largestAccounts: [],
    insiderData: null,
    devWalletSold: false,
    devSellPct: 0,
    creatorRugCount: 0,
    _enrichedDeep: false,
    _rawDex: primaryPair,
    _rawRug: null,
    _rawBirdeye: null,
    _rawLocker: null,
  };
}

async function enrichDeep(token) {
  const mintAddress = token.mintAddress;

  // NOTE: RugCheck's /lockers endpoint now requires auth (returns 401), so LP
  // lock/burn is sourced from the full report's markets[].lp instead. The
  // locker parser is retained for any future keyed access.
  const [rugResult, largestAccountsResult, birdeyeResult] = await Promise.allSettled([
    rugcheck.getTokenFullReport(mintAddress),
    helius.isConfigured() ? helius.getTokenLargestAccounts(mintAddress) : Promise.resolve([]),
    birdeye.isConfigured() ? birdeye.getTokenOverview(mintAddress) : Promise.resolve(null),
  ]);

  const rugData = rugResult.status === 'fulfilled' ? rugResult.value : null;
  const lockerData = null; // /lockers disabled (401 without auth)
  const largestAccounts = largestAccountsResult.status === 'fulfilled' ? largestAccountsResult.value : [];
  const birdeyeData = birdeyeResult.status === 'fulfilled' ? birdeyeResult.value : null;

  // LP lock/burn — full-report market data (locker endpoint currently unusable)
  const lpStatus = parseLpLockStatus(lockerData);
  const reportLpPct = parseReportLpPct(rugData);
  const lpLockPct = Math.max(lpStatus.lockPct, reportLpPct);

  // Holder distribution from the full report (true % of supply)
  const dist = parseHolderDistribution(rugData);

  // Legacy Helius largest-accounts (kept for holder scoring fallback)
  const parsedAccounts = parseLargestAccounts(largestAccounts, token.pairAddress);

  // Sniper / insider extraction
  const insiderData = parseInsiderData(rugData);
  const phishingPct = parsePhishingPct(rugData);

  // Bundler detection (RugCheck insider networks → Helius heuristic fallback)
  let bundler = { bundlerPct: null, estimated: false };
  try {
    bundler = await detectBundlers(token, rugData);
  } catch (err) {
    logger.error(`Bundler detection failed for ${mintAddress.slice(0, 8)}: ${err.message}`);
  }

  const beData = birdeyeData?.data || birdeyeData || null;

  Object.assign(token, {
    rugScore: rugData?.score ?? rugData?.score_normalised ?? null,
    rugRiskLevel: computeRugRiskLevel(rugData),
    // Authorities — from full report; null when unknown (gate fails closed on null)
    isMintable: parseMintable(rugData),
    isFreezable: parseFreezable(rugData),
    metadataMutable: rugData?.tokenMeta?.mutable ?? null,
    // LP
    lpLocked: lpStatus.locked || reportLpPct > 50,
    lpBurned: lpStatus.burned,
    lpLockPct,
    // Holder distribution (fail-open gates read these; null = unknown)
    top10Pct: dist.top10Pct,
    insidersPct: dist.insidersPct ?? insiderData?.insiderPct ?? null,
    snipersPct: insiderData?.sniperHoldingPct ?? null,
    bundlerPct: bundler.bundlerPct,
    bundlerEstimated: bundler.estimated,
    bundlerSource: bundler.source,
    bundledAtLaunchPct: bundler.bundledAtLaunchPct ?? null,
    phishingPct,
    holderCount: dist.holderCount ?? beData?.holder ?? null,
    uniqueWallet24h: beData?.uniqueWallet24h ?? null,
    largestAccounts: parsedAccounts,
    insiderData,
    // creator wallet (for creatorTrust enrichment downstream)
    creator: rugData?.creator || null,
    _enrichedDeep: true,
    _rawRug: rugData,
    _rawBirdeye: birdeyeData,
    _rawLocker: lockerData,
  });

  return token;
}

async function enrichToken(mintAddress) {
  const basic = await enrichBasic(mintAddress);
  if (!basic || !basic.priceUsd) return basic;
  return enrichDeep(basic);
}

/* ------------------------------------------------------------------ */
/* Parsers                                                             */
/* ------------------------------------------------------------------ */

function computeRugRiskLevel(rugData) {
  if (!rugData) return 'unknown';
  const score = rugData.score ?? rugData.score_normalised ?? 0;
  if (!rugData.risks || rugData.risks.length === 0) return 'good';
  if (score > 500) return 'danger';
  if (score > 200) return 'warning';
  return 'good';
}

function parseMintable(rugData) {
  if (!rugData) return null;
  // Full report exposes the raw authority; presence => still mintable.
  if (rugData.token && 'mintAuthority' in rugData.token) {
    return rugData.token.mintAuthority != null;
  }
  if ('mintAuthority' in rugData) return rugData.mintAuthority != null;
  // Fall back to metadata mutability if authority not present in payload
  if (rugData.tokenMeta && 'mutable' in rugData.tokenMeta) return rugData.tokenMeta.mutable;
  return null;
}

function parseFreezable(rugData) {
  if (!rugData) return null;
  if (rugData.token && 'freezeAuthority' in rugData.token) {
    return rugData.token.freezeAuthority != null;
  }
  if ('freezeAuthority' in rugData) return rugData.freezeAuthority != null;
  return null;
}

/**
 * Parse LP lock/burn status from RugCheck locker data.
 */
function parseLpLockStatus(lockerData) {
  if (!lockerData || !Array.isArray(lockerData) || lockerData.length === 0) {
    return { locked: false, burned: false, lockPct: 0 };
  }

  let totalLockedPct = 0;
  let burned = false;

  for (const locker of lockerData) {
    if (locker.type === 'burn' || locker.burned) {
      burned = true;
      totalLockedPct += locker.pct || 0;
    } else if (locker.type === 'lock' || locker.locked) {
      totalLockedPct += locker.pct || 0;
    }
  }

  return {
    locked: totalLockedPct > 50,
    burned,
    lockPct: Math.min(totalLockedPct, 100),
  };
}

/**
 * Highest LP-locked percentage across the report's markets.
 */
function parseReportLpPct(rugData) {
  if (!rugData || !Array.isArray(rugData.markets)) return 0;
  let maxPct = 0;
  for (const m of rugData.markets) {
    const lp = m?.lp || {};
    const pct = lp.lpLockedPct ?? lp.lpLocked ?? 0;
    if (typeof pct === 'number') maxPct = Math.max(maxPct, pct);
  }
  return maxPct;
}

/**
 * Parse true holder distribution (% of supply) from the full RugCheck report.
 * Returns { top10Pct, insidersPct, holderCount } — any field null if unknown.
 */
function parseHolderDistribution(rugData) {
  const out = { top10Pct: null, insidersPct: null, holderCount: null };
  if (!rugData) return out;

  out.holderCount = rugData.totalHolders ?? rugData.totalHolder ?? null;

  const holders = Array.isArray(rugData.topHolders) ? rugData.topHolders : null;
  if (holders && holders.length > 0) {
    // Exclude AMM/LP/pool accounts so concentration reflects real holders.
    const realHolders = holders.filter((h) => !isPoolHolder(h));
    const top10 = realHolders.slice(0, 10);
    const top10Pct = top10.reduce((sum, h) => sum + (holderPct(h) || 0), 0);
    if (top10.length > 0) out.top10Pct = round2(top10Pct);

    const insiderPct = realHolders
      .filter((h) => h.insider === true)
      .reduce((sum, h) => sum + (holderPct(h) || 0), 0);
    if (insiderPct > 0) out.insidersPct = round2(insiderPct);
  }

  // insiderNetworks can carry a larger insider footprint than flagged holders
  const netPct = parseInsiderNetworksPct(rugData);
  if (netPct != null) {
    out.insidersPct = out.insidersPct != null ? Math.max(out.insidersPct, netPct) : netPct;
  }

  return out;
}

function isPoolHolder(h) {
  if (!h) return false;
  const label = `${h.owner || ''} ${h.type || ''} ${h.tag || ''}`.toLowerCase();
  if (/amm|pool|lp|raydium|meteora|orca|market/.test(label)) return true;
  return h.isPool === true || h.isLP === true;
}

function holderPct(h) {
  if (h == null) return 0;
  if (typeof h.pct === 'number') return h.pct;
  if (typeof h.percentage === 'number') return h.percentage;
  return 0;
}

/**
 * Total supply % held by RugCheck-detected insider networks.
 */
function parseInsiderNetworksPct(rugData) {
  const nets = rugData?.insiderNetworks;
  if (!Array.isArray(nets) || nets.length === 0) return null;
  const supply = rugData?.token?.supply || rugData?.totalSupply || null;
  let totalAmount = 0;
  let hasPct = false;
  let pctSum = 0;
  for (const n of nets) {
    if (typeof n.pct === 'number') { pctSum += n.pct; hasPct = true; }
    else if (typeof n.tokenAmount === 'number') totalAmount += n.tokenAmount;
  }
  if (hasPct) return round2(pctSum);
  if (supply && totalAmount > 0) return round2((totalAmount / supply) * 100);
  return null;
}

/**
 * Parse largest token accounts and flag LP/pool addresses (Helius fallback).
 */
function parseLargestAccounts(accounts, pairAddress) {
  if (!Array.isArray(accounts) || accounts.length === 0) return [];
  return accounts.map((account) => ({
    address: account.address,
    uiAmount: parseFloat(account.uiAmount || account.amount) || 0,
    isLP: pairAddress && account.address === pairAddress,
    isPool: false,
  }));
}

/**
 * Extract insider/sniper holding % from RugCheck report risks.
 */
function parseInsiderData(rugData) {
  if (!rugData || !rugData.risks) return null;

  let sniperHoldingPct = 0;
  let insiderPct = 0;

  for (const risk of rugData.risks) {
    const desc = (risk.description || risk.name || '').toLowerCase();
    const pctMatch = (risk.description || risk.value || '').toString().match(/([\d.]+)\s*%/);
    const pct = pctMatch ? parseFloat(pctMatch[1]) : (risk.score ? risk.score / 10 : 0);
    if (desc.includes('sniper')) sniperHoldingPct = Math.max(sniperHoldingPct, pct);
    if (desc.includes('insider')) insiderPct = Math.max(insiderPct, pct);
  }

  return {
    sniperHoldingPct: sniperHoldingPct || null,
    insiderPct: insiderPct || null,
  };
}

/**
 * RugCheck phishing-wallet heuristic percentage (soft flag).
 */
function parsePhishingPct(rugData) {
  if (!rugData || !rugData.risks) return 0;
  let pct = 0;
  for (const risk of rugData.risks) {
    const desc = (risk.description || risk.name || '').toLowerCase();
    if (desc.includes('phishing') || desc.includes('scam')) {
      const m = (risk.description || risk.value || '').toString().match(/([\d.]+)\s*%/);
      if (m) pct = Math.max(pct, parseFloat(m[1]));
    }
  }
  return pct;
}

function round2(n) {
  return Math.round(n * 100) / 100;
}

const { getApiClientHealth } = require('../../utils/apiClient');

const STALE_MS = 5 * 60 * 1000; // no successful/failed call in 5 min → stale

/**
 * Live API health derived from real request outcomes (recorded in apiClient)
 * plus key presence. Status per service:
 *   no_key  — keyed service with no API key configured
 *   ok      — last real call succeeded (recently)
 *   down    — last real call failed (recently)
 *   stale   — last call was >5 min ago (can't vouch for current state)
 *   unknown — never called yet this session
 */
function getApiHealth() {
  const reg = getApiClientHealth();
  const configured = {
    birdeye: birdeye.isConfigured(),
    helius: helius.isConfigured(),
    trench: trench.isConfigured(),
  };

  const build = (name, keyRequired) => {
    if (keyRequired && !configured[name]) return { status: 'no_key', keyRequired };
    const h = reg[name];
    if (!h) return { status: 'unknown', keyRequired };
    const age = Date.now() - h.at;
    const status = age > STALE_MS ? 'stale' : h.status;
    return {
      status,
      keyRequired,
      latencyMs: h.latencyMs ?? null,
      lastCheck: h.at,
      ...(h.code ? { code: h.code } : {}),
    };
  };

  return {
    dexscreener: build('dexscreener', false),
    jupiter: build('jupiter', false),
    birdeye: build('birdeye', true),
    helius: build('helius', true),
    rugcheck: build('rugcheck', false),
    trench: build('trench', true),
  };
}

module.exports = {
  dexscreener,
  jupiter,
  birdeye,
  helius,
  rugcheck,
  trench,
  enrichBasic,
  enrichDeep,
  enrichToken,
  getApiHealth,
};
