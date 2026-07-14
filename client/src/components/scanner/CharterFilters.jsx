import { useState } from 'react';
import { useCharter } from '../../hooks/useTokenData';
import { formatCompact } from '../../utils/formatters';

function fmtAge(hours) {
  if (hours == null) return '—';
  return hours >= 48 ? `${Math.round(hours / 24)}d` : `${hours}h`;
}
function fmtNum(n) {
  return n != null ? Number(n).toLocaleString() : '—';
}

/**
 * Read-only display of the active charter — the filters/gates that decide which
 * scanned tokens become a Signal. Sourced from /api/scanner/charter so it's
 * always in sync with meme_charter.json (the single source of truth).
 */
export default function CharterFilters() {
  const { data: charter } = useCharter();
  const [open, setOpen] = useState(true);
  if (!charter) return null;

  const d = charter.discovery_filters || {};
  const g = charter.hard_gate || {};

  const discovery = [
    ['Liquidity', `≥ ${formatCompact(d.min_liquidity_usd)}`],
    ['Market cap', `${formatCompact(d.min_market_cap_usd)} – ${formatCompact(d.max_market_cap_usd)}`],
    ['Pair age', `${fmtAge(d.min_pair_age_hours)} – ${fmtAge(d.max_pair_age_hours)}`],
    ['24h volume', `≥ ${formatCompact(d.min_volume_24h_usd)}`],
    ['24h transactions', `≥ ${fmtNum(d.min_txns_24h)}`],
    ['6h transactions', `≥ ${fmtNum(d.min_txns_6h)}`],
    ['Boosted / ads', d.exclude_boosted || d.exclude_ads ? 'excluded' : 'allowed'],
  ];
  const gate = [
    ['Mint authority', g.require_mint_revoked ? 'must be revoked' : '—'],
    ['Freeze authority', g.require_freeze_revoked ? 'must be revoked' : '—'],
    ['LP', g.require_lp_locked_or_burned ? 'locked / burned' : '—'],
    ['Top-10 holders', `≤ ${g.max_top10_holders_pct}%`],
    ['Insiders', `≤ ${g.max_insiders_pct}%`],
    ['Bundlers', `≤ ${g.max_bundlers_pct}%`],
    ['Snipers', `≤ ${g.max_snipers_pct}%`],
  ];

  return (
    <div className="bg-navy-light border border-navy-border rounded-lg">
      <button
        onClick={() => setOpen(!open)}
        className="w-full flex items-center justify-between p-3 hover:bg-navy-lighter/40 transition-colors rounded-lg"
      >
        <div className="flex items-center gap-2">
          <span className="text-xs font-heading font-semibold text-cyan uppercase tracking-wider">Active Filters</span>
          <span className="text-[10px] text-text-muted">{charter.charter_name} · governs which tokens become a Signal</span>
        </div>
        <span className="text-[10px] text-text-muted">{open ? 'Hide ▲' : 'Show ▼'}</span>
      </button>

      {open && (
        <>
          <div className="px-3 pb-2 grid grid-cols-1 md:grid-cols-2 gap-x-6 gap-y-4">
            <FilterGroup title="Discovery — who gets deep-scanned" rows={discovery} />
            <FilterGroup title="Hard Gate — pass / reject (rug vectors)" rows={gate} />
          </div>
          <p className="px-3 pb-3 text-[9px] text-text-muted leading-relaxed">
            Missing-data policy: authorities &amp; LP <span className="text-text-secondary">fail-closed</span> (reject if unknown);
            concentration %s <span className="text-text-secondary">fail-open</span> (pass + flag). Edit thresholds in{' '}
            <span className="font-mono text-text-secondary">meme_charter.json</span>.
          </p>
        </>
      )}
    </div>
  );
}

function FilterGroup({ title, rows }) {
  return (
    <div>
      <p className="text-[10px] text-text-muted uppercase tracking-wider mb-2 pt-1">{title}</p>
      <div className="space-y-1">
        {rows.map(([label, value]) => (
          <div key={label} className="flex justify-between items-baseline gap-3">
            <span className="text-[11px] text-text-muted">{label}</span>
            <span className="text-[11px] font-mono text-text-primary text-right">{value}</span>
          </div>
        ))}
      </div>
    </div>
  );
}
