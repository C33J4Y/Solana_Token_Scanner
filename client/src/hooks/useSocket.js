import { useEffect, useRef } from 'react';
import { connectSocket, subscribeChannel, onScannerStatus } from '../services/socket';
import useScannerStore from '../stores/scannerStore';

/**
 * Master WebSocket hook — connects on mount and subscribes to all channels.
 * Call once at the app level (in MainLayout).
 */
export function useSocketConnection() {
  const addSignal = useScannerStore((s) => s.addSignal);
  const updateScannerStatus = useScannerStore((s) => s.updateScannerStatus);

  const initialized = useRef(false);

  useEffect(() => {
    if (initialized.current) return;
    initialized.current = true;

    connectSocket();

    const unsubs = [
      subscribeChannel('signals', 'new', addSignal),
      onScannerStatus(updateScannerStatus),
    ];

    return () => {
      unsubs.forEach((unsub) => unsub());
    };
  }, []);
}

/**
 * Subscribe to a specific WebSocket channel with a custom handler.
 */
export function useChannel(channel, eventSuffix, handler) {
  useEffect(() => {
    if (!handler) return;
    const unsub = subscribeChannel(channel, eventSuffix, handler);
    return unsub;
  }, [channel, eventSuffix, handler]);
}
