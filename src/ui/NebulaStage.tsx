import { useState } from 'react';
import {
  CONSTELLATION_EDGES,
  DESKTOP_STAR_COORDS,
} from '../data/nebulaLayout';
import type { Project } from '../data/portfolio';

// Gentle alternating horizontal offsets for portrait mobile readability (zero truncation)
const MOBILE_STARS: Array<{ xOffset: number; size: number }> = [
  { xOffset: 0, size: 26 },
  { xOffset: 10, size: 25 },
  { xOffset: 4, size: 26 },
  { xOffset: 12, size: 24 },
  { xOffset: 2, size: 25 },
];

/**
 * Radiant deep-sky astrophotography star matching the user's wallpaper:
 * blazing white pinpoint Airy core + soft atmospheric blue/tinted scattering halo
 * + razor-fine 4-point Newtonian cross diffraction spikes & subtle diagonal flare.
 */
function RealStarGlyph({
  color,
  size,
  active,
  delay,
}: {
  color: string;
  size: number;
  active: boolean;
  delay?: string;
}) {
  const box = Math.round(size * 3.2);
  const crossH = `linear-gradient(90deg, transparent 0%, ${color}44 18%, #dceeffcc 43%, #FFFFFF 50%, #dceeffcc 57%, ${color}44 82%, transparent 100%)`;
  const crossV = `linear-gradient(180deg, transparent 0%, ${color}44 18%, #dceeffcc 43%, #FFFFFF 50%, #dceeffcc 57%, ${color}44 82%, transparent 100%)`;

  return (
    <span
      aria-hidden="true"
      className="relative flex shrink-0 items-center justify-center"
      style={{ width: box, height: box }}
    >
      {/* Wide atmospheric reflection halo mirroring the wallpaper's luminous bright stars */}
      <span
        className="pointer-events-none absolute -inset-2 rounded-full transition-transform duration-300 ease-out"
        style={{
          background: `radial-gradient(circle, #ffffff 0%, #dceeffaa 7%, ${color}66 18%, ${color}24 36%, transparent 72%)`,
          transform: active ? 'scale(1.45)' : 'scale(1)',
        }}
      />
      {/* Pure CSS Newtonian 4-point optical diffraction spikes + delicate 45° secondary flare */}
      <span
        className={`pointer-events-none relative flex h-full w-full items-center justify-center nebula-star-pulse transition-transform duration-300 ease-out ${
          active ? 'scale-125' : ''
        }`}
        style={{ animationDelay: delay }}
      >
        {/* Primary horizontal spike */}
        <span
          className="absolute w-full"
          style={{ height: active ? 1.8 : 1.35, background: crossH }}
        />
        {/* Primary vertical spike */}
        <span
          className="absolute h-full"
          style={{ width: active ? 1.8 : 1.35, background: crossV }}
        />
        {/* Delicate diagonal micro-spikes */}
        <span
          className="absolute w-[60%]"
          style={{ height: 0.9, background: crossH, transform: 'rotate(45deg)', opacity: 0.58 }}
        />
        <span
          className="absolute w-[60%]"
          style={{ height: 0.9, background: crossH, transform: 'rotate(-45deg)', opacity: 0.58 }}
        />
        {/* Blazing white-hot Airy core */}
        <span
          className="relative h-2.5 w-2.5 rounded-full bg-white"
          style={{
            boxShadow: `0 0 6px 2px #FFFFFF, 0 0 18px 5px ${color}`,
          }}
        />
      </span>
    </span>
  );
}

export interface NebulaStageProps {
  projects: Project[];
  selectedProjectId: string | null;
  onFocusIndexChange: (index: number | null) => void;
  onInspectProject: (project: Project, trigger: HTMLButtonElement | null) => void;
}

