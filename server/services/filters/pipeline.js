const { structuralFilter } = require('./structuralFilter');
const { runHardGate } = require('./hardGate');

/**
 * Discovery filter (charter §2) — cheap, runs on enrichBasic data BEFORE the
 * expensive deep enrichment. Drops tokens outside the charter's liquidity /
 * mcap / age / volume / txn band (and boosted/ads) before any RugCheck/Helius
 * calls are spent on them.
 */
function runDiscoveryFilter(token, mode = 'scan') {
  return structuralFilter(token, mode);
}

/**
 * Charter pipeline — the ENTIRE pass/reject decision.
 *
 * After discovery + deep enrichment, a token must clear the HARD GATE
 * (authorities / LP / top-10 / insiders / bundlers / snipers). That's it —
 * clearing the charter IS the signal. The legacy scoring engine (flow / chart /
 * holder / narrative / risk-flag / entry-validation and the composite
 * signal_score tiers) was removed: gates decide who survives, nothing ranks.
 *
 * Returns the token with passed=true, or with gate* failure fields so the
 * caller can log the rejection to the gate_rejections journal.
 */
async function runPipeline(token, { mode = 'scan' } = {}) {
  const gate = runHardGate(token);
  token.gateWarnings = gate.warnings || [];

  if (!gate.passed) {
    return {
      ...token,
      passed: false,
      scanMode: mode,
      failedStage: 'hard_gate',
      failedReason: gate.reason,
      gateFailed: gate.gate,
      gateActual: gate.actual,
      gateThreshold: gate.threshold,
    };
  }

  return { ...token, passed: true, scanMode: mode };
}

module.exports = { runPipeline, runDiscoveryFilter };
