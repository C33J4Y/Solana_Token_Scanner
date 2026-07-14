/**
 * Format a price with appropriate decimal places for micro-cap tokens.
 */
export function formatPrice(value) {
  if (!value || value === 0) return '$0.00';
  const num = Number(value);
  if (num >= 1) return `$${num.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
  if (num >= 0.01) return `$${num.toFixed(4)}`;
  if (num >= 0.0001) return `$${num.toFixed(6)}`;
  // For very small numbers, use subscript notation
  const str = num.toFixed(20);
  const match = str.match(/^0\.(0+)(\d{4})/);
  if (match) {
    const zeros = match[1].length;
    const digits = match[2];
    return `$0.0{${zeros}}${digits}`;
  }
  return `$${num.toExponential(2)}`;
}

/**
 * Format large numbers with K/M/B suffixes.
 */
export function formatCompact(value) {
  if (!value || value === 0) return '$0';
  const num = Number(value);
  if (num >= 1_000_000_000) return `$${(num / 1_000_000_000).toFixed(1)}B`;
  if (num >= 1_000_000) return `$${(num / 1_000_000).toFixed(1)}M`;
  if (num >= 1_000) return `$${(num / 1_000).toFixed(0)}K`;
  return `$${num.toFixed(0)}`;
}

/**
 * Format a number without dollar sign.
 */
export function formatNumber(value) {
  if (!value) return '0';
  return Number(value).toLocaleString();
}

/**
 * Format a percentage change with + or - prefix.
 */
export function formatPercent(value) {
  if (value === null || value === undefined) return '—';
  const num = Number(value);
  const sign = num >= 0 ? '+' : '';
  return `${sign}${num.toFixed(1)}%`;
}

/**
 * Format a wallet/token address to truncated form.
 */
export function formatAddress(address) {
  if (!address || address.length < 12) return address || '';
  return `${address.slice(0, 4)}...${address.slice(-4)}`;
}

/**
 * Format a timestamp to relative time (e.g., "2m ago").
 */
export function formatTimeAgo(timestamp) {
  if (!timestamp) return '—';
  const now = Date.now();
  const ts = typeof timestamp === 'number' && timestamp < 1e12 ? timestamp * 1000 : timestamp;
  const diff = now - ts;

  if (diff < 60_000) return `${Math.floor(diff / 1000)}s ago`;
  if (diff < 3_600_000) return `${Math.floor(diff / 60_000)}m ago`;
  if (diff < 86_400_000) return `${Math.floor(diff / 3_600_000)}h ago`;
  return `${Math.floor(diff / 86_400_000)}d ago`;
}

/**
 * Compact age from a timestamp (e.g. "3d", "5h", "12m") — no "ago" suffix.
 */
export function formatAge(timestamp) {
  if (!timestamp) return '—';
  const ts = typeof timestamp === 'number' && timestamp < 1e12 ? timestamp * 1000 : timestamp;
  const diff = Date.now() - ts;
  if (diff < 3_600_000) return `${Math.max(0, Math.floor(diff / 60_000))}m`;
  if (diff < 86_400_000) return `${Math.floor(diff / 3_600_000)}h`;
  return `${Math.floor(diff / 86_400_000)}d`;
}

/**
 * Format minutes to a readable duration.
 */
export function formatDuration(minutes) {
  if (!minutes) return '—';
  if (minutes < 60) return `${Math.round(minutes)}m`;
  const h = Math.floor(minutes / 60);
  const m = Math.round(minutes % 60);
  return m > 0 ? `${h}h ${m}m` : `${h}h`;
}

/**
 * Get CSS class for P&L coloring.
 */
export function pnlColor(value) {
  if (!value) return 'text-text-secondary';
  return Number(value) >= 0 ? 'text-green' : 'text-red';
}

/**
 * Get CSS class for signal type.
 */
export function signalColor(type) {
  const map = {
    strong_buy: 'text-green',
    buy: 'text-cyan',
    watch: 'text-amber',
    avoid: 'text-red',
  };
  return map[type] || 'text-text-secondary';
}