export function NebulaStage({
  projects,
  selectedProjectId,
  onFocusIndexChange,
  onInspectProject,
}: NebulaStageProps) {
  const [hoveredIndex, setHoveredIndex] = useState<number | null>(null);

  const selectedIndex = selectedProjectId
    ? projects.findIndex((p) => p.id === selectedProjectId)
    : -1;
  const activePreviewIndex =
    hoveredIndex ?? (selectedIndex >= 0 ? selectedIndex : null);
  const activeProject =
    activePreviewIndex !== null && activePreviewIndex >= 0
      ? projects[activePreviewIndex]
      : null;

  const handleEnter = (index: number) => {
    setHoveredIndex(index);
    onFocusIndexChange(index);
  };

  const handleLeave = () => {
    setHoveredIndex(null);
    onFocusIndexChange(selectedIndex >= 0 ? selectedIndex : null);
  };

  return (
    <div className="relative z-10 min-h-[86svh] w-full">
      {/* Desktop full-bleed constellation stage aligned 1:1 with the GLSL shader coordinates */}
      <div className="relative hidden h-[86svh] min-h-[620px] w-full md:block">
        {/* Heading anchored cleanly top-left inside max-w-6xl frame */}
        <div className="pointer-events-none absolute inset-x-0 top-0 mx-auto w-full max-w-6xl px-8 pt-20">
          <h2
            id="nebula-heading"
            className="font-display text-3xl font-medium tracking-tight text-[#F0EEE9] text-balance sm:text-4xl"
            style={{ textShadow: '0 2px 18px rgba(0,0,0,0.85)' }}
          >
            Nebula
          </h2>
          <p
            className="mt-2 max-w-sm text-sm leading-relaxed text-[#E2E5EC]/85"
            style={{ textShadow: '0 1px 12px rgba(0,0,0,0.92)' }}
          >
            Select a star to open its dossier.
          </p>
        </div>

        {/* Ultra-delicate filament sightlines connecting neighboring project stars */}
        <svg
          aria-hidden="true"
          viewBox="0 0 100 100"
          preserveAspectRatio="none"
          className="pointer-events-none absolute inset-0 h-full w-full"
        >
          {CONSTELLATION_EDGES.map(([a, b]) => {
            const p1 = DESKTOP_STAR_COORDS[a];
            const p2 = DESKTOP_STAR_COORDS[b];
            const isHighlighted =
              activePreviewIndex === a || activePreviewIndex === b;
            const strokeColor =
              isHighlighted && activeProject
                ? activeProject.accentHex
                : '#F0EEE9';
            return (
              <line
                key={`${a}-${b}`}
                x1={p1.x}
                y1={p1.y}
                x2={p2.x}
                y2={p2.y}
                stroke={strokeColor}
                strokeOpacity={isHighlighted ? 0.36 : 0.08}
                strokeWidth={isHighlighted ? 0.28 : 0.16}
                vectorEffect="non-scaling-stroke"
              />
            );
          })}
        </svg>

        {/* Interactive HTML optical stars pinned directly over the rose-crimson nebula */}
        {projects.map((project, index) => {
          const node = DESKTOP_STAR_COORDS[index % DESKTOP_STAR_COORDS.length];
          const isActive =
            hoveredIndex === index || selectedProjectId === project.id;
          return (
            <button
              key={project.id}
              type="button"
              data-star-trigger={project.id}
              onMouseEnter={() => handleEnter(index)}
              onMouseLeave={handleLeave}
              onFocus={() => handleEnter(index)}
              onBlur={handleLeave}
              onClick={(event) =>
                onInspectProject(project, event.currentTarget)
              }
              aria-label={`${project.title}: ${project.category}. Open scan report.`}
              className="group absolute flex -translate-x-1/2 -translate-y-1/2 touch-manipulation items-center rounded-full text-left transition-opacity duration-300 focus-visible:outline-offset-4"
              style={{
                left: `${node.x * 100}%`,
                top: `${node.y * 100}%`,
                opacity:
                  activePreviewIndex !== null && !isActive ? 0.54 : 1,
              }}
            >
              <RealStarGlyph
                color={project.accentHex}
                size={node.size}
                active={isActive}
                delay={node.delay}
              />
              <span
                className="pointer-events-none absolute left-full ml-1 whitespace-nowrap rounded-sm px-1.5 py-0.5"
                style={{
                  textShadow: '0 2px 16px rgba(0,0,0,0.98), 0 0 6px rgba(0,0,0,0.9)',
                }}
              >
                <span className="mr-1.5 text-[11px] tabular-nums text-[#F0EEE9]/80">
                  {project.index}
                </span>
                <span
                  className={`font-display text-sm font-medium tracking-tight transition-colors duration-200 ${
                    isActive
                      ? 'text-white'
                      : 'text-[#F0EEE9]/92 group-hover:text-white'
                  }`}
                >
                  {project.title}
                </span>
              </span>
            </button>
          );
        })}

        {/* Quiet bottom active-star readout strip */}
        <div
          aria-live="polite"
          className="pointer-events-none absolute inset-x-0 bottom-0 mx-auto w-full max-w-6xl px-8 pb-12"
        >
          <div className="min-h-[3.25rem] max-w-xl border-t border-[#F0EEE9]/18 pt-3.5">
            {activeProject ? (
              <>
                <p
                  className="text-xs text-[#E2E5EC]/85"
                  style={{ textShadow: '0 1px 12px rgba(0,0,0,0.98)' }}
                >
                  {activeProject.category}
                </p>
                <p
                  className="mt-1 text-sm text-[#F0EEE9]"
                  style={{ textShadow: '0 1px 14px rgba(0,0,0,0.98)' }}
                >
                  {activeProject.pitch}
                </p>
              </>
            ) : (
              <p
                className="text-xs text-[#E2E5EC]/75"
                style={{ textShadow: '0 1px 12px rgba(0,0,0,0.98)' }}
              >
                Five bright stars embedded in the emission cloud.
              </p>
            )}
          </div>
        </div>
      </div>

      {/* Mobile portrait constellation list (generous tap targets, crisp dark scrim, zero truncation) */}
      <div className="relative mx-auto flex w-full max-w-6xl flex-col bg-gradient-to-b from-black/78 via-black/52 to-black/82 px-5 py-20 sm:px-8 md:hidden">
        <h2
          id="nebula-heading-mobile"
          className="font-display text-3xl font-medium tracking-tight text-[#F0EEE9] text-balance"
        >
          Nebula
        </h2>
        <p className="mt-2 text-sm leading-relaxed text-[#E2E5EC]/85">
          Select a star to open its dossier.
        </p>

        <ol className="mt-8 space-y-2">
          {projects.map((project, index) => {
            const layout = MOBILE_STARS[index % MOBILE_STARS.length];
            const isSelected = selectedProjectId === project.id;
            return (
              <li key={project.id}>
                <button
                  type="button"
                  data-star-trigger={project.id}
                  onClick={(event) =>
                    onInspectProject(project, event.currentTarget)
                  }
                  className="flex w-full touch-manipulation items-center gap-2.5 border-b border-[#F0EEE9]/14 py-3 text-left transition-colors duration-200 hover:bg-[#F0EEE9]/[0.04]"
                  style={{ paddingLeft: `${layout.xOffset * 0.08}rem` }}
                >
                  <RealStarGlyph
                    color={project.accentHex}
                    size={layout.size}
                    active={isSelected}
                  />
                  <span
                    className="min-w-0 flex-1"
                    style={{ textShadow: '0 1px 12px rgba(0,0,0,0.98)' }}
                  >
                    <span className="flex items-baseline gap-2">
                      <span className="text-[11px] tabular-nums text-[#E2E5EC]/80">
                        {project.index}
                      </span>
                      <span className="font-display text-base font-medium text-[#F0EEE9]">
                        {project.title}
                      </span>
                    </span>
                    <span className="mt-0.5 block text-xs leading-snug text-[#E2E5EC]/80">
                      {project.category}
                    </span>
                  </span>
                </button>
              </li>
            );
          })}
        </ol>
      </div>
    </div>
  );
}
