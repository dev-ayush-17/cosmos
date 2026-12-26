import { type KeyboardEvent, useRef } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import type { Project } from '../data/portfolio';

export interface SpiralArmOverlayProps {
  projects: Project[];
  activeIndex: number;
  selectedProjectId: string | null;
  onChangeActiveIndex: (index: number) => void;
  onInspectProject: (project: Project, trigger: HTMLButtonElement | null) => void;
  sceneUnavailable: boolean;
}

export function SpiralArmOverlay({
  projects,
  activeIndex,
  selectedProjectId,
  onChangeActiveIndex,
  onInspectProject,
  sceneUnavailable,
}: SpiralArmOverlayProps) {
  const stationRefs = useRef<Array<HTMLButtonElement | null>>([]);

  if (projects.length === 0) return null;

  const safeIndex = Math.min(Math.max(activeIndex, 0), projects.length - 1);
  const activeProject = projects[safeIndex];
  const isObscured = selectedProjectId !== null;
  const interactiveTabIndex = isObscured ? -1 : undefined;

  const handleStationKeyDown = (
    event: KeyboardEvent<HTMLButtonElement>,
    index: number,
  ) => {
    let nextIndex: number | null = null;
    if (event.key === 'ArrowDown') {
      nextIndex = (index + 1) % projects.length;
    } else if (event.key === 'ArrowUp') {
      nextIndex = (index - 1 + projects.length) % projects.length;
    } else if (event.key === 'Home') {
      nextIndex = 0;
    } else if (event.key === 'End') {
      nextIndex = projects.length - 1;
    }

    if (nextIndex !== null) {
      event.preventDefault();
      onChangeActiveIndex(nextIndex);
      stationRefs.current[nextIndex]?.focus();
    }
  };

  const handlePrev = () => {
    onChangeActiveIndex((safeIndex - 1 + projects.length) % projects.length);
  };

  const handleNext = () => {
    onChangeActiveIndex((safeIndex + 1) % projects.length);
  };

  return (
    <div
      aria-hidden={isObscured}
      className={`pointer-events-none absolute inset-0 z-20 flex flex-col justify-between transition-opacity duration-300 ease-out ${
        isObscured ? 'opacity-0' : 'opacity-100'
      }`}
    >
      {/* Subtle left edge scrim for desktop text contrast without flattening the starfield */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-y-0 left-0 hidden w-[min(46vw,520px)] bg-gradient-to-r from-black/90 via-black/58 to-transparent md:block"
      />
      {/* Subtle top scrim on mobile so title and counter stay crisp over background planets */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 top-0 h-36 bg-gradient-to-b from-black/92 via-black/62 to-transparent md:hidden"
      />

      {/* Unified responsive column (single semantic h2 across desktop & mobile) */}
      <div className="relative flex w-full flex-col px-5 pt-[5.9rem] md:h-full md:max-w-[390px] md:justify-center md:px-8 md:py-12 lg:px-10">
        <div className={isObscured ? 'pointer-events-none' : 'pointer-events-auto'}>
          <div className="flex items-baseline justify-between gap-4 md:block">
            <h2
              id="spiral-arm-heading"
              className="font-display text-xl font-medium tracking-tight text-[#F0EEE9] text-balance md:text-3xl"
            >
              Spiral arm
            </h2>
            <span
              aria-live="polite"
              className="text-xs tabular-nums text-[#F0EEE9]/80 md:hidden"
            >
              {safeIndex + 1} / {projects.length}
            </span>
          </div>
          <p className="mt-2 hidden text-sm leading-relaxed text-[#9CA3AF] md:block">
            Five systems along the outer arc.
          </p>
          {sceneUnavailable && (
            <p className="mt-2 hidden text-xs leading-relaxed text-[#D4A574] md:block">
              WebGL preview is unavailable; browse the systems below.
            </p>
          )}

          <div className="hidden md:block">

          <ol
            aria-label="Project systems"
            className="mt-8 border-t border-[#F0EEE9]/12"
          >
            {projects.map((project, index) => {
              const isActive = index === safeIndex;
              return (
                <li
                  key={project.id}
                  className="border-b border-[#F0EEE9]/10"
                >
                  <button
                    ref={(el) => {
                      stationRefs.current[index] = el;
                    }}
                    type="button"
                    aria-current={isActive ? 'true' : undefined}
                    tabIndex={interactiveTabIndex}
                    onClick={() => onChangeActiveIndex(index)}
                    onKeyDown={(event) => handleStationKeyDown(event, index)}
                    style={{
                      borderLeftColor: isActive ? project.accentHex : 'transparent',
                    }}
                    className={`group flex w-full touch-manipulation items-center gap-3 border-l-2 py-2.5 pl-3 pr-2 text-left transition-colors duration-200 ${
                      isActive
                        ? 'bg-[#F0EEE9]/[0.04] text-[#F0EEE9]'
                        : 'text-[#9CA3AF] hover:bg-[#F0EEE9]/[0.02] hover:text-[#F0EEE9]/90'
                    }`}
                  >
                    <span
                      aria-hidden="true"
                      className="h-2 w-2 shrink-0 rounded-full transition-transform duration-200 group-hover:scale-110"
                      style={{
                        backgroundColor: project.accentHex,
                        opacity: isActive ? 1 : 0.55,
                      }}
                    />
                    <span className="shrink-0 text-xs tabular-nums text-[#9CA3AF]">
                      {project.index}
                    </span>
                    <span className="min-w-0 flex-1 truncate font-display text-sm font-medium">
                      {project.title}
                    </span>
                  </button>
                </li>
              );
            })}
          </ol>

          <div
            aria-live="polite"
            className="mt-7 min-h-[156px]"
          >
            <p className="text-xs text-[#9CA3AF]">
              {activeProject.category}
            </p>
            <p className="mt-2 text-sm leading-relaxed text-[#F0EEE9]">
              {activeProject.pitch}
            </p>
            <p className="mt-2 text-xs leading-relaxed text-[#9CA3AF]/90">
              {activeProject.planetDescription}
            </p>
            <button
              type="button"
              data-inspect-trigger="true"
              tabIndex={interactiveTabIndex}
              onClick={(event) =>
                onInspectProject(activeProject, event.currentTarget)
              }
              className="mt-5 inline-flex touch-manipulation items-center border-b border-[#7DD3D8]/70 pb-1 text-sm font-medium text-[#7DD3D8] transition-colors duration-200 hover:border-[#D4A574] hover:text-[#D4A574]"
            >
              Inspect system
            </button>
          </div>
          </div>
        </div>
      </div>

      {/* Desktop bottom-right quiet navigation hint */}
      <p
        aria-hidden="true"
        className="pointer-events-none absolute right-8 bottom-7 hidden text-xs text-[#9CA3AF]/75 motion-reduce:hidden md:[@media(hover:hover)_and_(pointer:fine)]:block"
      >
        Scroll or choose a system
      </p>

      {/* Mobile: bottom readout bar with Previous / Next icon controls */}
      <div
        className={`relative border-t border-[#F0EEE9]/12 bg-gradient-to-t from-black/95 via-black/88 to-black/65 px-5 pt-4 pb-[max(1.25rem,env(safe-area-inset-bottom))] backdrop-blur-sm md:hidden ${
          isObscured ? 'pointer-events-none' : 'pointer-events-auto'
        }`}
      >
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0 flex-1" aria-live="polite">
            <div className="flex items-center gap-2">
              <span
                aria-hidden="true"
                className="h-2 w-2 shrink-0 rounded-full"
                style={{ backgroundColor: activeProject.accentHex }}
              />
              <span className="text-xs tabular-nums text-[#9CA3AF]">
                {activeProject.index}
              </span>
              <span className="min-w-0 truncate font-display text-base font-medium text-[#F0EEE9]">
                {activeProject.title}
              </span>
            </div>
            <p className="mt-1.5 line-clamp-2 text-sm leading-snug text-[#9CA3AF]">
              {activeProject.pitch}
            </p>
          </div>

          <div className="flex shrink-0 items-center gap-1.5">
            <button
              type="button"
              tabIndex={interactiveTabIndex}
              onClick={handlePrev}
              aria-label="Previous system"
              className="flex h-9 w-9 touch-manipulation items-center justify-center border border-[#F0EEE9]/18 text-[#F0EEE9]/85 transition-colors duration-200 hover:border-[#7DD3D8] hover:text-[#7DD3D8]"
            >
              <ChevronLeft className="h-4 w-4" aria-hidden="true" />
            </button>
            <button
              type="button"
              tabIndex={interactiveTabIndex}
              onClick={handleNext}
              aria-label="Next system"
              className="flex h-9 w-9 touch-manipulation items-center justify-center border border-[#F0EEE9]/18 text-[#F0EEE9]/85 transition-colors duration-200 hover:border-[#7DD3D8] hover:text-[#7DD3D8]"
            >
              <ChevronRight className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>
        </div>

        <button
          type="button"
          data-inspect-trigger="true"
          tabIndex={interactiveTabIndex}
          onClick={(event) =>
            onInspectProject(activeProject, event.currentTarget)
          }
          className="mt-3.5 inline-flex touch-manipulation items-center border-b border-[#7DD3D8]/75 pb-0.5 text-sm font-medium text-[#7DD3D8] transition-colors duration-200 hover:border-[#D4A574] hover:text-[#D4A574]"
        >
          Inspect system
        </button>
      </div>
    </div>
  );
}
