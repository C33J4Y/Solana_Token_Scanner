import { clsx } from 'clsx';

const ICONS = {
  scanner: (
    <svg className="w-12 h-12" fill="none" viewBox="0 0 48 48" stroke="currentColor" strokeWidth="1.5">
      <circle cx="20" cy="20" r="14" />
      <path d="M30 30l12 12" strokeLinecap="round" />
      <path d="M14 20h12M20 14v12" strokeLinecap="round" opacity="0.5" />
    </svg>
  ),
  trades: (
    <svg className="w-12 h-12" fill="none" viewBox="0 0 48 48" stroke="currentColor" strokeWidth="1.5">
      <path d="M6 36l10-14 8 8L42 12" strokeLinecap="round" strokeLinejoin="round" />
      <path d="M32 12h10v10" strokeLinecap="round" strokeLinejoin="round" opacity="0.5" />
    </svg>
  ),
  alerts: (
    <svg className="w-12 h-12" fill="none" viewBox="0 0 48 48" stroke="currentColor" strokeWidth="1.5">
      <path d="M24 4L24 8M24 40L24 44M4 24L8 24M40 24L44 24" strokeLinecap="round" opacity="0.3" />
      <path d="M18 20a6 6 0 0112 0c0 8 4 10 4 10H14s4-2 4-10z" />
      <path d="M20 34a4 4 0 008 0" opacity="0.5" />
    </svg>
  ),
  data: (
    <svg className="w-12 h-12" fill="none" viewBox="0 0 48 48" stroke="currentColor" strokeWidth="1.5">
      <rect x="8" y="8" width="32" height="32" rx="4" />
      <path d="M8 18h32M18 18v22" opacity="0.3" />
      <circle cx="30" cy="28" r="3" opacity="0.5" />
    </svg>
  ),
};

export default function EmptyState({
  icon = 'data',
  title = 'No data yet',
  description = '',
  action = null,
  actionLabel = '',
  className,
}) {
  return (
    <div className={clsx(
      'flex flex-col items-center justify-center py-16 px-8 text-center',
      className
    )}>
      <div className="text-gray-600 mb-4">
        {typeof icon === 'string' ? ICONS[icon] || ICONS.data : icon}
      </div>
      <h3 className="text-lg font-semibold text-gray-400 mb-2">{title}</h3>
      {description && (
        <p className="text-sm text-gray-600 max-w-sm mb-4">{description}</p>
      )}
      {action && actionLabel && (
        <button
          onClick={action}
          className="px-4 py-2 bg-cyan-500/10 border border-cyan-500/30 text-cyan-400 rounded-lg hover:bg-cyan-500/20 transition-colors text-sm"
        >
          {actionLabel}
        </button>
      )}
    </div>
  );
}
