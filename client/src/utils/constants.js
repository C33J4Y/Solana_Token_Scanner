export const COLORS = {
  navy: '#0a0e1a',
  navyLight: '#111827',
  navyLighter: '#1a2035',
  navyBorder: '#1e2a45',
  cyan: '#00f0ff',
  magenta: '#ff0066',
  amber: '#ffaa00',
  green: '#00ff88',
  red: '#ff3355',
  textPrimary: '#e0e6f0',
  textSecondary: '#8892a8',
  textMuted: '#4a5568',
};

export const SIGNAL_TYPES = {
  strong_buy: { label: 'Strong Buy', color: 'green', bgClass: 'bg-green/10 text-green border-green/30' },
  buy: { label: 'Buy', color: 'cyan', bgClass: 'bg-cyan/10 text-cyan border-cyan/30' },
  watch: { label: 'Watch', color: 'amber', bgClass: 'bg-amber/10 text-amber border-amber/30' },
  avoid: { label: 'Avoid', color: 'red', bgClass: 'bg-red/10 text-red border-red/30' },
};

export const SCAN_MODES = {
  trenches: { label: 'Trenches', description: 'Brand new pairs (0-30 min)' },
  alpha: { label: 'Alpha Scan', description: 'Trending & top traded' },
  both: { label: 'Both', description: 'Trenches + Alpha Scan' },
};

export const EXIT_REASONS = {
  manual: 'Manual Close',
  trailing_stop: 'Trailing Stop',
  take_profit: 'Take Profit',
  time_limit: 'Time Limit',
  low_liquidity: 'Low Liquidity',
  structure_break: 'Structure Break',
  instant_sell: 'Instant Sell Signal',
};

export const RISK_LEVELS = {
  normal: { label: 'Normal', color: 'green' },
  high: { label: 'High Risk', color: 'amber' },
  extreme: { label: 'Extreme Risk', color: 'red' },
};

export const RUG_RISK = {
  good: { label: 'Safe', color: 'green' },
  warning: { label: 'Warning', color: 'amber' },
  danger: { label: 'Danger', color: 'red' },
  unknown: { label: 'Unknown', color: 'text-muted' },
};

export const CHART_INTERVALS = ['1m', '5m', '15m', '1h', '4h'];

export const DEFAULT_POSITION = {
  sizeUsd: 10,
  trailingStopPct: 25,
  takeProfitPct: 100,
  timeLimitMinutes: 480,
};

export const MARKET_HEALTH = {
  green: { min: 200_000_000, label: 'Healthy', color: 'green' },
  amber: { min: 100_000_000, label: 'Moderate', color: 'amber' },
  red: { min: 0, label: 'Low Activity', color: 'red' },
};
