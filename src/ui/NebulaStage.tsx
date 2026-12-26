import { useState } from 'react';
import { DESKTOP_STAR_COORDS } from '../data/nebulaLayout';
import type { Project } from '../data/portfolio';

const MOBILE_STARS: Array<{ xOffset: number; size: number }> = [
  { xOffset: 0, size: 28 },
  { xOffset: 10, size: 27 },
  { xOffset: 4, size: 28 },
  { xOffset: 12, size: 26 },
  { xOffset: 2, size: 27 },
];

/**
 * Radiant deep-sky astrophotography star matching the user's wallpaper:
 * blazing white pinpoint Airy core + wide atmospheric scattering halo
 * + razor-fine 4-point Newtonian cross spikes & subtle diagonal flare.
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
  const box = Math.round(size * 3.6);
  const crossH = `linear-gradient(90deg, transparent 0%, ${color}55 18%, #dceeffdd 43%, #FFFFFF 50%, #dceeffdd 57%, ${color}55 82%, transparent 100%)`;
  const crossV = `linear-gradient(180deg, transparent 0%, ${color}55 18%, #dceeffdd 43%, #FFFFFF 50%, #dceeffdd 57%, ${color}55 82%, transparent 100%)`;

  return (
    <span
      aria-hidden="true"
      className="relative flex shrink-0 items-center justify-center"
      style={{ width: box, height: box }}
    >
      {/* Wide atmospheric reflection halo */}
      <span
        className="pointer-events-none absolute -inset-3 rounded-full transition-transform duration-300 ease-out"
        style={{
          background: `radial-gradient(circle, #ffffff 0%, #dceeffcc 7%, ${color}77 18%, ${color}28 38%, transparent 72%)`,
          transform: active ? 'scale(1.38)' : 'scale(1)',
        }}
      />
      {/* Pure CSS Newtonian 4-point cross spikes + delicate 45° secondary flare */}
      <span
        className={`pointer-events-none relative flex h-full w-full items-center justify-center nebula-star-pulse transition-transform duration-300 ease-out ${
          active ? 'scale-120' : ''
        }`}
        style={{ animationDelay: delay }}
      >
        <span
          className="absolute w-full"
          style={{ height: active ? 2 : 1.5, background: crossH }}
        />
        <span
          className="absolute h-full"
          style={{ width: active ? 2 : 1.5, background: crossV }}
        />
        <span
          className="absolute w-[62%]"
          style={{ height: 1, background: crossH, transform: 'rotate(45deg)', opacity: 0.65 }}
        />
        <span
          className="absolute w-[62%]"
          style={{ height: 1, background: crossH, transform: 'rotate(-45deg)', opacity: 0.65 }}
        />
        <span
          className="relative h-3 w-3 rounded-full bg-white"
          style={{
            boxShadow: `0 0 8px 2px #FFFFFF, 0 0 22px 6px ${color}`,
          }}
        />
      </span>
    </span>
  );
}

export interface NebulaStageProps {
  projects: Project[];
  selectedProjectId: string | null;
  onInspectProject: (project: Project, trigger: HTMLButtonElement | null) => void;
}

export function NebulaStage({
  projects,
  selectedProjectId,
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

  return (
    <div className="relative z-10 min-h-[86svh] w-full">
      {/* Desktop: pure real nebula photograph with ONLY the 5 big shiny stars at rest */}
      <div className="relative hidden h-[86svh] min-h-[620px] w-full md:block">
        <div className="pointer-events-none absolute inset-x-0 top-0 mx-auto w-full max-w-6xl px-8 pt-20">
          <h2
            id="nebula-heading"
            className="font-display text-3xl font-medium tracking-tight text-[#F0EEE9] text-balance sm:text-4xl"
            style={{ textShadow: '0 2px 18px rgba(0,0,0,0.85)' }}
          >
            Nebula
          </h2>
          <p
            className="mt-2 max-w-sm text-sm leading-relaxed text-[#E2E5EC]/82"
            style={{ textShadow: '0 1px 12px rgba(0,0,0,0.95)' }}
          >
            Nine charted systems in deep space. Select a star to open its dossier.
          </p>
        </div>

        {/* Shiny optical project stars — project name stays hidden at rest for pure realism */}
        {projects.map((project, index) => {
          const node = DESKTOP_STAR_COORDS[index % DESKTOP_STAR_COORDS.length];
          const isActive =
            hoveredIndex === index || selectedProjectId === project.id;
          return (
            <button
              key={project.id}
              type="button"
              data-star-trigger={project.id}
              onMouseEnter={() => setHoveredIndex(index)}
              onMouseLeave={() => setHoveredIndex(null)}
              onFocus={() => setHoveredIndex(index)}
              onBlur={() => setHoveredIndex(null)}
              onClick={(event) =>
                onInspectProject(project, event.currentTarget)
              }
              aria-label={`${project.title}: ${project.category}. Open scan report.`}
              className="group absolute flex -translate-x-1/2 -translate-y-1/2 touch-manipulation items-center rounded-full focus-visible:outline-offset-4"
              style={{
                left: `${node.x * 100}%`,
                top: `${node.y * 100}%`,
              }}
            >
              <RealStarGlyph
                color={project.accentHex}
                size={node.size}
                active={isActive}
                delay={node.delay}
              />
              {/* Hidden at rest; softly fades in only on hover or keyboard focus */}
              <span
                className={`pointer-events-none absolute left-full ml-1 whitespace-nowrap rounded-sm border border-white/15 bg-black/72 px-2.5 py-1 text-xs font-medium text-[#F0EEE9] backdrop-blur-sm transition-opacity duration-200 ${
                  isActive
                    ? 'opacity-100'
                    : 'opacity-0 group-hover:opacity-100 group-focus-visible:opacity-100'
                }`}
              >
                <span className="mr-1.5 tabular-nums text-[#7DD3D8]">
                  {project.index}
                </span>
                {project.title}
              </span>
            </button>
          );
        })}

        {/* Quiet bottom readout only when hovering/focusing a star */}
        <div
          aria-live="polite"
          className="pointer-events-none absolute inset-x-0 bottom-0 mx-auto w-full max-w-6xl px-8 pb-12"
        >
          <div className="min-h-[3rem] max-w-xl">
            {activeProject && (
              <div className="border-t border-[#F0EEE9]/18 pt-3">
                <p
                  className="text-xs text-[#E2E5EC]/85"
                  style={{ textShadow: '0 1px 12px rgba(0,0,0,0.98)' }}
                >
                  {activeProject.category}
                </p>
                <p
                  className="mt-0.5 text-sm text-[#F0EEE9]"
                  style={{ textShadow: '0 1px 14px rgba(0,0,0,0.98)' }}
                >
                  {activeProject.pitch}
                </p>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Mobile portrait list (touch devices have no hover, so compact titles stay visible) */}
      <div className="relative mx-auto flex w-full max-w-6xl flex-col bg-gradient-to-b from-black/76 via-black/48 to-black/82 px-5 py-20 sm:px-8 md:hidden">
        <h2
          id="nebula-heading-mobile"
          className="font-display text-3xl font-medium tracking-tight text-[#F0EEE9] text-balance"
        >
          Nebula
        </h2>
        <p className="mt-2 text-sm leading-relaxed text-[#E2E5EC]/85">
          Nine charted systems in deep space. Select a star to open its dossier.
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
                    <span className="font-display text-base font-medium text-[#F0EEE9]">
                      {project.title}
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
