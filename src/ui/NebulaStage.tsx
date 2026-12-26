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
 * Optical telescope diffraction-spike star inspired by JWST photography:
 * blazing white-hot pinpoint Airy core + razor-fine 6-point hexagonal spikes
 * rendered with pure CSS gradients (immune to SVG zero-height bounding-box bugs).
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
  const box = Math.round(size * 3.0);
  const spikeGrad = `linear-gradient(90deg, transparent 0%, ${color}77 20%, ${color}ee 42%, #FFFFFF 50%, ${color}ee 58%, ${color}77 80%, transparent 100%)`;
  const vertGrad = `linear-gradient(180deg, transparent 0%, ${color}55 24%, #FFFFFFdd 50%, ${color}55 76%, transparent 100%)`;

  return (
    <span
      aria-hidden="true"
      className="relative flex shrink-0 items-center justify-center"
      style={{ width: box, height: box }}
    >
      {/* Multi-falloff spectral corona */}
      <span
        className="pointer-events-none absolute inset-0 rounded-full transition-transform duration-300 ease-out"
        style={{
          background: `radial-gradient(circle, #ffffff 0%, ${color}cc 7%, ${color}4d 20%, ${color}18 42%, transparent 72%)`,
          transform: active ? 'scale(1.55)' : 'scale(1)',
        }}
      />
      {/* Pure CSS 6-point hexagonal JWST diffraction spikes */}
      <span
        className={`pointer-events-none relative flex h-full w-full items-center justify-center nebula-star-pulse transition-transform duration-300 ease-out ${
          active ? 'scale-125' : ''
        }`}
        style={{ animationDelay: delay }}
      >
        {/* Horizontal primary spike */}
        <span
          className="absolute w-full"
          style={{ height: active ? 1.8 : 1.4, background: spikeGrad }}
        />
        {/* +60° hexagonal spike */}
        <span
          className="absolute w-[90%]"
          style={{ height: 1.2, background: spikeGrad, transform: 'rotate(60deg)', opacity: 0.92 }}
        />
        {/* -60° hexagonal spike */}
        <span
          className="absolute w-[90%]"
          style={{ height: 1.2, background: spikeGrad, transform: 'rotate(-60deg)', opacity: 0.92 }}
        />
        {/* Faint vertical secondary spike */}
        <span
          className="absolute h-[58%] w-px"
          style={{ background: vertGrad, opacity: 0.55 }}
        />
        {/* Blazing white-hot Airy core */}
        <span
          className="relative h-2 w-2 rounded-full bg-white"
          style={{
            boxShadow: `0 0 6px 1px #FFFFFF, 0 0 14px 3px ${color}`,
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
      <div className="relative hidden h-[86svh] min-h-[600px] w-full md:block">
        {/* Heading anchored cleanly top-left inside max-w-6xl frame */}
        <div className="pointer-events-none absolute inset-x-0 top-0 mx-auto w-full max-w-6xl px-8 pt-20">
          <h2
            id="nebula-heading"
            className="font-display text-3xl font-medium tracking-tight text-[#F0EEE9] text-balance sm:text-4xl"
          >
            Nebula
          </h2>
          <p className="mt-2 max-w-sm text-sm leading-relaxed text-[#B5BAC4]">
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
                strokeOpacity={isHighlighted ? 0.34 : 0.08}
                strokeWidth={isHighlighted ? 0.25 : 0.16}
                vectorEffect="non-scaling-stroke"
              />
            );
          })}
        </svg>

        {/* Real interactive HTML diffraction stars pinned directly to GLSL ionization pockets */}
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
                  activePreviewIndex !== null && !isActive ? 0.56 : 1,
              }}
            >
              <RealStarGlyph
                color={project.accentHex}
                size={node.size}
                active={isActive}
                delay={node.delay}
              />
              <span
                className="pointer-events-none absolute left-full ml-1.5 whitespace-nowrap"
                style={{ textShadow: '0 2px 16px rgba(0,0,0,0.95)' }}
              >
                <span className="mr-1.5 text-[11px] tabular-nums text-[#F0EEE9]/80">
                  {project.index}
                </span>
                <span
                  className={`font-display text-sm font-medium tracking-tight transition-colors duration-200 ${
                    isActive
                      ? 'text-[#F0EEE9]'
                      : 'text-[#F0EEE9]/88 group-hover:text-[#F0EEE9]'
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
          <div className="min-h-[3.25rem] max-w-xl border-t border-[#F0EEE9]/14 pt-3.5">
            {activeProject ? (
              <>
                <p
                  className="text-xs text-[#B5BAC4]"
                  style={{ textShadow: '0 1px 10px rgba(0,0,0,0.95)' }}
                >
                  {activeProject.category}
                </p>
                <p
                  className="mt-1 text-sm text-[#F0EEE9]"
                  style={{ textShadow: '0 1px 12px rgba(0,0,0,0.95)' }}
                >
                  {activeProject.pitch}
                </p>
              </>
            ) : (
              <p
                className="text-xs text-[#9CA3AF]"
                style={{ textShadow: '0 1px 10px rgba(0,0,0,0.95)' }}
              >
                Five systems embedded inside the emission cloud.
              </p>
            )}
          </div>
        </div>
      </div>

      {/* Mobile portrait constellation list (generous tap targets, crisp scrim, zero truncation) */}
      <div className="relative mx-auto flex w-full max-w-6xl flex-col bg-gradient-to-b from-black/72 via-black/48 to-black/78 px-5 py-20 sm:px-8 md:hidden">
        <h2
          id="nebula-heading-mobile"
          className="font-display text-3xl font-medium tracking-tight text-[#F0EEE9] text-balance"
        >
          Nebula
        </h2>
        <p className="mt-2 text-sm leading-relaxed text-[#B5BAC4]">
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
                  className="flex w-full touch-manipulation items-center gap-2.5 border-b border-[#F0EEE9]/12 py-3 text-left transition-colors duration-200 hover:bg-[#F0EEE9]/[0.04]"
                  style={{ paddingLeft: `${layout.xOffset * 0.08}rem` }}
                >
                  <RealStarGlyph
                    color={project.accentHex}
                    size={layout.size}
                    active={isSelected}
                  />
                  <span
                    className="min-w-0 flex-1"
                    style={{ textShadow: '0 1px 10px rgba(0,0,0,0.95)' }}
                  >
                    <span className="flex items-baseline gap-2">
                      <span className="text-[11px] tabular-nums text-[#B5BAC4]">
                        {project.index}
                      </span>
                      <span className="font-display text-base font-medium text-[#F0EEE9]">
                        {project.title}
                      </span>
                    </span>
                    <span className="mt-0.5 block text-xs leading-snug text-[#B5BAC4]">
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
