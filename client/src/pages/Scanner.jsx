import { useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useNavigate } from 'react-router-dom';
import { clsx } from 'clsx';
import TokenLogo from '../components/shared/TokenLogo';
import CharterFilters from '../components/scanner/CharterFilters';
import useScannerStore from '../stores/scannerStore';
import { scanner as scannerApi } from '../services/api';
import { formatPrice, formatCompact, formatPercent, formatAge } from '../utils/formatters';
import { tokenVerdict, VERDICT_TONE } from '../utils/verdict';

function buyPercent(t) {
  const b = t.txns_buys_1h || 0;
  const s = t.txns_sells_1h || 0;
  return b + s > 0 ? Math.round((b / (b + s)) * 100) : null;
}

export default function Scanner() {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { isRunning, startScanner, stopScanner } = useScannerStore();
  const [filter, setFilter] = useState('all');
  const [clearing, setClearing] = useState(false);

  const handleClear = async () => {
    setClearing(true);
    try {
      await scannerApi.clearResults();
      queryClient.invalidateQueries({ queryKey: ['scanner-results'] });
      queryClient.invalidateQueries({ queryKey: ['scanner-stats'] });
    } finally {
      setClearing(false);
    }
  };

  const { data: results = [], isLoading } = useQuery({
    queryKey: ['scanner-results', filter],
    queryFn: () => scannerApi.getResults({
      limit: 100,
      ...(filter === 'signals' ? { signals: 'true' } : {}),
    }),
    refetchInterval: 15_000,
  });

  const { data: stats } = useQuery({
    queryKey: ['scanner-stats'],
    queryFn: () => scannerApi.getStats(),
    refetchInterval: 30_000,
  });

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-heading font-bold text-cyan">Scanner</h1>
          <p className="text-[11px] text-text-muted mt-0.5">Micro-cap signal engine · charter-gated</p>
        </div>
        <div className="flex items-center gap-3">
          <button
            onClick={handleClear}
            disabled={clearing || isRunning}
            className="px-4 py-1.5 rounded text-sm font-semibold transition-all bg-navy-lighter text-text-muted border border-navy-border hover:text-amber hover:border-amber/30 disabled:opacity-50"
          >
            {clearing ? 'Clearing...' : 'Clear'}
          </button>
          <button
            onClick={() => isRunning ? stopScanner() : startScanner()}
            className={clsx(
              'px-4 py-1.5 rounded text-sm font-semibold transition-all',
              isRunning ? 'bg-red/20 text-red border border-red/30' : 'bg-cyan/20 text-cyan border border-cyan/30'
            )}
          >
            {isRunning ? 'Stop' : 'Start'}
          </button>
        </div>
      </div>

      {/* Active charter filters */}
      <CharterFilters />

      {/* Stats */}
      <div className="grid grid-cols-4 gap-3">
        {[
          { label: 'Total Scanned', value: stats?.total || 0 },
          { label: 'Passed', value: stats?.passed || 0, color: 'text-green' },
          { label: 'Pass Rate', value: `${stats?.rate || 0}%` },
          { label: 'Status', value: isRunning ? 'Running' : 'Idle', color: isRunning ? 'text-green' : 'text-amber' },
        ].map(({ label, value, color }) => (
          <div key={label} className="bg-navy-light border border-navy-border rounded-lg p-3">
            <p className="text-[10px] text-text-muted uppercase">{label}</p>
            <p className={clsx('text-lg font-mono font-bold', color || 'text-text-primary')}>{value}</p>
          </div>
        ))}
      </div>

      {/* Filter Tabs */}
      <div className="flex gap-2 border-b border-navy-border pb-2">
        {['all', 'signals'].map((f) => (
          <button key={f} onClick={() => setFilter(f)}
            className={clsx(
              'px-3 py-1 rounded text-xs font-heading uppercase tracking-wider transition-all',
              filter === f ? 'bg-cyan/10 text-cyan border border-cyan/30' : 'text-text-muted hover:text-text-secondary'
            )}
          >
            {f === 'all' ? 'All Scanned' : 'Signals Only'}
          </button>
        ))}
      </div>

      {/* Results Table */}
      <div className="bg-navy-light border border-navy-border rounded-lg overflow-x-auto">
        <table className="w-full text-sm min-w-[900px]">
          <thead>
            <tr className="border-b border-navy-border text-[10px] text-text-muted uppercase">
              <th className="text-left p-3">Token</th>
              <th className="text-right p-3">Age</th>
              <th className="text-right p-3">Price</th>
              <th className="text-right p-3">MCap</th>
              <th className="text-right p-3">Liq</th>
              <th className="text-right p-3">Vol 24h</th>
              <th className="text-right p-3">5m%</th>
              <th className="text-center p-3">Buy%</th>
              <th className="text-center p-3">Verdict</th>
            </tr>
          </thead>
          <tbody>
            {results.map((t) => {
              const v = tokenVerdict(t);
              const bp = buyPercent(t);
              return (
                <tr key={t.mint_address || t.id}
                  onClick={() => navigate(`/token/${t.mint_address}`)}
                  className="border-b border-navy-border/50 hover:bg-navy-lighter cursor-pointer transition-colors"
                >
                  <td className="p-3">
                    <div className="flex items-center gap-2.5">
                      <TokenLogo token={t} size={30} />
                      <div className="min-w-0">
                        <div className="font-mono font-bold text-text-primary truncate">{t.symbol || '???'}</div>
                        <div className="text-[10px] text-text-muted truncate max-w-[160px]">{t.name}</div>
                      </div>
                    </div>
                  </td>
                  <td className="p-3 text-right font-mono text-xs text-text-secondary">{formatAge(t.pair_created_at || t.first_seen_at)}</td>
                  <td className="p-3 text-right font-mono">{formatPrice(t.price_usd)}</td>
                  <td className="p-3 text-right font-mono">{formatCompact(t.market_cap)}</td>
                  <td className="p-3 text-right font-mono">{formatCompact(t.liquidity_usd)}</td>
                  <td className="p-3 text-right font-mono">{formatCompact(t.volume_24h)}</td>
                  <td className={clsx('p-3 text-right font-mono', t.price_change_5m >= 0 ? 'text-green' : 'text-red')}>
                    {formatPercent(t.price_change_5m)}
                  </td>
                  <td className="p-3 text-center font-mono text-xs">
                    {bp == null ? <span className="text-text-muted">—</span>
                      : <span className={bp >= 50 ? 'text-green' : 'text-red'}>{bp}%</span>}
                  </td>
                  <td className="p-3 text-center">
                    {v.kind === 'signal'
                      ? <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider border bg-green/10 text-green border-green/30">Signal</span>
                      : (
                        <span title={v.full}
                          className={clsx('inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-semibold border', VERDICT_TONE[v.tone])}>
                          {v.label}
                        </span>
                      )}
                  </td>
                </tr>
              );
            })}
            {results.length === 0 && (
              <tr><td colSpan={9} className="p-8 text-center text-text-muted">
                {isLoading ? 'Loading...' : 'No results yet. Start the scanner.'}
              </td></tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
