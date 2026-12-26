import { useState } from 'react';
import type { Project } from '../data/portfolio';

interface StarNode {
  x: number;
  y: number;
  size: number;
  delay: string;
}

// Balanced asymmetric constellation layout for desktop (percentage coordinates)
const DESKTOP_STARS: StarNode[] = [
  { x: 24, y: 40, size: 22, delay: '0s' },
  { x: 46, y: 26, size: 20, delay: '1.1s' },
  { x: 67, y: 42, size: 21, delay: '2.3s' },
  { x: 43, y: 68, size: 19, delay: '0.6s' },
  { x: 74, y: 71, size: 19, delay: '1.8s' },
];

// Gentle alternating horizontal offsets for portrait mobile readability (prevents truncation)
const MOBILE_STARS: Array<{ xOffset: number; size: number }> = [
  { xOffset: 0, size: 17 },
  { xOffset: 10, size: 16 },
  { xOffset: 4, size: 17 },
  { xOffset: 12, size: 16 },
  { xOffset: 2, size: 16 },
];

const CONSTELLATION_EDGES: ReadonlyArray<[number, number]> = [
  [0, 1],
  [1, 2],
  [0, 3],
  [1, 3],
  [2, 4],
  [3, 4],
];

function StarGlyph({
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
  return (
    <span
      aria-hidden="true"
      className="relative flex items-center justify-center"
      style={{ width: size * 2.4, height: size * 2.4 }}
    >
      {/* Soft radial gas halo */}
      <span
        className="pointer-events-none absolute inset-0 rounded-full transition-transform duration-300 ease-out"
        style={{
          background: `radial-gradient(circle, ${color}66 0%, ${color}22 36%, transparent 72%)`,
          transform: active ? 'scale(1.45)' : 'scale(1)',
        }}
      />
      {/* Razor-sharp 4-point diffraction spike star */}
      <svg
        width={size}
        height={size}
        viewBox="0 0 24 24"
        fill="none"
        className={`relative nebula-star-pulse transition-transform duration-300 ease-out ${
          active ? 'scale-125' : ''
        }`}
        style={{ animationDelay: delay }}
      >
        <path
          d="M12 0.5 C12.4 8.2 15.8 11.6 23.5 12 C15.8 12.4 12.4 15.8 12 23.5 C11.6 15.8 8.2 12.4 0.5 12 C8.2 11.6 11.6 8.2 12 0.5 Z"
          fill={active ? '#F0EEE9' : color}
        />
        <circle cx="12" cy="12" r="2.2" fill="#F0EEE9" />
      </svg>
    </span>
  );
}

export interface NebulaStageProps {
  projects: Project[];
  selectedProjectId: string | null;
  onHoverStar: (uv: { x: number; y: number } | null, hex: string) => void;
  onInspectProject: (project: Project, trigger: HTMLButtonElement | null) => void;
}

export function NebulaStage({
  projects,
  selectedProjectId,
  onHoverStar,
  onInspectProject,
}: NebulaStageProps) {
  const [hoveredIndex, setHoveredIndex] = useState<number | null>(null);

  const activePreviewIndex =
    hoveredIndex ??
    (selectedProjectId
      ? projects.findIndex((p) => p.id === selectedProjectId)
      : null);
  const activeProject =
    activePreviewIndex !== null && activePreviewIndex >= 0
      ? projects[activePreviewIndex]
      : null;

  const handleEnter = (index: number) => {
    setHoveredIndex(index);
    const node = DESKTOP_STARS[index % DESKTOP_STARS.length];
    onHoverStar({ x: node.x / 100, y: 1 - node.y / 100 }, projects[index].accentHex);
  };

  const handleLeave = () => {
    setHoveredIndex(null);
    if (!selectedProjectId) {
      onHoverStar(null, '#7DD3D8');
    }
  };

  return (
    <div className="relative z-10 mx-auto flex min-h-[82svh] w-full max-w-6xl flex-col justify-between px-5 py-20 sm:px-8 md:py-24">
      {/* Section heading */}
      <div className="max-w-md">
        <h2
          id="nebula-heading"
          className="font-display text-3xl font-medium tracking-tight text-[#F0EEE9] text-balance sm:text-4xl"
        >
          Nebula
        </h2>
        <p className="mt-2 text-sm leading-relaxed text-[#9CA3AF]">
          Select a star to open its dossier.
        </p>
      </div>

      {/* Desktop interactive starfield constellation */}
      <div className="relative my-6 hidden h-[52svh] min-h-[380px] max-h-[540px] w-full md:block">
        <svg
          aria-hidden="true"
          viewBox="0 0 100 100"
          preserveAspectRatio="none"
          className="pointer-events-none absolute inset-0 h-full w-full"
        >
          {CONSTELLATION_EDGES.map(([a, b]) => {
            const p1 = DESKTOP_STARS[a];
            const p2 = DESKTOP_STARS[b];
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
                strokeOpacity={isHighlighted ? 0.36 : 0.12}
                strokeWidth={isHighlighted ? 0.28 : 0.18}
                vectorEffect="non-scaling-stroke"
              />
            );
          })}
        </svg>

        {projects.map((project, index) => {
          const node = DESKTOP_STARS[index % DESKTOP_STARS.length];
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
              className="group absolute flex -translate-x-1/2 -translate-y-1/2 touch-manipulation items-center gap-2 rounded-full p-2 text-left transition-opacity duration-200 focus-visible:outline-offset-4"
              style={{
                left: `${node.x}%`,
                top: `${node.y}%`,
                opacity:
                  activePreviewIndex !== null && !isActive ? 0.62 : 1,
              }}
            >
              <StarGlyph
                color={project.accentHex}
                size={node.size}
                active={isActive}
                delay={node.delay}
              />
              <span className="whitespace-nowrap pr-2">
                <span className="mr-1.5 text-[11px] tabular-nums text-[#9CA3AF]">
                  {project.index}
                </span>
                <span
                  className={`font-display text-sm font-medium tracking-tight transition-colors duration-200 ${
                    isActive
                      ? 'text-[#F0EEE9]'
                      : 'text-[#F0EEE9]/85 group-hover:text-[#F0EEE9]'
                  }`}
                >
                  {project.title}
                </span>
              </span>
            </button>
          );
        })}
      </div>

      {/* Desktop subtle active-star preview strip */}
      <div
        aria-live="polite"
        className="hidden min-h-[3.25rem] max-w-xl items-baseline justify-between gap-6 border-t border-[#F0EEE9]/10 pt-4 md:flex"
      >
        {activeProject ? (
          <>
            <div className="min-w-0">
              <p className="text-xs text-[#9CA3AF]">{activeProject.category}</p>
              <p className="mt-1 text-sm text-[#F0EEE9]">
                {activeProject.pitch}
              </p>
            </div>
          </>
        ) : (
          <p className="text-xs text-[#7C8494]">
            Five systems glowing inside the dust cloud.
          </p>
        )}
      </div>

      {/* Mobile portrait constellation list (generous tap targets, zero overlap) */}
      <ol className="relative mt-10 space-y-3 md:hidden">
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
                className="flex w-full touch-manipulation items-center gap-3 border-b border-[#F0EEE9]/10 py-3.5 text-left transition-colors duration-200 hover:bg-[#F0EEE9]/[0.03]"
                style={{ paddingLeft: `${layout.xOffset * 0.18}rem` }}
              >
                <StarGlyph
                  color={project.accentHex}
                  size={layout.size}
                  active={isSelected}
                />
                <span className="min-w-0 flex-1">
                  <span className="flex items-baseline gap-2">
                    <span className="text-[11px] tabular-nums text-[#9CA3AF]">
                      {project.index}
                    </span>
                    <span className="font-display text-base font-medium text-[#F0EEE9]">
                      {project.title}
                    </span>
                  </span>
                  <span className="mt-0.5 block truncate text-xs text-[#9CA3AF]">
                    {project.category}
                  </span>
                </span>
              </button>
            </li>
          );
        })}
      </ol>
    </div>
  );
}
