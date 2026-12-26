import {
  lazy,
  Suspense,
  useCallback,
  useEffect,
  useRef,
  useState,
} from 'react';
import {
  ArrowRight,
  ArrowUpRight,
  ChevronLeft,
  ChevronRight,
  Compass,
} from 'lucide-react';
import {
  FLIGHT_LOG_ENTRIES,
  FLIGHT_LOG_USING_SAMPLE_DATA,
  WAYPOINT_META,
  type FlightLogEntry,
  type WaypointType,
} from '../data/flightLog';
import { FlightLogTimeline } from './FlightLogTimeline';

const FlightLogScene = lazy(() => import('../scene/FlightLogScene'));

const WAYPOINT_MAX_T = 0.86;
const NEXT_DEST_THRESHOLD = 0.91;

export interface FlightLogSectionProps {
  quickView: boolean;
}

function getInitialReducedMotion(): boolean {
  if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') {
    return false;
  }
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

function getInitialIsMobile(): boolean {
  if (typeof window === 'undefined') return false;
  return window.innerWidth < 1024;
}

function WaypointBadgeIcon({
  type,
  color,
}: {
  type: WaypointType;
  color: string;
}) {
  if (type === 'education') {
    return (
      <svg aria-hidden="true" viewBox="0 0 20 20" className="h-3.5 w-3.5 shrink-0">
        <ellipse
          cx="10"
          cy="10"
          rx="8.5"
          ry="3.1"
          transform="rotate(-22 10 10)"
          fill="none"
          stroke={color}
          strokeWidth="1.25"
        />
        <circle cx="10" cy="10" r="3.6" fill={color} />
      </svg>
    );
  }
  if (type === 'work') {
    return (
      <svg aria-hidden="true" viewBox="0 0 20 20" className="h-3.5 w-3.5 shrink-0">
        <rect x="2" y="7" width="4.5" height="6" rx="0.6" fill={color} opacity="0.7" />
        <rect x="13.5" y="7" width="4.5" height="6" rx="0.6" fill={color} opacity="0.7" />
        <line x1="6.5" y1="10" x2="13.5" y2="10" stroke={color} strokeWidth="1.4" />
        <circle cx="10" cy="10" r="2.2" fill={color} />
      </svg>
    );
  }
  if (type === 'project') {
    return (
      <svg aria-hidden="true" viewBox="0 0 20 20" className="h-3.5 w-3.5 shrink-0">
        <path
          d="M10 2.5C12.2 5.2 13 8.2 13 11.2L10 14L7 11.2C7 8.2 7.8 5.2 10 2.5Z"
          fill={color}
        />
        <path d="M8.5 14.5L10 18L11.5 14.5" fill={color} opacity="0.75" />
      </svg>
    );
  }
  return (
    <svg aria-hidden="true" viewBox="0 0 20 20" className="h-3.5 w-3.5 shrink-0">
      <path
        d="M10 2L11.8 8.2L18 10L11.8 11.8L10 18L8.2 11.8L2 10L8.2 8.2L10 2Z"
        fill={color}
      />
    </svg>
  );
}

