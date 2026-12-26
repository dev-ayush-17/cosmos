import type { Project } from '../data/portfolio';

export interface SpiralArmQuickListProps {
  projects: Project[];
  onInspectProject: (project: Project, trigger: HTMLButtonElement | null) => void;
  fallbackNotice?: boolean;
}

export function SpiralArmQuickList({
  projects,
  onInspectProject,
  fallbackNotice = false,
}: SpiralArmQuickListProps) {
  return (
    <div className="mx-auto w-full max-w-6xl px-5 py-20 sm:px-8 md:py-24">
      <div className="max-w-xl">
        <h2
          id="spiral-arm-heading"
          className="font-display text-3xl font-medium tracking-tight text-[#F0EEE9] text-balance sm:text-4xl"
        >
          Spiral arm
        </h2>
        <p className="mt-3 text-sm leading-relaxed text-[#9CA3AF] sm:text-base">
          Five systems along the outer arc, listed for quick reading.
        </p>
        {fallbackNotice && (
          <p className="mt-3 border-l-2 border-[#D4A574]/70 pl-3 text-xs leading-relaxed text-[#D4A574]">
            Interactive 3D view is unavailable on this device. All system reports remain available below.
          </p>
        )}
      </div>

      <ol className="mt-12 border-t border-[#F0EEE9]/12">
        {projects.map((project) => (
          <li key={project.id} className="border-b border-[#F0EEE9]/10">
            <button
              type="button"
              onClick={(event) =>
                onInspectProject(project, event.currentTarget)
              }
              className="group flex w-full touch-manipulation flex-col gap-3 py-6 text-left transition-colors duration-200 hover:bg-[#F0EEE9]/[0.02] sm:grid sm:grid-cols-[2.75rem_1fr_auto] sm:items-baseline sm:gap-6 sm:px-2"
            >
              <div className="flex items-center gap-2.5 sm:gap-2">
                <span
                  aria-hidden="true"
                  className="h-2 w-2 shrink-0 rounded-full"
                  style={{ backgroundColor: project.accentHex }}
                />
                <span className="text-xs tabular-nums text-[#9CA3AF]">
                  {project.index}
                </span>
              </div>

              <div className="min-w-0">
                <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
                  <span className="font-display text-xl font-medium tracking-tight text-[#F0EEE9] transition-colors duration-200 group-hover:text-[#7DD3D8]">
                    {project.title}
                  </span>
                  <span className="text-xs text-[#9CA3AF]">
                    {project.category}
                  </span>
                </div>
                <p className="mt-1.5 max-w-2xl text-sm leading-relaxed text-[#9CA3AF]">
                  {project.pitch}
                </p>
              </div>

              <span className="shrink-0 self-start border-b border-[#F0EEE9]/25 pb-0.5 text-xs font-medium text-[#F0EEE9]/85 transition-colors duration-200 group-hover:border-[#7DD3D8] group-hover:text-[#7DD3D8] sm:self-baseline">
                Inspect
              </span>
            </button>
          </li>
        ))}
      </ol>
    </div>
  );
}
