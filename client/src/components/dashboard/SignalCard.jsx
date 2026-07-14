import { useNavigate } from 'react-router-dom';
import { clsx } from 'clsx';
import TokenLogo from '../shared/TokenLogo';
import { formatPrice, formatCompact, formatAge } from '../../utils/formatters';

export default function SignalCard({ token }) {
  const navigate = useNavigate();

  const b = token.txns_buys_1h || 0;
  const s = token.txns_sells_1h || 0;
  const buyPct = b + s > 0 ? Math.round((b / (b + s)) * 100) : null;

  return (
    <div
      className="bg-navy-light border border-green/30 rounded-lg p-3 transition-all duration-300 hover:bg-navy-lighter cursor-pointer animate-fade-in-up"
      onClick={() => navigate(`/token/${token.mint_address}`)}
    >
      {/* Header */}
      <div className="flex items-center justify-between mb-3">
        <div className="flex items-center gap-2 min-w-0">
          <TokenLogo token={token} size={30} />
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <span className="font-heading font-bold text-text-primary truncate">
                {token.symbol || 'Unknown'}
              </span>
              <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider border bg-green/10 text-green border-green/30">
                Signal
              </span>
            </div>
            <span className="text-[10px] text-text-muted truncate block max-w-[160px]">{token.name}</span>
          </div>
        </div>
        <span className="text-[10px] text-text-muted shrink-0">
          {formatAge(token.pair_created_at || token.first_seen_at)}
        </span>
      </div>

      {/* Key Metrics */}
      <div className="grid grid-cols-4 gap-3 mb-3">
        <Metric label="Price" value={formatPrice(token.price_usd)} />
        <Metric label="MCap" value={formatCompact(token.market_cap)} />
        <Metric label="Liquidity" value={formatCompact(token.liquidity_usd)} />
        <Metric label="Vol 24h" value={formatCompact(token.volume_24h)} />
      </div>

      {/* Buy Pressure */}
      {buyPct != null && (
        <div>
          <div className="flex justify-between text-[10px] text-text-muted mb-1">
            <span>Buy Pressure (1h)</span>
            <span className={clsx('font-mono', buyPct >= 50 ? 'text-green' : 'text-red')}>{buyPct}%</span>
          </div>
          <div className="h-1.5 bg-navy-lighter rounded-full overflow-hidden flex">
            <div className="bg-green h-full" style={{ width: `${buyPct}%` }} />
            <div className="bg-red h-full" style={{ width: `${100 - buyPct}%` }} />
          </div>
        </div>
      )}
    </div>
  );
}

function Metric({ label, value }) {
  return (
    <div>
      <p className="text-[10px] text-text-muted">{label}</p>
      <p className="text-sm font-mono text-text-primary">{value}</p>
    </div>
  );
}