/** Crisp HUD telemetry card displayed alongside the active waypoint */
function HudLogCard({
  entry,
  index,
  total,
  isCurrent,
}: {
  entry: FlightLogEntry;
  index: number;
  total: number;
  isCurrent: boolean;
}) {
  const meta = WAYPOINT_META[entry.type];
  const orderLabel = String(index + 1).padStart(2, '0');
  const totalLabel = String(total).padStart(2, '0');

  return (
    <article
      key={entry.id}
      aria-live="polite"
      className="dossier-chamfer dossier-grid scan-line-reveal relative w-full border bg-[#060910]/86 p-5 backdrop-blur-xl sm:p-6"
      style={{
        borderColor: `${meta.accentHex}4D`,
        boxShadow: `0 22px 54px rgba(0,0,0,0.68), inset 0 1px 0 rgba(255,255,255,0.09), 0 0 38px -18px ${meta.accentHex}`,
      }}
    >
      {/* Top spectral accent hairline */}
      <span
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 top-0 h-px"
        style={{
          background: `linear-gradient(90deg, transparent 0%, ${meta.accentHex}CC 45%, transparent 100%)`,
        }}
      />

      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-2 text-[11px] font-mono">
          <span className="tabular-nums text-[#9CA3AF]">
            {orderLabel} / {totalLabel}
          </span>
          <span className="text-[#4B5563]">·</span>
          <span className="text-[#D4D8E0]">{entry.date}</span>
        </div>

        <div className="flex items-center gap-2">
          {isCurrent && (
            <span className="rounded-full border border-[#7DD3D8]/50 bg-[#7DD3D8]/14 px-2.5 py-0.5 font-mono text-[9.5px] uppercase tracking-[0.08em] text-[#9CE3E7]">
              Current position
            </span>
          )}
          {entry.isSample && (
            <span className="rounded-full border border-[#D4A574]/40 bg-[#D4A574]/10 px-2 py-0.5 font-mono text-[9.5px] uppercase tracking-[0.08em] text-[#E8C59B]">
              Sample
            </span>
          )}
        </div>
      </div>

      {/* Type cue: icon + text label so colour is never the only cue */}
      <div className="mt-3 flex items-center gap-2">
        <span
          className="inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 font-mono text-[10px] uppercase tracking-[0.06em]"
          style={{
            borderColor: `${meta.accentHex}55`,
            color: meta.rimHex,
            backgroundColor: `${meta.coreHex}52`,
          }}
        >
          <WaypointBadgeIcon type={entry.type} color={meta.accentHex} />
          {meta.label}
        </span>
        <span className="hidden font-mono text-[10px] text-[#7C8494] sm:inline">
          {meta.shapeLabel}
        </span>
      </div>

      <h3 className="mt-3 font-display text-lg font-medium tracking-tight text-[#F0EEE9] sm:text-2xl">
        {entry.title}
      </h3>
      <p className="mt-0.5 text-xs text-[#C4C9D4] sm:text-sm">
        {entry.organisation}
      </p>

      <p className="mt-3 line-clamp-2 text-xs leading-relaxed text-[#9CA3AF] sm:text-sm">
        {entry.summary}
      </p>

      <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap gap-1.5">
          {entry.skills.map((skill) => (
            <span
              key={skill}
              className="rounded-full border border-[#F0EEE9]/14 bg-black/55 px-2.5 py-0.5 font-mono text-[10px] text-[#D1D5DB]"
            >
              {skill}
            </span>
          ))}
        </div>

        {entry.link && (
          <a
            href={entry.link.href}
            className="inline-flex shrink-0 items-center gap-1 text-xs font-medium text-[#7DD3D8] transition-colors hover:text-[#D4A574]"
          >
            {entry.link.label}
            <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
          </a>
        )}
      </div>
    </article>
  );
}

/** Ending card shown past the final waypoint along the dashed future path */
function NextDestinationCard({ onReturn }: { onReturn: () => void }) {
  return (
    <article
      aria-live="polite"
      className="dossier-chamfer scan-line-reveal relative w-full border border-dashed border-[#7DD3D8]/50 bg-[#050910]/88 p-6 backdrop-blur-xl sm:p-7"
      style={{
        boxShadow:
          '0 22px 54px rgba(0,0,0,0.7), 0 0 42px -18px rgba(125,211,216,0.5)',
      }}
    >
      <p className="inline-flex items-center gap-2 font-mono text-[10.5px] uppercase tracking-[0.1em] text-[#7DD3D8]">
        <Compass className="h-3.5 w-3.5" aria-hidden="true" />
        Next destination
      </p>
      <h3 className="mt-3 font-display text-xl font-medium tracking-tight text-[#F0EEE9] sm:text-2xl">
        Where the trajectory heads next.
      </h3>
      <p className="mt-2.5 text-xs leading-relaxed text-[#9CA3AF] sm:text-sm">
        The dashed vector stays open for meaningful engineering roles, research
        collaborations, and thoughtful interactive builds.
      </p>

      <div className="mt-5 flex flex-wrap items-center gap-4">
        <a
          href="#contact"
          className="inline-flex items-center gap-2 rounded-md bg-[#F0EEE9] px-4 py-2 text-xs font-medium text-black transition-colors hover:bg-[#7DD3D8]"
        >
          Head to contact
          <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
        </a>
        <button
          type="button"
          onClick={onReturn}
          className="cursor-pointer border-b border-[#F0EEE9]/30 pb-0.5 text-xs text-[#B5BAC4] transition-colors hover:border-[#7DD3D8] hover:text-[#F0EEE9]"
        >
          Back to current position
        </button>
      </div>
    </article>
  );
}

