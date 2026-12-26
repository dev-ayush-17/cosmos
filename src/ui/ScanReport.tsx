import { type CSSProperties, useEffect, useRef } from 'react';
import { X } from 'lucide-react';
import type { Project, ProjectLink } from '../data/portfolio';

export interface ScanReportProps {
  project: Project | null;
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

export function ScanReport({ project, onClose }: ScanReportProps) {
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
      className="fixed inset-0 z-50 flex items-stretch justify-end bg-black/55 backdrop-blur-[2px] md:items-center md:bg-transparent md:bg-gradient-to-l md:from-black/82 md:via-black/28 md:to-transparent md:backdrop-blur-none md:px-6 md:pt-16 md:pb-5 lg:px-8"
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
        className="relative flex h-[100dvh] w-full flex-col border-0 bg-[#06070A]/94 text-[#F0EEE9] backdrop-blur-md md:h-auto md:max-h-[calc(100svh-5.2rem)] md:w-[min(500px,42vw)] md:border md:border-[#7DD3D8]/25"
      >
        {/* Calibrated 12px L-corner instrument brackets */}
        <span
          aria-hidden="true"
          className="pointer-events-none absolute -top-px -left-px hidden h-3 w-3 border-t border-l border-[#7DD3D8]/70 md:block"
        />
        <span
          aria-hidden="true"
          className="pointer-events-none absolute -top-px -right-px hidden h-3 w-3 border-t border-r border-[#7DD3D8]/70 md:block"
        />
        <span
          aria-hidden="true"
          className="pointer-events-none absolute -bottom-px -left-px hidden h-3 w-3 border-b border-l border-[#7DD3D8]/70 md:block"
        />
        <span
          aria-hidden="true"
          className="pointer-events-none absolute -right-px -bottom-px hidden h-3 w-3 border-r border-b border-[#7DD3D8]/70 md:block"
        />

        {/* Whisper-subtle horizontal raster texture */}
        <div
          aria-hidden="true"
          className="scan-raster pointer-events-none absolute inset-0"
        />

        {/* Header: Name, category, optional status, optional role */}
        <header className="relative flex shrink-0 items-start justify-between gap-4 border-b border-[#7DD3D8]/18 px-6 pt-[max(1.25rem,env(safe-area-inset-top))] pb-5 sm:px-7">
          <div className="min-w-0">
            <div
              className="scan-line-reveal flex flex-wrap items-center gap-2.5"
              style={nextReveal()}
            >
              <span
                aria-hidden="true"
                className="h-2 w-2 shrink-0 rounded-full"
                style={{ backgroundColor: project.accentHex }}
              />
              <span className="text-xs tabular-nums text-[#9CA3AF]">
                {project.index}
              </span>
              {status && (
                <span className="border border-[#D4A574]/45 px-2 py-0.5 text-[11px] font-medium text-[#D4A574]">
                  {status}
                </span>
              )}
            </div>

            <h3
              id="scan-report-title"
              className="scan-line-reveal mt-2 font-display text-2xl font-medium tracking-tight text-[#F0EEE9] text-balance"
              style={nextReveal()}
            >
              {project.title}
            </h3>

            <p
              className="scan-line-reveal mt-1 text-xs text-[#9CA3AF]"
              style={nextReveal()}
            >
              {project.category}
            </p>

            {role && (
              <p
                className="scan-line-reveal mt-1.5 text-xs text-[#F0EEE9]/80"
                style={nextReveal()}
              >
                Role: {role}
              </p>
            )}
          </div>

          <button
            ref={closeButtonRef}
            type="button"
            onClick={onClose}
            aria-label="Close scan report"
            className="flex h-9 w-9 shrink-0 touch-manipulation items-center justify-center border border-[#7DD3D8]/25 text-[#9CA3AF] transition-colors duration-200 hover:border-[#7DD3D8]/70 hover:text-[#F0EEE9]"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </header>

        {/* Scrollable dossier body */}
        <div className="relative flex-1 overflow-y-auto overscroll-contain px-6 py-6 sm:px-7">
          <div className="space-y-6">
            {/* 2. One-line pitch */}
            <p
              id="scan-report-pitch"
              className="scan-line-reveal text-base leading-relaxed text-[#F0EEE9]"
              style={nextReveal()}
            >
              {project.pitch}
            </p>

            {/* 3. Mission (the problem) */}
            <section
              aria-labelledby="scan-mission-heading"
              className="scan-line-reveal border-t border-[#F0EEE9]/10 pt-5"
              style={nextReveal()}
            >
              <h4
                id="scan-mission-heading"
                className="font-display text-xs font-medium text-[#D4A574]"
              >
                Mission
              </h4>
              <p className="mt-2 text-sm leading-relaxed text-[#9CA3AF]">
                {project.mission}
              </p>
            </section>

            {/* 4. Systems (what was built) */}
            <section
              aria-labelledby="scan-systems-heading"
              className="scan-line-reveal border-t border-[#F0EEE9]/10 pt-5"
              style={nextReveal()}
            >
              <h4
                id="scan-systems-heading"
                className="font-display text-xs font-medium text-[#D4A574]"
              >
                Systems
              </h4>
              <ul className="mt-2.5 space-y-2 text-sm leading-relaxed text-[#F0EEE9]/88">
                {project.systems.map((item) => (
                  <li key={item} className="flex gap-3">
                    <span
                      aria-hidden="true"
                      className="mt-2 h-1 w-1 shrink-0 rounded-full bg-[#7DD3D8]/75"
                    />
                    <span className="min-w-0 break-words">{item}</span>
                  </li>
                ))}
              </ul>
            </section>

            {/* 5. Flight data (optional) */}
            {flightData && (
              <section
                aria-labelledby="scan-flight-heading"
                className="scan-line-reveal border-l-2 border-[#D4A574] pl-4"
                style={nextReveal()}
              >
                <h4
                  id="scan-flight-heading"
                  className="font-display text-xs font-medium text-[#D4A574]"
                >
                  Flight data
                </h4>
                <p className="mt-1.5 text-sm leading-relaxed text-[#F0EEE9]/90">
                  {flightData}
                </p>
              </section>
            )}

            {/* 6. Stack (optional) */}
            {stack.length > 0 && (
              <section
                aria-labelledby="scan-stack-heading"
                className="scan-line-reveal border-t border-[#F0EEE9]/10 pt-5"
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
                      className="border border-[#F0EEE9]/16 px-2.5 py-1 text-xs text-[#F0EEE9]/88"
                    >
                      {tech}
                    </li>
                  ))}
                </ul>
              </section>
            )}

            {/* 7. Media (optional) */}
            {media && (
              <section
                aria-labelledby="scan-media-heading"
                className="scan-line-reveal border-t border-[#F0EEE9]/10 pt-5"
                style={nextReveal()}
              >
                <h4
                  id="scan-media-heading"
                  className="font-display text-xs font-medium text-[#D4A574]"
                >
                  Visual capture
                </h4>
                <div className="mt-3 overflow-hidden border border-[#7DD3D8]/18 bg-black">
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
          </div>
        </div>

        {/* 8. Links bar (optional) */}
        {links.length > 0 && (
          <footer
            className="scan-line-reveal relative flex shrink-0 flex-wrap items-center gap-x-6 gap-y-3 border-t border-[#7DD3D8]/18 px-6 pt-4 pb-[max(1.25rem,env(safe-area-inset-bottom))] sm:px-7"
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
                  className="touch-manipulation border-b border-[#7DD3D8]/70 pb-0.5 text-sm font-medium text-[#7DD3D8] transition-colors duration-200 hover:border-[#D4A574] hover:text-[#D4A574]"
                >
                  {label}
                </a>
              );
            })}
          </footer>
        )}
      </div>
    </div>
  );
}
