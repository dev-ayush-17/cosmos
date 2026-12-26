import { type CSSProperties, useEffect, useRef } from 'react';
import { ChevronLeft, ChevronRight, X } from 'lucide-react';
import type { Project, ProjectLink } from '../data/portfolio';

export interface ScanReportProps {
  project: Project | null;
  projects: Project[];
  onNavigate: (project: Project) => void;
  onClose: () => void;
}

const FOCUSABLE_SELECTOR = [
  'a[href]',
  'button:not([disabled])',
  'input:not([disabled])',
  'select:not([disabled])',
  'textarea:not([disabled])',
  'video[controls]',
  '[tabindex]:not([tabindex="-1"])',
].join(', ');

const LINK_LABELS: Record<ProjectLink['kind'], string> = {
  live: 'Live demo',
  code: 'Source code',
  'case-study': 'Case study',
  demo: 'Demo video',
};

function hasText(value: string | undefined): value is string {
  if (!value) return false;
  const trimmed = value.trim();
  return trimmed.length > 0 && trimmed.toUpperCase() !== 'TODO';
}

function isSafeHref(href: string): boolean {
  return /^(https?:\/\/|mailto:|\/|#)/i.test(href.trim());
}

function isExternalHref(href: string): boolean {
  return /^https?:\/\//i.test(href.trim());
}

function revealStyle(index: number): CSSProperties {
  return { '--reveal-index': index } as CSSProperties;
}

/** Mini animated astronomical reticle tinted to the active project star */
function SpectralReticle({ color }: { color: string }) {
  return (
    <div
      aria-hidden="true"
      className="relative flex h-12 w-12 shrink-0 items-center justify-center"
    >
      <span
        className="absolute inset-0 rounded-full opacity-35"
        style={{
          background: `radial-gradient(circle, ${color}88 0%, transparent 72%)`,
        }}
      />
      <svg
        viewBox="0 0 48 48"
        fill="none"
        className="reticle-spin h-12 w-12"
      >
        <circle
          cx="24"
          cy="24"
          r="20"
          stroke={color}
          strokeOpacity="0.45"
          strokeWidth="0.9"
          strokeDasharray="5 4"
        />
        <circle
          cx="24"
          cy="24"
          r="13"
          stroke="#F0EEE9"
          strokeOpacity="0.22"
          strokeWidth="0.8"
          strokeDasharray="2 3"
        />
        <line x1="24" y1="1" x2="24" y2="7" stroke={color} strokeWidth="1" />
        <line x1="24" y1="41" x2="24" y2="47" stroke={color} strokeWidth="1" />
        <line x1="1" y1="24" x2="7" y2="24" stroke={color} strokeWidth="1" />
        <line x1="41" y1="24" x2="47" y2="24" stroke={color} strokeWidth="1" />
      </svg>
      <span
        className="absolute h-2 w-2 rounded-full bg-white"
        style={{
          boxShadow: `0 0 6px 1px #ffffff, 0 0 12px 2px ${color}`,
        }}
      />
    </div>
  );
}

export function ScanReport({
  project,
  projects,
  onNavigate,
  onClose,
}: ScanReportProps) {
  const panelRef = useRef<HTMLDivElement>(null);
  const closeButtonRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!project) return;

    closeButtonRef.current?.focus();

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.preventDefault();
        onClose();
        return;
      }

      if (event.key !== 'Tab' || !panelRef.current) return;

      const focusable = Array.from(
        panelRef.current.querySelectorAll<HTMLElement>(FOCUSABLE_SELECTOR),
      ).filter((el) => !el.hasAttribute('disabled') && el.tabIndex !== -1);

      if (focusable.length === 0) {
        event.preventDefault();
        return;
      }

      const first = focusable[0];
      const last = focusable[focusable.length - 1];
      const active = document.activeElement as HTMLElement | null;

      if (event.shiftKey) {
        if (!active || active === first || !panelRef.current.contains(active)) {
          event.preventDefault();
          last.focus();
        }
      } else if (
        !active ||
        active === last ||
        !panelRef.current.contains(active)
      ) {
        event.preventDefault();
        first.focus();
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [project, onClose]);

  if (!project) return null;

  const currentIdx = projects.findIndex((p) => p.id === project.id);
  const prevProject =
    projects.length > 1
      ? projects[(currentIdx - 1 + projects.length) % projects.length]
      : null;
  const nextProject =
    projects.length > 1
      ? projects[(currentIdx + 1) % projects.length]
      : null;

  const status = hasText(project.status) ? project.status : undefined;
  const role = hasText(project.role) ? project.role : undefined;
  const flightData = hasText(project.flightData) ? project.flightData : undefined;
  const stack = (project.stack ?? []).filter(hasText);
  const media =
    project.media && hasText(project.media.src) ? project.media : undefined;
  const links = (project.links ?? []).filter(
    (link) => hasText(link.href) && isSafeHref(link.href),
  );

  let step = 0;
  const nextReveal = () => revealStyle(step++);

  return (
    <div
      className="fixed inset-0 z-50 flex items-stretch justify-end bg-black/58 backdrop-blur-[2px] md:items-center md:bg-transparent md:bg-gradient-to-l md:from-black/84 md:via-black/32 md:to-transparent md:px-6 md:pt-16 md:pb-5 md:backdrop-blur-none lg:px-8"
      role="dialog"
      aria-modal="true"
      aria-labelledby="scan-report-title"
      aria-describedby="scan-report-pitch"
      onClick={onClose}
    >
      <div
        key={project.id}
        ref={panelRef}
        onClick={(event) => event.stopPropagation()}
        style={{
          boxShadow: `0 24px 80px rgba(0,0,0,0.85), 0 0 38px -18px ${project.accentHex}88`,
        }}
        className="dossier-chamfer relative flex h-[100dvh] w-full flex-col overflow-hidden border-0 bg-[#05060C]/94 text-[#F0EEE9] backdrop-blur-xl md:h-auto md:max-h-[calc(100svh-5.0rem)] md:w-[min(520px,43vw)] md:border md:border-[#7DD3D8]/32"
      >
        {/* Subtle spectral color bleed radiating along the top rim from the selected star */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-0 top-0 h-32 opacity-30"
          style={{
            background: `radial-gradient(ellipse 85% 90% at 20% 0%, ${project.accentHex} 0%, transparent 72%)`,
          }}
        />

        {/* Whisper-subtle micro-grid + horizontal scanline raster */}
        <div
          aria-hidden="true"
          className="scan-raster dossier-grid pointer-events-none absolute inset-0"
        />

        {/* Single calm horizontal telemetry scan sweep on open (disabled on reduced motion) */}
        <div
          aria-hidden="true"
          className="scan-sweep pointer-events-none absolute inset-x-0 top-0 h-px"
          style={{
            background: `linear-gradient(90deg, transparent 0%, ${project.accentHex}cc 50%, transparent 100%)`,
            boxShadow: `0 0 12px 1px ${project.accentHex}88`,
          }}
        />

        {/* Calibrated instrument corner brackets */}
        <span
          aria-hidden="true"
          className="pointer-events-none absolute top-0 left-0 hidden h-3.5 w-3.5 border-t border-l border-[#7DD3D8]/85 md:block"
        />
        <span
          aria-hidden="true"
          className="pointer-events-none absolute right-0 bottom-0 hidden h-3.5 w-3.5 border-r border-b border-[#7DD3D8]/85 md:block"
        />

        {/* Header: animated spectral reticle + title + category + close */}
        <header className="relative flex shrink-0 items-center justify-between gap-4 border-b border-[#7DD3D8]/22 px-6 pt-[max(1.25rem,env(safe-area-inset-top))] pb-4 sm:px-7">
          <div className="flex min-w-0 items-center gap-4">
            <SpectralReticle color={project.accentHex} />

            <div className="min-w-0">
              <div
                className="scan-line-reveal flex flex-wrap items-center gap-2"
                style={nextReveal()}
              >
                <span className="text-[11px] font-medium tabular-nums text-[#7DD3D8]">
                  Star {project.index}
                </span>
                {status && (
                  <span className="border border-[#D4A574]/50 px-1.5 py-0.5 text-[10px] font-medium text-[#D4A574]">
                    {status}
                  </span>
                )}
              </div>

              <h3
                id="scan-report-title"
                className="scan-line-reveal mt-0.5 truncate font-display text-2xl font-medium tracking-tight text-white"
                style={nextReveal()}
              >
                {project.title}
              </h3>

              <p
                className="scan-line-reveal mt-0.5 text-xs text-[#9CA3AF]"
                style={nextReveal()}
              >
                {project.category}
              </p>

              {role && (
                <p
                  className="scan-line-reveal mt-1 text-xs text-[#F0EEE9]/80"
                  style={nextReveal()}
                >
                  Role: {role}
                </p>
              )}
            </div>
          </div>

          <button
            ref={closeButtonRef}
            type="button"
            onClick={onClose}
            aria-label="Close scan report"
            className="flex h-9 w-9 shrink-0 touch-manipulation items-center justify-center border border-[#7DD3D8]/30 bg-black/40 text-[#9CA3AF] transition-colors duration-200 hover:border-[#7DD3D8] hover:text-white"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </header>

        {/* Scrollable sci-fi dossier body */}
        <div className="relative flex-1 overflow-y-auto overscroll-contain px-6 py-5 sm:px-7">
          <div className="space-y-5">
            {/* 2. Pitch with glowing vertical signal bar */}
            <p
              id="scan-report-pitch"
              className="scan-line-reveal border-l-2 pl-4 text-base leading-relaxed text-[#F0EEE9]"
              style={{
                ...nextReveal(),
                borderLeftColor: project.accentHex,
              }}
            >
              {project.pitch}
            </p>

            {/* 3. Mission inside subtle recessed telemetry well */}
            <section
              aria-labelledby="scan-mission-heading"
              className="scan-line-reveal relative border border-[#F0EEE9]/12 bg-white/[0.025] px-4 py-3.5"
              style={nextReveal()}
            >
              <span
                aria-hidden="true"
                className="pointer-events-none absolute -top-px -right-px h-2 w-2 border-t border-r border-[#D4A574]/65"
              />
              <h4
                id="scan-mission-heading"
                className="font-display text-xs font-medium text-[#D4A574]"
              >
                Mission
              </h4>
              <p className="mt-1.5 text-sm leading-relaxed text-[#C4C9D4]">
                {project.mission}
              </p>
            </section>

            {/* 4. Systems rendered as a connected subsystem node schematic */}
            <section
              aria-labelledby="scan-systems-heading"
              className="scan-line-reveal pt-1"
              style={nextReveal()}
            >
              <h4
                id="scan-systems-heading"
                className="font-display text-xs font-medium text-[#D4A574]"
              >
                Systems
              </h4>
              <ul className="relative mt-3 space-y-2.5 pl-4 text-sm leading-relaxed text-[#F0EEE9]/90 before:absolute before:top-2 before:bottom-2 before:left-[3px] before:w-px before:bg-gradient-to-b before:from-[#7DD3D8]/55 before:via-[#7DD3D8]/25 before:to-transparent">
                {project.systems.map((item) => (
                  <li key={item} className="relative">
                    <span
                      aria-hidden="true"
                      className="absolute -left-4 top-[0.52rem] h-[7px] w-[7px] rounded-full border border-black"
                      style={{
                        backgroundColor: project.accentHex,
                        boxShadow: `0 0 8px ${project.accentHex}aa`,
                      }}
                    />
                    <span className="block min-w-0 break-words">{item}</span>
                  </li>
                ))}
              </ul>
            </section>

            {/* 5. Flight data calibrated amber telemetry strip (omitted when unset) */}
            {flightData && (
              <section
                aria-labelledby="scan-flight-heading"
                className="scan-line-reveal border border-[#D4A574]/30 bg-[#D4A574]/[0.06] px-4 py-3"
                style={nextReveal()}
              >
                <h4
                  id="scan-flight-heading"
                  className="font-display text-xs font-medium text-[#D4A574]"
                >
                  Flight data
                </h4>
                <p className="mt-1.5 text-sm leading-relaxed text-[#F0EEE9]/92">
                  {flightData}
                </p>
              </section>
            )}

            {/* 6. Stack chamfered micro-plates (omitted when unset) */}
            {stack.length > 0 && (
              <section
                aria-labelledby="scan-stack-heading"
                className="scan-line-reveal border-t border-[#F0EEE9]/12 pt-4"
                style={nextReveal()}
              >
                <h4
                  id="scan-stack-heading"
                  className="font-display text-xs font-medium text-[#D4A574]"
                >
                  Stack
                </h4>
                <ul className="mt-2.5 flex flex-wrap gap-2">
                  {stack.map((tech) => (
                    <li
                      key={tech}
                      translate="no"
                      className="plate-chamfer border border-[#7DD3D8]/24 bg-[#7DD3D8]/[0.05] px-2.5 py-1 text-xs text-[#F0EEE9]/92 transition-colors duration-200 hover:border-[#7DD3D8]/60 hover:bg-[#7DD3D8]/[0.12]"
                    >
                      {tech}
                    </li>
                  ))}
                </ul>
              </section>
            )}

            {/* 7. Optional media capture */}
            {media && (
              <section
                aria-labelledby="scan-media-heading"
                className="scan-line-reveal border-t border-[#F0EEE9]/12 pt-4"
                style={nextReveal()}
              >
                <h4
                  id="scan-media-heading"
                  className="font-display text-xs font-medium text-[#D4A574]"
                >
                  Visual capture
                </h4>
                <div className="mt-2.5 overflow-hidden border border-[#7DD3D8]/22 bg-black">
                  {media.kind === 'video' ? (
                    <video
                      src={media.src}
                      poster={media.poster}
                      controls
                      muted
                      playsInline
                      aria-label={media.alt}
                      className="aspect-video w-full object-cover"
                    />
                  ) : (
                    <img
                      src={media.src}
                      alt={media.alt}
                      width={1280}
                      height={720}
                      loading="lazy"
                      className="aspect-video w-full object-cover"
                    />
                  )}
                </div>
              </section>
            )}

            {/* 8. Optional links bar */}
            {links.length > 0 && (
              <div
                className="scan-line-reveal flex flex-wrap items-center gap-x-6 gap-y-2 border-t border-[#7DD3D8]/20 pt-4"
                style={nextReveal()}
              >
                {links.map((link) => {
                  const external = isExternalHref(link.href);
                  const label = hasText(link.label)
                    ? link.label
                    : LINK_LABELS[link.kind];
                  return (
                    <a
                      key={`${link.kind}-${link.href}`}
                      href={link.href}
                      target={external ? '_blank' : undefined}
                      rel={external ? 'noopener noreferrer' : undefined}
                      className="touch-manipulation border-b border-[#7DD3D8]/75 pb-0.5 text-sm font-medium text-[#7DD3D8] transition-colors duration-200 hover:border-[#D4A574] hover:text-[#D4A574]"
                    >
                      {label}
                    </a>
                  );
                })}
              </div>
            )}
          </div>
        </div>

        {/* Interactive bottom star-jump rail (orbit directly between stars without closing) */}
        {prevProject && nextProject && (
          <footer className="relative flex shrink-0 items-center justify-between gap-3 border-t border-[#7DD3D8]/20 bg-black/45 px-6 pt-3 pb-[max(0.9rem,env(safe-area-inset-bottom))] text-xs sm:px-7">
            <button
              type="button"
              onClick={() => onNavigate(prevProject)}
              className="group flex touch-manipulation items-center gap-1.5 text-[#9CA3AF] transition-colors duration-200 hover:text-[#F0EEE9]"
            >
              <ChevronLeft className="h-3.5 w-3.5" aria-hidden="true" />
              <span className="truncate">{prevProject.title}</span>
            </button>

            <span className="shrink-0 tabular-nums text-[#7C8494]">
              {currentIdx + 1} / {projects.length}
            </span>

            <button
              type="button"
              onClick={() => onNavigate(nextProject)}
              className="group flex touch-manipulation items-center gap-1.5 text-[#9CA3AF] transition-colors duration-200 hover:text-[#F0EEE9]"
            >
              <span className="truncate">{nextProject.title}</span>
              <ChevronRight className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
          </footer>
        )}
      </div>
    </div>
  );
}
