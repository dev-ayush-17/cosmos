interface HudHeaderProps {
  quickView: boolean;
  onToggleQuickView: () => void;
}

const NAV_ITEMS = [
  { href: '#about', label: 'Genesis' },
  { href: '#nebula', label: 'Nebula' },
  { href: '#skills', label: 'Orrery' },
  { href: '#how-i-work', label: 'Ignition' },
  { href: '#flight-log', label: 'Flight Log' },
  { href: '#telemetry', label: 'Telemetry' },
  { href: '#contact', label: 'Transmission' },
];

export function HudHeader({ quickView, onToggleQuickView }: HudHeaderProps) {
  return (
    <header className="sticky top-0 z-40 px-3 pt-3 sm:px-6 sm:pt-4">
      <div className="mx-auto max-w-6xl rounded-full border border-[#F0EEE9]/12 bg-[#06090F]/80 px-4 py-2.5 shadow-[0_12px_40px_rgba(0,0,0,0.65)] backdrop-blur-xl sm:px-6">
        <div className="flex items-center justify-between gap-4">
          {/* Brand mark — orbital star emblem + Ayush */}
          <a
            href="#top"
            className="group inline-flex shrink-0 items-center gap-2.5 font-display text-sm font-medium tracking-tight text-[#F0EEE9] transition-colors hover:text-[#7DD3D8]"
          >
            <svg
              aria-hidden="true"
              viewBox="0 0 24 24"
              className="h-5 w-5 text-[#7DD3D8] transition-transform duration-500 group-hover:rotate-45"
            >
              <ellipse
                cx="12"
                cy="12"
                rx="9.5"
                ry="3.6"
                transform="rotate(-24 12 12)"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.2"
                opacity="0.7"
              />
              <circle cx="12" cy="12" r="2.2" fill="#F0EEE9" />
              <circle cx="19.5" cy="8.5" r="1.3" fill="#D4A574" />
            </svg>
            <span>Ayush</span>
          </a>

          {/* Primary orbital nav */}
          <nav
            aria-label="Primary"
            className="hidden items-center gap-1 lg:flex"
          >
            {NAV_ITEMS.map((item) => (
              <a
                key={item.href}
                href={item.href}
                className="rounded-full px-3 py-1.5 text-xs font-medium text-[#A1A8B6] transition-all hover:bg-[#F0EEE9]/[0.07] hover:text-[#F0EEE9]"
              >
                {item.label}
              </a>
            ))}
          </nav>

          {/* Right action */}
          <button
            type="button"
            onClick={onToggleQuickView}
            aria-pressed={quickView}
            className={`shrink-0 rounded-full border px-3.5 py-1.5 text-xs font-medium transition-all ${
              quickView
                ? 'border-[#7DD3D8]/60 bg-[#7DD3D8]/15 text-[#7DD3D8]'
                : 'border-[#F0EEE9]/15 bg-[#F0EEE9]/[0.04] text-[#F0EEE9]/90 hover:border-[#7DD3D8]/45 hover:text-[#7DD3D8]'
            }`}
          >
            {quickView ? '3D view' : 'Quick view'}
          </button>
        </div>

        {/* Mobile scrollable nav */}
        <nav
          aria-label="Mobile"
          className="mt-2 flex items-center gap-1 overflow-x-auto border-t border-[#F0EEE9]/8 pt-2 lg:hidden"
        >
          {NAV_ITEMS.map((item) => (
            <a
              key={item.href}
              href={item.href}
              className="shrink-0 rounded-full px-2.5 py-1 text-[11px] font-medium text-[#9CA3AF] transition-colors hover:bg-[#F0EEE9]/[0.07] hover:text-[#F0EEE9]"
            >
              {item.label}
            </a>
          ))}
        </nav>
      </div>
    </header>
  );
}
