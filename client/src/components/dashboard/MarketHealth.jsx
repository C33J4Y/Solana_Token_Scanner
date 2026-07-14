import { clsx } from 'clsx';
import PulseIndicator from '../shared/PulseIndicator';
import useScannerStore from '../../stores/scannerStore';
import { formatCompact } from '../../utils/formatters';

const DOT_COLOR = {
  ok: 'bg-green',
  down: 'bg-red',
  no_key: 'bg-amber',
  stale: 'bg-text-muted',
  unknown: 'bg-text-muted',
};

function dotTitle(name, info) {
  const parts = [`${name}: ${info.status}`];
  if (info.latencyMs != null) parts.push(`${info.latencyMs}ms`);
  if (info.code) parts.push(`error ${info.code}`);
  if (info.lastCheck) parts.push(`checked ${new Date(info.lastCheck).toLocaleTimeString()}`);
  return parts.join(' · ');
}

export default function MarketHealth() {
  const { isRunning, tokensScanned, lastScanAt, apiHealth } = useScannerStore();

  return (
    <div className="bg-navy-light border border-navy-border rounded-lg p-4">
      <div className="flex items-center justify-between mb-3">
        <h3 className="text-xs font-heading font-semibold text-text-secondary uppercase tracking-wider">
          System Status
        </h3>
        <PulseIndicator
          color={isRunning ? 'green' : 'amber'}
          label={isRunning ? 'Scanning' : 'Idle'}
        />
      </div>

      <div className="grid grid-cols-2 gap-3">
        <div>
          <p className="text-[10px] text-text-muted uppercase">Tokens Scanned</p>
          <p className="text-lg font-mono font-bold text-text-primary">{tokensScanned}</p>
        </div>
        <div>
          <p className="text-[10px] text-text-muted uppercase">Last Scan</p>
          <p className="text-sm font-mono text-text-secondary">
            {lastScanAt ? new Date(lastScanAt).toLocaleTimeString() : '—'}
          </p>
        </div>
      </div>

      {/* API Health — live reachability (hover a source for detail) */}
      <div className="mt-3 pt-3 border-t border-navy-border">
        <p className="text-[10px] text-text-muted uppercase mb-2">API Status</p>
        <div className="flex gap-3 flex-wrap">
          {Object.entries(apiHealth).map(([name, info]) => (
            <div key={name} className="flex items-center gap-1 cursor-default" title={dotTitle(name, info)}>
              <span className={clsx(
                'w-1.5 h-1.5 rounded-full',
                DOT_COLOR[info.status] || 'bg-text-muted',
                info.status === 'down' && 'animate-pulse'
              )} />
              <span className="text-[10px] text-text-muted capitalize">{name}</span>
            </div>
          ))}
        </div>
        <p className="text-[9px] text-text-muted mt-2">
          <span className="text-green">●</span> ok
          <span className="text-red ml-2">●</span> down
          <span className="text-amber ml-2">●</span> no key
          <span className="text-text-muted ml-2">●</span> idle/stale
        </p>
      </div>
    </div>
  );
}
