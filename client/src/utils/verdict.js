/**
 * Turn a scan-result row into a human "verdict" for the table Status column.
 * Passed tokens keep their signal badge; rejected tokens get a short, readable
 * chip categorized from failed_reason (instead of the cryptic "S3"), with the
 * full reason available on hover.
 */
export function tokenVerdict(token) {
  if (token.passed) {
    // Charter-only model: passing the gate IS the signal — no tiers.
    return { kind: 'signal' };
  }

  const reason = (token.failed_reason || '').toLowerCase();
  const full = token.failed_reason || 'Filtered';

  // Hard-gate rejections (rug vectors) — red
  if (token.failed_stage === 'hard_gate') {
    let label = 'Gate';
    if (/bundler/.test(reason)) label = 'Bundlers';
    else if (/top-?10/.test(reason)) label = 'Top-10';
    else if (/insider/.test(reason)) label = 'Insiders';
    else if (/sniper/.test(reason)) label = 'Snipers';
    else if (/mint/.test(reason)) label = 'Mint auth';
    else if (/freeze/.test(reason)) label = 'Freeze auth';
    else if (/\blp\b/.test(reason)) label = 'LP unlocked';
    return { kind: 'reject', label, tone: 'red', full };
  }

  // Discovery-filter drops — amber/neutral, ordered by importance
  let label = 'Filtered';
  let tone = 'muted';
  if (/boosted|promo/.test(reason)) { label = 'Boosted'; tone = 'amber'; }
  else if (/liquidity/.test(reason)) { label = 'Low liq'; tone = 'amber'; }
  else if (/24h vol|volume/.test(reason)) { label = 'Low vol'; tone = 'amber'; }
  else if (/txns/.test(reason)) { label = 'Low txns'; tone = 'amber'; }
  else if (/mcap .*< min/.test(reason)) { label = 'MCap low'; tone = 'amber'; }
  else if (/mcap .*> max/.test(reason)) { label = 'MCap high'; tone = 'amber'; }
  else if (/age .*< min|pair age unknown/.test(reason)) { label = 'Too new'; tone = 'muted'; }
  else if (/age .*> max/.test(reason)) { label = 'Too old'; tone = 'muted'; }

  return { kind: 'reject', label, tone, full };
}

export const VERDICT_TONE = {
  red: 'bg-red/10 text-red border-red/25',
  amber: 'bg-amber/10 text-amber border-amber/25',
  muted: 'bg-navy-lighter text-text-muted border-navy-border',
};
