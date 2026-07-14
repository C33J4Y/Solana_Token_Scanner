import { create } from 'zustand';
import { scanner as scannerApi } from '../services/api';

const useScannerStore = create((set, get) => ({
  isRunning: false,
  mode: null,
  lastScanAt: null,
  tokensScanned: 0,
  signals: [],
  apiHealth: {},

  async fetchStatus() {
    try {
      const status = await scannerApi.getStatus();
      set({
        isRunning: status.isRunning,
        mode: status.mode,
        lastScanAt: status.lastScanAt,
        tokensScanned: status.tokensScanned,
        apiHealth: status.apiHealth,
      });
    } catch (err) {
      console.error('Failed to fetch scanner status:', err);
    }
  },

  async startScanner() {
    try {
      await scannerApi.start();
      set({ isRunning: true, mode: 'scan' });
    } catch (err) {
      console.error('Failed to start scanner:', err);
    }
  },

  async stopScanner() {
    try {
      await scannerApi.stop();
      set({ isRunning: false, mode: null });
    } catch (err) {
      console.error('Failed to stop scanner:', err);
    }
  },

  addSignal(signal) {
    set((state) => ({
      signals: [signal, ...state.signals].slice(0, 200),
    }));
  },

  clearSignals() {
    set({ signals: [] });
  },

  updateScannerStatus(status) {
    set({
      isRunning: status.isRunning,
      mode: status.mode,
    });
  },
}));

export default useScannerStore;
