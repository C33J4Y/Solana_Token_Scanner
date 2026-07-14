import { clsx } from 'clsx';

export default function ScoreGauge({ label, value, max = 100, size = 'md' }) {
  const pct = Math.min(100, Math.max(0, (value / max) * 100));

  let barColor = 'bg-red';
  if (pct >= 70) barColor = 'bg-green';
  else if (pct >= 50) barColor = 'bg-cyan';
  else if (pct >= 30) barColor = 'bg-amber';

  const sizeClasses = {
    sm: 'h-1',
    md: 'h-1.5',
    lg: 'h-2',
  };

  return (
    <div className="space-y-1">
      {label && (
        <div className="flex justify-between items-center">
          <span className="text-[10px] text-text-secondary uppercase tracking-wider">{label}</span>
          <span className={clsx('text-xs font-mono font-bold', barColor.replace('bg-', 'text-'))}>
            {Math.round(value)}
          </span>
        </div>
      )}
      <div className={clsx('w-full bg-navy-lighter rounded-full overflow-hidden', sizeClasses[size])}>
        <div
          className={clsx('rounded-full transition-all duration-500', barColor, sizeClasses[size])}
          style={{ width: `${pct}%` }}
        />
      </div>
    </div>
  );
}
