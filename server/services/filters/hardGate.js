const charter = require('../../config/charter');

/**
 * HARD GATE (spec §3) — inserted between discovery and scoring.
 *
 * Philosophy: scoring ranks survivors; the gate decides who survives. A token
 * that fails ANY hard gate never reaches scoring or paper-trade, regardless of
 * how good its flow or chart looks.
 *
 * Missing-data policy (SPLIT):
 *   - Mint / freeze / LP  → FAIL-CLOSED. Unknown authority or LP status = reject.
 *     These are the classic rug vectors; absence of proof = treat as unsafe.
 *   - Top-10 / insiders / bundlers / snipers → FAIL-OPEN. If the % is simply
 *     unavailable, pass but attach a warning flag (surfaced to scoring).
 *
 * Returns:
 *   { passed: true,  warnings: [...] }
 *   { passed: false, gate, actual, threshold, reason, warnings: [...] }
 */
function runHardGate(token) {
  const cfg = charter.hardGate();
  const warnings = [];

  // --- Fail-closed gates (authorities + LP) ---

  if (cfg.require_mint_revoked) {
    if (token.isMintable === true) {
      return reject('mint_authority', 'active', 'revoked', 'mint authority not revoked', warnings);
    }
    if (token.isMintable == null) {
      return reject('mint_authority', 'unknown', 'revoked', 'mint authority unknown (fail-closed)', warnings);
    }
  }

  if (cfg.require_freeze_revoked) {
    if (token.isFreezable === true) {
      return reject('freeze_authority', 'active', 'revoked', 'freeze authority not revoked', warnings);
    }
    if (token.isFreezable == null) {
      return reject('freeze_authority', 'unknown', 'revoked', 'freeze authority unknown (fail-closed)', warnings);
    }
  }

  if (cfg.require_lp_locked_or_burned) {
    if (!token.lpLocked && !token.lpBurned) {
      const actual = token.lpLockPct != null ? `${token.lpLockPct}% locked` : 'unknown';
      return reject('lp_status', actual, 'locked_or_burned', 'LP not locked or burned', warnings);
    }
  }

  // --- Fail-open gates (concentration %) ---

  const conc = [
    { key: 'top10', pct: token.top10Pct, max: cfg.max_top10_holders_pct, label: 'top-10 holders' },
    { key: 'insiders', pct: token.insidersPct, max: cfg.max_insiders_pct, label: 'insiders' },
    { key: 'bundlers', pct: token.bundlerPct, max: cfg.max_bundlers_pct, label: 'bundlers', estimated: token.bundlerEstimated },
    { key: 'snipers', pct: token.snipersPct, max: cfg.max_snipers_pct, label: 'snipers' },
  ];

  for (const g of conc) {
    if (g.max == null) continue;
    if (g.pct == null) {
      warnings.push(`${g.key}_pct_unknown`);
      continue;
    }
    if (g.pct > g.max) {
      const est = g.estimated ? ' (estimated)' : '';
      return reject(
        g.key,
        `${g.pct}%${est}`,
        `${g.max}%`,
        `${g.label} ${g.pct}%${est} > max ${g.max}%`,
        warnings
      );
    }
  }

  return { passed: true, warnings };
}

function reject(gate, actual, threshold, reason, warnings) {
  return { passed: false, gate, actual, threshold, reason, warnings };
}

module.exports = { runHardGate };
