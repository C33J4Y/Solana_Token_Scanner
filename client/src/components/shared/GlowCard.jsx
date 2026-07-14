import { clsx } from 'clsx';

const GLOW_MAP = {
  cyan: 'hover:glow-cyan border-cyan/20',
  green: 'hover:glow-green border-green/20',
  magenta: 'hover:glow-magenta border-magenta/20',
  amber: 'hover:glow-amber border-amber/20',
  red: 'hover:glow-red border-red/20',
  none: 'border-navy-border',
};

export default function GlowCard({ children, glow = 'none', className = '', onClick }) {
  return (
    <div
      onClick={onClick}
      className={clsx(
        'bg-navy-light border rounded-lg p-4 transition-all duration-300',
        GLOW_MAP[glow] || GLOW_MAP.none,
        onClick && 'cursor-pointer',
        className
      )}
    >
      {children}
    </div>
  );
}
