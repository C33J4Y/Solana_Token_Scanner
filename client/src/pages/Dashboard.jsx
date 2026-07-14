import { useEffect } from 'react';
import { useQuery } from '@tanstack/react-query';
import MarketHealth from '../components/dashboard/MarketHealth';
import SignalCard from '../components/dashboard/SignalCard';
import useScannerStore from '../stores/scannerStore';
import { scanner as scannerApi } from '../services/api';

export default function Dashboard() {
  const { signals, fetchStatus } = useScannerStore();

  // Fetch scanner results on mount (REST fallback for signals)
  const { data: apiSignals } = useQuery({
    queryKey: ['scanner-signals'],
    queryFn: () => scannerApi.getResults({ signals: 'true', limit: 50 }),
    staleTime: 15_000,
    refetchInterval: 30_000,
  });

  useEffect(() => {
    fetchStatus();
    const id = setInterval(fetchStatus, 30_000);
    return () => clearInterval(id);
  }, []);

  // Merge WebSocket signals with REST fallback
  const allSignals = signals.length > 0 ? signals : (apiSignals || []);

  return (
    <div className="space-y-4">
      {/* Header */}
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-heading font-bold text-cyan">Dashboard</h1>
        <ScannerToggle />
      </div>

      {/* Market Health */}
      <MarketHealth />

      {/* Signal Feed */}
      <div>
        <h2 className="text-sm font-heading font-semibold text-text-secondary uppercase tracking-wider mb-3">
          Live Signals ({allSignals.length})
        </h2>

        {allSignals.length === 0 ? (
          <div className="bg-navy-light border border-navy-border rounded-lg p-8 text-center">
            <p className="text-text-muted text-sm">No signals yet. Start the scanner to discover tokens.</p>
          </div>
        ) : (
          <div className="grid grid-cols-1 lg:grid-cols-2 xl:grid-cols-3 gap-3">
            {allSignals.map((token) => (
              <SignalCard
                key={token.mint_address || token.id}
                token={token}
              />
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

function ScannerToggle() {
  const { isRunning, startScanner, stopScanner } = useScannerStore();

  return (
    <div className="flex items-center gap-3">
      <button
        onClick={() => isRunning ? stopScanner() : startScanner()}
        className={`px-4 py-2 rounded-lg text-sm font-heading font-semibold transition-all ${
          isRunning
            ? 'bg-red/20 text-red border border-red/30 hover:bg-red/30'
            : 'bg-cyan/20 text-cyan border border-cyan/30 hover:bg-cyan/30'
        }`}
      >
        {isRunning ? 'Stop Scanner' : 'Start Scanner'}
      </button>
    </div>
  );
}
