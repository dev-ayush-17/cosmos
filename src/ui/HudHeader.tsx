import { Compass, Zap } from 'lucide-react';

interface HudHeaderProps {
  quickView: boolean;
  onToggleQuickView: () => void;
}

const NAV_ITEMS = [
  { href: '#hero', label: 'Bridge' },
  { href: '#bio', label: 'Pilot' },
  { href: '#projects', label: 'Galaxy' },
  { href: '#skills', label: 'Skills' },
  { href: '#contact', label: 'Transmit' },
];

export function HudHeader({ quickView, onToggleQuickView }: HudHeaderProps) {
  return (
    <header className="sticky top-0 z-40 border-b border-cyan-400/15 bg-[#050814]/85 backdrop-blur-md">
      <div className="mx-auto flex max-w-6xl items-center justify-between gap-4 px-4 py-3 sm:px-6">
        <a
          href="#hero"
          className="font-display flex items-center gap-2 text-sm font-bold tracking-widest text-cyan-300 uppercase"
        >
          <Compass className="h-4 w-4 text-amber-400" aria-hidden="true" />
          <span>STARSHIP</span>
        </a>

        <nav aria-label="Primary" className="hidden items-center gap-5 md:flex">
          {NAV_ITEMS.map((item) => (
            <a
              key={item.href}
              href={item.href}
              className="text-xs font-medium tracking-wider text-slate-300 uppercase transition-colors hover:text-cyan-300"
            >
              {item.label}
            </a>
          ))}
        </nav>

        <button
          type="button"
          onClick={onToggleQuickView}
          aria-pressed={quickView}
          className="inline-flex items-center gap-1.5 rounded-full border border-cyan-400/35 bg-cyan-950/30 px-3 py-1.5 text-xs font-medium tracking-wide text-cyan-200 transition-colors hover:border-amber-400/60 hover:text-amber-200"
        >
          <Zap className="h-3.5 w-3.5" aria-hidden="true" />
          <span>{quickView ? 'Full View' : 'Quick View'}</span>
        </button>
      </div>
    </header>
  );
}
