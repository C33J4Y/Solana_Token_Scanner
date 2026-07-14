import { clsx } from 'clsx';

export default function PulseIndicator({ color = 'green', size = 'sm', label }) {
  const sizeClasses = {
    xs: 'w-1.5 h-1.5',
    sm: 'w-2 h-2',
    md: 'w-3 h-3',
  };

  const colorClasses = {
    green: 'bg-green',
    cyan: 'bg-cyan',
    amber: 'bg-amber',
    red: 'bg-red',
    magenta: 'bg-magenta',
  };

  return (
    <span className="inline-flex items-center gap-1.5">
      <span
        className={clsx(
          'rounded-full animate-pulse-glow',
          sizeClasses[size],
          colorClasses[color]
        )}
      />
      {label && <span className="text-xs text-text-secondary">{label}</span>}
    </span>
  );
}
