/**
 * Client-side mirror of the server hard gate (server/services/filters/hardGate.js)
 * for DISPLAY ONLY. The server remains the source of truth for what actually
 * gets scored/paper-traded; this evaluates a token row against the charter so
 * the Safety panel can show each gate's pass/fail and an overall verdict.
 *
 * Split missing-data policy (must match the server):
 *   - mint / freeze / LP  → fail-closed (unknown = REJECT)
 *   - top10 / insiders / bundlers / snipers → fail-open (unknown = pass + warn)
 */
export function evaluateGates(token, charter) {
  const g = charter?.hard_gate;
  if (!token || !g) return null;

  const rows = [];
  let failedGate = null;

  const addClosed = (key, label, ok, unknown, actual, requirement) => {
    const status = ok ? 'pass' : 'fail';
    rows.push({ key, label, status, value: actual, threshold: requirement, unknown: false });
    if (!ok && !failedGate) failedGate = key;
  };

  // --- Fail-closed: authorities + LP ---
  if (g.require_mint_revoked) {
    const known = token.is_mintable === 0 || token.is_mintable === 1;
    addClosed('mint', 'Mint Authority', token.is_mintable === 0, !known,
      token.is_mintable === 0 ? 'Revoked' : token.is_mintable === 1 ? 'Active' : 'Unknown', 'Revoked');
  }
  if (g.require_freeze_revoked) {
    const known = token.is_freezable === 0 || token.is_freezable === 1;
    addClosed('freeze', 'Freeze Authority', token.is_freezable === 0, !known,
      token.is_freezable === 0 ? 'Revoked' : token.is_freezable === 1 ? 'Active' : 'Unknown', 'Revoked');
  }
  if (g.require_lp_locked_or_burned) {
    addClosed('lp', 'LP Locked/Burned', token.lp_locked === 1, false,
      token.lp_locked === 1 ? 'Locked' : 'Unlocked', 'Locked/Burned');
  }

  // --- Fail-open: concentration percentages ---
  const conc = [
    { key: 'top10', label: 'Top-10 Holders', pct: token.top10_pct, max: g.max_top10_holders_pct },
    { key: 'insiders', label: 'Insiders', pct: token.insiders_pct, max: g.max_insiders_pct },
    { key: 'bundlers', label: 'Bundlers', pct: token.bundler_pct, max: g.max_bundlers_pct },
    { key: 'snipers', label: 'Snipers', pct: token.snipers_pct, max: g.max_snipers_pct },
  ];
  for (const c of conc) {
    if (c.pct == null) {
      rows.push({ key: c.key, label: c.label, status: 'unknown', value: '—',
        threshold: `≤ ${c.max}%`, unknown: true });
      continue;
    }
    const ok = c.pct <= c.max;
    rows.push({ key: c.key, label: c.label, status: ok ? 'pass' : 'fail',
      value: `${c.pct}%`, threshold: `≤ ${c.max}%`, unknown: false });
    if (!ok && !failedGate) failedGate = c.key;
  }

  return {
    verdict: failedGate ? 'REJECT' : 'PASS',
    failedGate,
    rows,
  };
}
