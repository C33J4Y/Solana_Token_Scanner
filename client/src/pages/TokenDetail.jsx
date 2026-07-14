import { useState } from 'react';
import { useParams, Link } from 'react-router-dom';
import { clsx } from 'clsx';
import { useTokenData, useCharter } from '../hooks/useTokenData';
import { evaluateGates } from '../utils/gates';
import TokenLogo from '../components/shared/TokenLogo';
import GlowCard from '../components/shared/GlowCard';
import { formatPrice, formatCompact, formatPercent, formatAddress, formatTimeAgo } from '../utils/formatters';
import { RUG_RISK } from '../utils/constants';

export default function TokenDetail() {
  const { address } = useParams();
  const { data: token, isLoading } = useTokenData(address);
  const { data: charter } = useCharter();

  const [copyToast, setCopyToast] = useState(null);

  const gate = token && charter ? evaluateGates(token, charter) : null;

  const handleCopy = async (e) => {
    await navigator.clipboard.writeText(token.mint_address);
    setCopyToast({ x: e.clientX, y: e.clientY });
    setTimeout(() => setCopyToast(null), 1200);
  };

  if (isLoading) {
    return (
      <div className="flex items-center justify-center h-64">
        <p className="text-text-muted animate-pulse">Loading token data...</p>
      </div>
    );
  }

  if (!token) {
    return (
      <div className="text-center py-16">
        <p className="text-text-muted text-lg">Token not found</p>
        <Link to="/" className="text-cyan text-sm hover:underline mt-2 inline-block">Back to Dashboard</Link>
      </div>
    );
  }

  const buyPct = token.txns_buys_1h && token.txns_sells_1h
    ? Math.round((token.txns_buys_1h / (token.txns_buys_1h + token.txns_sells_1h)) * 100)
    : 0;

  return (
    <div className="space-y-4">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <div className="flex items-center gap-3">
            <TokenLogo token={token} size={40} />
            <h1 className="text-2xl font-heading font-bold text-text-primary">
              {token.symbol || 'Unknown'}
            </h1>
            <span className="text-sm text-text-muted">{token.name}</span>
            {token.passed && (
              <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider border bg-green/10 text-green border-green/30">
                Signal
              </span>
            )}
          </div>
          <div className="flex items-center gap-3 mt-1">
            <span className="text-xs font-mono text-text-muted">{formatAddress(token.mint_address)}</span>
            <button
              onClick={handleCopy}
              className="text-[10px] text-cyan hover:text-cyan/80"
            >
              Copy
            </button>
            {copyToast && (
              <span
                className="fixed z-50 pointer-events-none text-[11px] font-mono text-green bg-navy-light border border-green/30 rounded px-2 py-0.5 animate-fade-up"
                style={{ left: copyToast.x + 12, top: copyToast.y - 10 }}
              >
                Copied
              </span>
            )}
            <a
              href={`https://dexscreener.com/solana/${token.mint_address}`}
              target="_blank"
              rel="noopener noreferrer"
              className="text-[10px] text-text-muted hover:text-cyan"
            >
              DexScreener
            </a>
            <a
              href={`https://solscan.io/token/${token.mint_address}`}
              target="_blank"
              rel="noopener noreferrer"
              className="text-[10px] text-text-muted hover:text-cyan"
            >
              Solscan
            </a>
          </div>
        </div>

        <div className="text-right">
          <p className="text-2xl font-mono font-bold text-text-primary">{formatPrice(token.price_usd)}</p>
          <p className={clsx('text-sm font-mono', token.price_change_24h >= 0 ? 'text-green' : 'text-red')}>
            {formatPercent(token.price_change_24h)} (24h)
          </p>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 items-start">
          {/* Key Metrics */}
          <GlowCard>
            <h3 className="text-xs font-heading font-semibold text-text-secondary uppercase tracking-wider mb-3">Metrics</h3>
            <div className="space-y-2">
              {[
                { label: 'Market Cap', value: formatCompact(token.market_cap) },
                { label: 'FDV', value: formatCompact(token.fdv) },
                { label: 'Liquidity', value: formatCompact(token.liquidity_usd) },
                { label: 'Volume 24h', value: formatCompact(token.volume_24h) },
                { label: 'Volume 1h', value: formatCompact(token.volume_1h) },
                { label: 'Age', value: formatTimeAgo(token.pair_created_at) },
                { label: 'Holders', value: token.holder_count || '—' },
              ].map(({ label, value }) => (
                <div key={label} className="flex justify-between">
                  <span className="text-[11px] text-text-muted">{label}</span>
                  <span className="text-[11px] font-mono text-text-primary">{value}</span>
                </div>
              ))}
            </div>
          </GlowCard>

          {/* Safety — charter hard gate */}
          <GlowCard>
            <div className="flex items-center justify-between mb-3">
              <h3 className="text-xs font-heading font-semibold text-text-secondary uppercase tracking-wider">Charter Gate</h3>
              {gate && (
                <span className={clsx(
                  'text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-full border',
                  gate.verdict === 'REJECT'
                    ? 'bg-red/10 text-red border-red/30'
                    : 'bg-green/10 text-green border-green/30'
                )}>
                  {gate.verdict === 'REJECT' ? `Reject · ${gate.failedGate}` : 'Pass'}
                </span>
              )}
            </div>
            <div className="space-y-1.5">
              <div className="flex justify-between">
                <span className="text-[11px] text-text-muted">RugCheck (one input)</span>
                <span className={clsx('text-[11px] font-bold', `text-${RUG_RISK[token.rug_risk_level]?.color || 'text-muted'}`)}>
                  {RUG_RISK[token.rug_risk_level]?.label || 'Unknown'}
                </span>
              </div>
              {gate ? gate.rows.map((r) => (
                <div key={r.key} className="flex justify-between items-center">
                  <span className="text-[11px] text-text-muted">{r.label}</span>
                  <span className="flex items-center gap-1.5">
                    <span className={clsx('text-[11px]',
                      r.status === 'fail' ? 'text-red font-bold' : r.status === 'unknown' ? 'text-amber' : 'text-green')}>
                      {r.value}
                    </span>
                    <span className="text-[9px] text-text-muted">/ {r.threshold}</span>
                  </span>
                </div>
              )) : (
                <p className="text-[11px] text-text-muted">Loading gate…</p>
              )}
              {gate?.rows.some((r) => r.unknown) && (
                <p className="text-[9px] text-amber/80 pt-1">
                  Amber = data unavailable. Concentration gates fail-open (pass + warn) on missing data; authorities/LP fail-closed.
                </p>
              )}
              {token.bundler_pct == null && (
                <p className="text-[9px] text-text-muted">
                  Bundler %: add TRENCH_API_KEY for authoritative data (else coarse heuristic / unknown).
                </p>
              )}
              {/* Buy/Sell bar */}
              <div className="pt-2">
                <div className="flex justify-between text-[10px] text-text-muted mb-1">
                  <span>Buys ({token.txns_buys_1h || 0})</span>
                  <span>Sells ({token.txns_sells_1h || 0})</span>
                </div>
                <div className="h-2 bg-navy-lighter rounded-full overflow-hidden flex">
                  <div className="bg-green h-full" style={{ width: `${buyPct}%` }} />
                  <div className="bg-red h-full" style={{ width: `${100 - buyPct}%` }} />
                </div>
              </div>
            </div>
          </GlowCard>
      </div>
    </div>
  );
}
