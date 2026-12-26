interface HudHeaderProps {
  quickView: boolean;
  onToggleQuickView: () => void;
}

const NAV_ITEMS = [
  { href: '#about', label: 'About' },
  { href: '#nebula', label: 'Nebula' },
  { href: '#skills', label: 'Skills' },
  { href: '#how-i-work', label: 'How I work' },
  { href: '#flight-log', label: 'Flight Log' },
  { href: '#telemetry', label: 'Telemetry' },
  { href: '#contact', label: 'Contact' },
];

export function HudHeader({ quickView, onToggleQuickView }: HudHeaderProps) {
  return (
    <header className="sticky top-0 z-40 border-b border-[#F0EEE9]/10 bg-black/85 backdrop-blur-md">
      <div className="mx-auto flex max-w-6xl items-center justify-between gap-4 px-5 py-4 sm:px-8">
        <a
          href="#top"
          className="font-display text-sm font-medium tracking-tight text-[#F0EEE9] transition-opacity hover:opacity-75"
        >
          Your Name
        </a>

        <nav aria-label="Primary" className="hidden items-center gap-7 sm:flex">
          {NAV_ITEMS.map((item) => (
            <a
              key={item.href}
              href={item.href}
              className="text-sm text-[#9CA3AF] transition-colors hover:text-[#F0EEE9]"
            >
              {item.label}
            </a>
          ))}
        </nav>

        <button
          type="button"
          onClick={onToggleQuickView}
          aria-pressed={quickView}
          className="border-b border-[#F0EEE9]/30 pb-0.5 text-xs font-medium text-[#F0EEE9]/90 transition-colors hover:border-[#7DD3D8] hover:text-[#7DD3D8]"
        >
          Quick view
        </button>
      </div>
      <nav
        aria-label="Mobile"
        className="flex items-center gap-5 overflow-x-auto border-t border-[#F0EEE9]/8 px-5 py-2 sm:hidden"
      >
        {NAV_ITEMS.map((item) => (
          <a
            key={item.href}
            href={item.href}
            className="shrink-0 text-xs text-[#9CA3AF] transition-colors hover:text-[#F0EEE9]"
          >
            {item.label}
          </a>
        ))}
      </nav>
    </header>
  );
}
