import { NavLink } from 'react-router-dom';
import { clsx } from 'clsx';

const NAV_ITEMS = [
  { path: '/', label: 'Dashboard', icon: '⬡' },
  { path: '/scanner', label: 'Scanner', icon: '◎' },
];

export default function Sidebar() {
  return (
    <aside className="w-56 bg-navy-light border-r border-navy-border flex flex-col">
      <div className="p-4 border-b border-navy-border">
        <h1 className="font-heading text-lg font-bold text-cyan tracking-wide">
          SOL SCANNER
        </h1>
        <p className="text-[10px] text-text-muted mt-1 tracking-widest uppercase">
          Memecoin Signal Engine
        </p>
      </div>

      <nav className="flex-1 p-3 space-y-1">
        {NAV_ITEMS.map(({ path, label, icon }) => (
          <NavLink
            key={path}
            to={path}
            end={path === '/'}
            className={({ isActive }) =>
              clsx(
                'flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm transition-all duration-200',
                isActive
                  ? 'bg-cyan/10 text-cyan border border-cyan/20'
                  : 'text-text-secondary hover:text-text-primary hover:bg-navy-lighter'
              )
            }
          >
            <span className="text-base">{icon}</span>
            <span>{label}</span>
          </NavLink>
        ))}
      </nav>

      <div className="p-3 border-t border-navy-border">
        <div className="flex items-center gap-2 px-3 py-2">
          <span className="w-2 h-2 rounded-full bg-green animate-pulse-glow" />
          <span className="text-xs text-text-muted">Scanner Idle</span>
        </div>
      </div>
    </aside>
  );
}