export function FlightLogSection({ quickView }: FlightLogSectionProps) {
  const entries = FLIGHT_LOG_ENTRIES;
  const total = entries.length;
  const sectionRef = useRef<HTMLElement>(null);
  const progressRef = useRef(0);

  const [reducedMotion, setReducedMotion] = useState(getInitialReducedMotion);
  const [sceneUnavailable, setSceneUnavailable] = useState(false);
  const [isMobile, setIsMobile] = useState(getInitialIsMobile);
  const [activeIndex, setActiveIndex] = useState(0);
  const [showNextDest, setShowNextDest] = useState(false);

  const useFallback = quickView || reducedMotion || sceneUnavailable;

  useEffect(() => {
    if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') {
      return;
    }
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
    const onChange = (e: MediaQueryListEvent) => setReducedMotion(e.matches);
    mq.addEventListener('change', onChange);
    return () => mq.removeEventListener('change', onChange);
  }, []);

  useEffect(() => {
    const onResize = () => setIsMobile(window.innerWidth < 1024);
    window.addEventListener('resize', onResize, { passive: true });
    return () => window.removeEventListener('resize', onResize);
  }, []);

  // Scroll-driven progress (no scroll trapping, no per-frame React state updates)
  useEffect(() => {
    if (useFallback) return;

    let rafId = 0;
    const updateProgress = () => {
      const el = sectionRef.current;
      if (!el) return;
      const rect = el.getBoundingClientRect();
      const scrollable = Math.max(1, el.offsetHeight - window.innerHeight);
      const raw = Math.max(0, Math.min(1, -rect.top / scrollable));
      progressRef.current = raw;

      const atNext = raw >= NEXT_DEST_THRESHOLD;
      setShowNextDest((prev) => (prev === atNext ? prev : atNext));

      const normalized = Math.min(1, raw / WAYPOINT_MAX_T);
      const nearest = Math.round(normalized * Math.max(0, total - 1));
      setActiveIndex((prev) => (prev === nearest ? prev : nearest));
    };

    const onScroll = () => {
      cancelAnimationFrame(rafId);
      rafId = requestAnimationFrame(updateProgress);
    };

    updateProgress();
    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', onScroll, { passive: true });
    return () => {
      cancelAnimationFrame(rafId);
      window.removeEventListener('scroll', onScroll);
      window.removeEventListener('resize', onScroll);
    };
  }, [useFallback, total]);

  const scrollToTarget = useCallback((normalizedProgress: number) => {
    const el = sectionRef.current;
    if (!el) return;
    const sectionTop = window.scrollY + el.getBoundingClientRect().top;
    const scrollable = Math.max(1, el.offsetHeight - window.innerHeight);
    const targetY = sectionTop + normalizedProgress * scrollable;
    window.scrollTo({ top: targetY, behavior: 'smooth' });
  }, []);

  const handleSelectEntry = useCallback(
    (index: number) => {
      const clamped = Math.max(0, Math.min(total - 1, index));
      const frac = total > 1 ? clamped / (total - 1) : 0;
      scrollToTarget(frac * WAYPOINT_MAX_T);
    },
    [total, scrollToTarget],
  );

  const handleRailKeyDown = useCallback(
    (event: React.KeyboardEvent, index: number) => {
      if (event.key === 'ArrowDown' || event.key === 'ArrowRight') {
        event.preventDefault();
        handleSelectEntry(Math.min(total - 1, index + 1));
      } else if (event.key === 'ArrowUp' || event.key === 'ArrowLeft') {
        event.preventDefault();
        handleSelectEntry(Math.max(0, index - 1));
      } else if (event.key === 'Home') {
        event.preventDefault();
        handleSelectEntry(0);
      } else if (event.key === 'End') {
        event.preventDefault();
        handleSelectEntry(total - 1);
      }
    },
    [handleSelectEntry, total],
  );

  const handleUnavailable = useCallback((unavailable: boolean) => {
    setSceneUnavailable(unavailable);
  }, []);

  if (useFallback) {
    return (
      <section
        id="flight-log"
        className="relative w-full border-t border-[#F0EEE9]/12 bg-black"
        aria-labelledby="flight-log-heading"
      >
        <FlightLogTimeline entries={entries} />
      </section>
    );
  }

  const activeEntry = entries[activeIndex] ?? entries[0];
  const isCurrentWaypoint = activeIndex === total - 1;
  // Scroll height gives comfortable breathing room for every waypoint + future extension
  const sectionHeightVh = Math.max(360, (total + 1.4) * 72);

  return (
    <section
      ref={sectionRef}
      id="flight-log"
      className="relative w-full border-t border-[#F0EEE9]/12 bg-black"
      style={{ height: `${sectionHeightVh}svh` }}
      aria-labelledby="flight-log-heading"
    >
      {/* Sticky full-viewport orbital stage (native document scroll, zero trapping) */}
      <div className="sticky top-0 h-[100svh] w-full overflow-hidden bg-black">
        {/* 3D Helical Trajectory Canvas */}
        <Suspense
          fallback={
            <div className="flex h-full w-full items-center justify-center bg-black text-xs text-[#7C8494]">
              Plotting flight trajectory…
            </div>
          }
        >
          <FlightLogScene
            entries={entries}
            progressRef={progressRef}
            activeIndex={activeIndex}
            isMobile={isMobile}
            onSelectEntry={handleSelectEntry}
            onUnavailable={handleUnavailable}
          />
        </Suspense>

        {/* Subtle vertical dissolves into #000000 */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-0 top-0 h-28 bg-gradient-to-b from-black/92 to-transparent"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-0 bottom-0 h-32 bg-gradient-to-t from-black/95 via-black/45 to-transparent"
        />

        {/* Subtle right-side reading scrim on desktop */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-y-0 right-0 hidden w-[48%] bg-gradient-to-l from-black/72 via-black/32 to-transparent lg:block"
        />

        {/* Quiet top-left editorial heading */}
        <div className="pointer-events-none absolute inset-x-0 top-0 mx-auto max-w-6xl px-5 pt-20 sm:px-8 sm:pt-24">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div>
              <h2
                id="flight-log-heading"
                className="font-display text-2xl font-medium tracking-tight text-[#F0EEE9] sm:text-3xl"
                style={{ textShadow: '0 2px 18px rgba(0,0,0,0.92)' }}
              >
                Flight Log
              </h2>
              <p
                className="mt-1 text-xs italic text-[#B5BAC4] sm:text-sm"
                style={{ textShadow: '0 1px 12px rgba(0,0,0,0.95)' }}
              >
                The trajectory so far.
              </p>
            </div>

            {FLIGHT_LOG_USING_SAMPLE_DATA && (
              <span className="rounded-full border border-[#D4A574]/35 bg-black/70 px-3 py-1 font-mono text-[10px] uppercase tracking-[0.08em] text-[#E8C59B] backdrop-blur-md">
                Sample data · edit src/data/flightLog.ts
              </span>
            )}
          </div>
        </div>

        {/* Desktop Left Side Rail — ordered top -> bottom (NIT Patna -> CIL-iMIN Hackathon -> Next) */}
        <nav
          aria-label="Flight log waypoints"
          className="absolute top-1/2 left-5 z-20 hidden -translate-y-1/2 flex-col gap-3 lg:flex xl:left-10"
        >
          {entries.map((entry, idx) => {
            const meta = WAYPOINT_META[entry.type];
            const isSelected = !showNextDest && idx === activeIndex;
            return (
              <button
                key={entry.id}
                type="button"
                aria-current={isSelected ? 'step' : undefined}
                aria-label={`${entry.date}: ${entry.title} (${meta.label})`}
                onClick={() => handleSelectEntry(idx)}
                onKeyDown={(e) => handleRailKeyDown(e, idx)}
                className="group flex cursor-pointer items-center gap-3 text-left transition-opacity"
              >
                <span
                  className="flex h-3 w-3 shrink-0 items-center justify-center rounded-full border transition-all duration-200"
                  style={{
                    borderColor: isSelected ? meta.accentHex : 'rgba(240,238,233,0.28)',
                    backgroundColor: isSelected ? meta.accentHex : 'rgba(0,0,0,0.7)',
                    boxShadow: isSelected ? `0 0 12px ${meta.accentHex}` : 'none',
                  }}
                />
                <span
                  className={`font-mono text-[10.5px] tabular-nums transition-colors ${
                    isSelected
                      ? 'text-[#F0EEE9]'
                      : 'text-[#7C8494] group-hover:text-[#D1D5DB]'
                  }`}
                >
                  {entry.year}
                </span>
              </button>
            );
          })}

          {/* Next destination node at top of rail */}
          <button
            type="button"
            aria-current={showNextDest ? 'step' : undefined}
            aria-label="Next destination"
            onClick={() => scrollToTarget(0.98)}
            className="group flex cursor-pointer items-center gap-3 text-left"
          >
            <span
              className={`h-3 w-3 shrink-0 rounded-full border border-dashed transition-all ${
                showNextDest
                  ? 'border-[#7DD3D8] bg-[#7DD3D8]/30 shadow-[0_0_12px_rgba(125,211,216,0.7)]'
                  : 'border-[#7DD3D8]/45 bg-black/70 group-hover:border-[#7DD3D8]'
              }`}
            />
            <span
              className={`font-mono text-[10px] uppercase tracking-[0.06em] transition-colors ${
                showNextDest
                  ? 'text-[#7DD3D8]'
                  : 'text-[#7C8494] group-hover:text-[#7DD3D8]'
              }`}
            >
              Next
            </span>
          </button>
        </nav>

        {/* Desktop Right Side HUD Log Card */}
        <div className="absolute top-1/2 right-8 z-20 hidden w-full max-w-md -translate-y-1/2 lg:block xl:right-16">
          {showNextDest ? (
            <NextDestinationCard onReturn={() => handleSelectEntry(total - 1)} />
          ) : (
            <HudLogCard
              entry={activeEntry}
              index={activeIndex}
              total={total}
              isCurrent={isCurrentWaypoint}
            />
          )}

          {/* Subtle scroll hint below card */}
          {!showNextDest && (
            <p className="mt-3.5 text-right font-mono text-[10px] tracking-[0.06em] text-[#7C8494]">
              Scroll down to follow the trajectory · Arrow keys to jump
            </p>
          )}
        </div>

        {/* Mobile Docked Bottom HUD Card + Previous / Next controls */}
        <div className="absolute inset-x-0 bottom-0 z-20 px-4 pb-5 lg:hidden">
          {showNextDest ? (
            <NextDestinationCard onReturn={() => handleSelectEntry(total - 1)} />
          ) : (
            <HudLogCard
              entry={activeEntry}
              index={activeIndex}
              total={total}
              isCurrent={isCurrentWaypoint}
            />
          )}

          <div className="mt-2.5 flex items-center justify-between gap-3">
            <button
              type="button"
              disabled={!showNextDest && activeIndex === 0}
              onClick={() =>
                showNextDest
                  ? handleSelectEntry(total - 1)
                  : handleSelectEntry(activeIndex - 1)
              }
              className="inline-flex items-center gap-1.5 rounded-full border border-[#F0EEE9]/18 bg-black/75 px-3.5 py-1.5 text-xs text-[#E5E7EB] backdrop-blur-md transition-colors hover:border-[#7DD3D8] disabled:opacity-35"
            >
              <ChevronLeft className="h-3.5 w-3.5" aria-hidden="true" />
              Previous
            </button>

            <span className="font-mono text-[10.5px] tabular-nums text-[#9CA3AF]">
              {showNextDest
                ? 'Next'
                : `${String(activeIndex + 1).padStart(2, '0')} / ${String(total).padStart(2, '0')}`}
            </span>

            <button
              type="button"
              disabled={showNextDest}
              onClick={() =>
                activeIndex === total - 1
                  ? scrollToTarget(0.98)
                  : handleSelectEntry(activeIndex + 1)
              }
              className="inline-flex items-center gap-1.5 rounded-full border border-[#F0EEE9]/18 bg-black/75 px-3.5 py-1.5 text-xs text-[#E5E7EB] backdrop-blur-md transition-colors hover:border-[#7DD3D8] disabled:opacity-35"
            >
              {activeIndex === total - 1 && !showNextDest ? 'Next dest.' : 'Next'}
              <ChevronRight className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
          </div>
        </div>
      </div>
    </section>
  );
}
