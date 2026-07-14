import { clsx } from 'clsx';

export function SkeletonLine({ width = 'w-full', height = 'h-4', className }) {
  return (
    <div
      className={clsx(
        'bg-gray-800 rounded animate-pulse',
        width,
        height,
        className
      )}
    />
  );
}

export function SkeletonCard({ lines = 3, className }) {
  return (
    <div className={clsx('border border-gray-800 rounded-lg p-4 space-y-3', className)}>
      <SkeletonLine width="w-1/3" height="h-3" />
      {Array.from({ length: lines }).map((_, i) => (
        <SkeletonLine key={i} width={i === lines - 1 ? 'w-2/3' : 'w-full'} />
      ))}
    </div>
  );
}

export function SkeletonTable({ rows = 5, cols = 6, className }) {
  return (
    <div className={clsx('border border-gray-800 rounded-lg overflow-hidden', className)}>
      {/* Header */}
      <div className="flex gap-4 p-3 border-b border-gray-800 bg-gray-900/50">
        {Array.from({ length: cols }).map((_, i) => (
          <SkeletonLine key={i} width="w-20" height="h-3" />
        ))}
      </div>
      {/* Rows */}
      {Array.from({ length: rows }).map((_, r) => (
        <div key={r} className="flex gap-4 p-3 border-b border-gray-800/50">
          {Array.from({ length: cols }).map((_, c) => (
            <SkeletonLine key={c} width="w-20" height="h-4" />
          ))}
        </div>
      ))}
    </div>
  );
}

export function SkeletonDashboard() {
  return (
    <div className="space-y-6 animate-fade-in">
      {/* Stats row */}
      <div className="grid grid-cols-3 gap-4">
        <SkeletonCard lines={2} />
        <SkeletonCard lines={2} />
        <SkeletonCard lines={2} />
      </div>
      {/* Signal cards */}
      <SkeletonLine width="w-40" height="h-6" />
      <div className="space-y-3">
        <SkeletonCard lines={4} />
        <SkeletonCard lines={4} />
      </div>
    </div>
  );
}

export default function LoadingSkeleton({ variant = 'card', ...props }) {
  switch (variant) {
    case 'table':
      return <SkeletonTable {...props} />;
    case 'dashboard':
      return <SkeletonDashboard {...props} />;
    case 'line':
      return <SkeletonLine {...props} />;
    default:
      return <SkeletonCard {...props} />;
  }
}
