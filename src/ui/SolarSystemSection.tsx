import { type CSSProperties, lazy, Suspense, useCallback, useState } from 'react';
import { ArrowRight, X } from 'lucide-react';
import type { Project } from '../data/portfolio';
import {
  getVisibleSkills,
  ORBIT_LAYERS,
  type OrbitLayer,
  type OrbitLayerId,
} from '../data/skills';

const SolarSystemScene = lazy(() => import('../scene/SolarSystemScene'));

export interface SolarSystemSectionProps {
  projects: Project[];
  quickView: boolean;
  onInspectProject: (project: Project, trigger: HTMLButtonElement | null) => void;
}

function getProjectsByIds(projects: Project[], ids: string[]): Project[] {
  return ids
    .map((id) => projects.find((p) => p.id === id))
    .filter((p): p is Project => p !== undefined);
}

/** Concise non-3D grouped list used in Quick View mode */
function SkillsQuickList({
  layers,
  projects,
  onInspectProject,
}: {
  layers: OrbitLayer[];
  projects: Project[];
  onInspectProject: (project: Project, trigger: HTMLButtonElement | null) => void;
}) {
  return (
    <div className="mx-auto max-w-6xl px-5 py-20 sm:px-8 sm:py-28">
      <h2
        id="skills-heading"
        className="font-display text-2xl font-medium tracking-tight text-[#F0EEE9] sm:text-3xl"
      >
        Orrery
      </h2>
      <p className="mt-2 text-sm text-[#9CA3AF]">
        Six orbital rings spanning languages, interfaces, backends, storage, AI, and cloud infrastructure.
      </p>

      <div className="mt-12 space-y-10">
        {layers.map((layer) => {
          const skills = getVisibleSkills(layer);
          return (
            <div key={layer.id} className="border-t border-[#F0EEE9]/12 pt-6">
              <div className="flex items-baseline gap-3">
                <span
                  className="font-mono text-xs tabular-nums"
                  style={{ color: layer.accentHex }}
                >
                  {layer.order}
                </span>
                <h3 className="font-display text-lg font-medium text-[#F0EEE9]">
                  {layer.name}
                </h3>
                <span className="text-xs text-[#7C8494]">
                  {layer.stageLabel}
                </span>
              </div>

              <div className="mt-5 flex flex-wrap gap-3">
                {skills.map((skill) => {
                  const linked = getProjectsByIds(projects, skill.projectIds);
                  return (
                    <div
                      key={skill.id}
                      className="flex flex-wrap items-center gap-2.5 rounded-full border border-[#F0EEE9]/14 bg-[#07090F] px-4 py-2"
                    >
                      <span
                        className="h-1.5 w-1.5 rounded-full"
                        style={{ backgroundColor: layer.accentHex }}
                      />
                      <span className="font-display text-sm font-medium text-[#F0EEE9]">
                        {skill.name}
                      </span>
                      <span className="font-mono text-[10px] text-[#7C8494]">
                        {skill.kind}
                      </span>
                      {linked.map((project) => (
                        <button
                          key={project.id}
                          type="button"
                          onClick={(e) =>
                            onInspectProject(project, e.currentTarget)
                          }
                          className="cursor-pointer rounded-full border border-[#F0EEE9]/16 px-2 py-0.5 text-[10px] text-[#C4C9D4] transition-colors hover:border-[#7DD3D8] hover:text-[#7DD3D8]"
                        >
                          {project.title}
                        </button>
                      ))}
                    </div>
                  );
                })}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

/** Mini astrolabe star-nucleus emblem inside each floating astral bubble */
function AstralNodeIcon({
  color,
  durationSec,
}: {
  color: string;
  durationSec: number;
}) {
  return (
    <span
      aria-hidden="true"
      className="relative flex h-8 w-8 shrink-0 items-center justify-center"
    >
      {/* Faint rotating orbital arc */}
      <svg
        viewBox="0 0 36 36"
        className="astral-ring-spin absolute inset-0 h-full w-full"
        style={{ animationDuration: `${durationSec}s` }}
      >
        <circle
          cx="18"
          cy="18"
          r="15"
          fill="none"
          stroke={color}
          strokeOpacity="0.42"
          strokeWidth="0.9"
          strokeDasharray="16 20"
          strokeLinecap="round"
        />
        <circle cx="18" cy="3" r="1.4" fill="#FFFFFF" opacity="0.9" />
      </svg>

      {/* Soft atmospheric halo */}
      <span
        className="absolute h-5 w-5 rounded-full opacity-55 transition-opacity duration-300 group-hover:opacity-95"
        style={{
          background: `radial-gradient(circle, #FFFFFF 0%, ${color}AA 35%, transparent 72%)`,
        }}
      />

      {/* Tiny diffraction cross spikes (echoing the site's Nebula stars) */}
      <span
        className="absolute h-px w-4 opacity-50 transition-all duration-300 group-hover:w-5 group-hover:opacity-90"
        style={{
          background: `linear-gradient(90deg, transparent, #FFFFFF, transparent)`,
        }}
      />
      <span
        className="absolute h-4 w-px opacity-50 transition-all duration-300 group-hover:h-5 group-hover:opacity-90"
        style={{
          background: `linear-gradient(180deg, transparent, #FFFFFF, transparent)`,
        }}
      />

      {/* Pinpoint white star core */}
      <span
        className="relative h-2 w-2 rounded-full bg-white"
        style={{
          boxShadow: `0 0 8px 1px #FFFFFF, 0 0 16px 3px ${color}`,
        }}
      />
    </span>
  );
}

/** Fashionable astral floating bubble cluster for the selected orbit */
function FloatingBubbles({
  layer,
  projects,
  bubbleKey,
  onInspectProject,
  onNext,
  onClose,
}: {
  layer: OrbitLayer;
  projects: Project[];
  bubbleKey: number;
  onInspectProject: (project: Project, trigger: HTMLButtonElement | null) => void;
  onNext: () => void;
  onClose: () => void;
}) {
  const skills = getVisibleSkills(layer);

  return (
    <div
      key={`${layer.id}-${bubbleKey}`}
      className="pointer-events-auto relative flex w-full flex-col justify-center"
    >
      {/* Delicate curved SVG gravitational filament arcs radiating from the solar system on the left */}
      <svg
        aria-hidden="true"
        viewBox="0 0 420 340"
        preserveAspectRatio="none"
        className="pointer-events-none absolute -left-24 top-1/2 hidden h-[128%] w-[125%] -translate-y-1/2 opacity-45 lg:block"
      >
        <defs>
          <linearGradient id={`tether-${layer.id}`} x1="0%" y1="50%" x2="100%" y2="50%">
            <stop offset="0%" stopColor={layer.accentHex} stopOpacity="0" />
            <stop offset="28%" stopColor={layer.accentHex} stopOpacity="0.45" />
            <stop offset="72%" stopColor="#F0EEE9" stopOpacity="0.18" />
            <stop offset="100%" stopColor={layer.accentHex} stopOpacity="0" />
          </linearGradient>
        </defs>
        <path
          d="M -20 170 Q 110 80 390 66"
          fill="none"
          stroke={`url(#tether-${layer.id})`}
          strokeWidth="0.9"
          strokeDasharray="3 6"
        />
        <path
          d="M -20 170 Q 140 165 405 170"
          fill="none"
          stroke={`url(#tether-${layer.id})`}
          strokeWidth="1"
        />
        <path
          d="M -20 170 Q 120 265 390 278"
          fill="none"
          stroke={`url(#tether-${layer.id})`}
          strokeWidth="0.9"
          strokeDasharray="3 6"
        />
        <circle cx="148" cy="112" r="1.4" fill="#F0EEE9" opacity="0.5" />
        <circle cx="242" cy="168" r="1.6" fill={layer.accentHex} opacity="0.72" />
        <circle cx="182" cy="236" r="1.2" fill="#F0EEE9" opacity="0.45" />
      </svg>

      {/* Soft ambient nebula backlight behind the cluster */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -inset-8 rounded-full opacity-22 blur-3xl"
        style={{
          background: `radial-gradient(ellipse at 42% 50%, ${layer.accentHex}88 0%, transparent 68%)`,
        }}
      />

      {/* Minimal astral orbit header */}
      <div className="relative mb-6 flex items-center justify-between gap-4 pb-3.5">
        <div className="min-w-0">
          <div className="flex items-center gap-2 text-[11px] font-mono">
            <span
              className="h-1.5 w-1.5 rounded-full"
              style={{
                backgroundColor: layer.accentHex,
                boxShadow: `0 0 12px ${layer.accentHex}`,
              }}
            />
            <span style={{ color: layer.accentHex }}>
              Orbit {layer.romanNumeral} · {layer.order}
            </span>
            <span className="text-[#8E96A6]">{layer.stageLabel}</span>
          </div>
          <h3 className="mt-1 font-display text-2xl font-medium tracking-tight text-[#F0EEE9] sm:text-3xl">
            {layer.name}
          </h3>
        </div>

        <div className="flex shrink-0 items-center gap-2">
          <button
            type="button"
            onClick={onNext}
            className="inline-flex cursor-pointer items-center gap-1.5 rounded-full border border-[#F0EEE9]/18 bg-black/55 px-3.5 py-1.5 text-[11px] font-medium text-[#E2E5EC] backdrop-blur-md transition-all hover:border-[#F0EEE9]/45 hover:bg-white/[0.06]"
          >
            Next
            <ArrowRight className="h-3 w-3" aria-hidden="true" />
          </button>
          <button
            type="button"
            onClick={onClose}
            aria-label="Center solar system and close orbit panel"
            className="inline-flex h-8 w-8 cursor-pointer items-center justify-center rounded-full border border-[#F0EEE9]/18 bg-black/55 text-[#9CA3AF] backdrop-blur-md transition-all hover:border-[#F0EEE9]/45 hover:text-[#F0EEE9]"
          >
            <X className="h-3.5 w-3.5" aria-hidden="true" />
          </button>
        </div>

        {/* Hairline spectral divider fading left-to-right */}
        <span
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-0 bottom-0 h-px"
          style={{
            background: `linear-gradient(90deg, ${layer.accentHex}90 0%, rgba(240,238,233,0.16) 55%, transparent 100%)`,
          }}
        />
      </div>

      {/* Organic weightless astral capsules */}
      <div className="relative flex flex-wrap items-center gap-4 sm:gap-5">
        {skills.map((skill, idx) => {
          const linkedProjects = getProjectsByIds(projects, skill.projectIds);
          const staggerOffset =
            idx % 4 === 1
              ? 'lg:translate-y-3'
              : idx % 4 === 2
                ? 'lg:-translate-y-2'
                : idx % 4 === 3
                  ? 'lg:translate-x-2'
                  : '';

          const style = {
            '--bubble-delay': `${idx * 85}ms`,
            '--float-dur': `${5.6 + (idx % 3) * 1.25}s`,
            '--astral-accent': layer.accentHex,
            background: `
              radial-gradient(circle at 14% 22%, ${layer.accentHex}2E 0%, transparent 48%),
              radial-gradient(circle at 86% 82%, rgba(255,255,255,0.06) 0%, transparent 42%),
              radial-gradient(1px 1px at 78% 24%, rgba(255,255,255,0.55) 0%, transparent 100%),
              radial-gradient(1px 1px at 62% 76%, rgba(255,255,255,0.38) 0%, transparent 100%),
              linear-gradient(135deg, rgba(14,19,32,0.82) 0%, rgba(6,8,15,0.72) 100%)
            `,
            boxShadow: `
              0 16px 38px rgba(0, 0, 0, 0.62),
              inset 0 1px 0 rgba(255, 255, 255, 0.16),
              inset 1px 0 0 ${layer.accentHex}44,
              0 0 34px -14px ${layer.accentHex}99
            `,
            borderColor: `${layer.accentHex}50`,
          } as CSSProperties;

          return (
            <div
              key={skill.id}
              style={style}
              className={`skill-bubble group relative overflow-hidden rounded-[999px] border px-4 py-2.5 backdrop-blur-xl transition-all duration-300 hover:scale-[1.03] sm:px-5 sm:py-3 ${staggerOffset}`}
            >
              {/* Subtle sunlight crescent glint catching light from the Sun on the left */}
              <span
                aria-hidden="true"
                className="pointer-events-none absolute -top-3 -left-3 h-12 w-12 rounded-full opacity-40 blur-md transition-opacity duration-300 group-hover:opacity-75"
                style={{
                  background: `radial-gradient(circle, #FFF8E7 0%, ${layer.accentHex}88 45%, transparent 72%)`,
                }}
              />

              {/* Diagonal shimmer sweep on hover */}
              <span
                aria-hidden="true"
                className="astral-shimmer pointer-events-none absolute inset-0"
              />

              <div className="relative flex items-center gap-3">
                <AstralNodeIcon
                  color={layer.accentHex}
                  durationSec={11 + (idx % 4) * 3.5}
                />

                <div className="min-w-0">
                  <div className="flex flex-wrap items-baseline gap-2">
                    <span className="font-display text-sm font-medium tracking-tight text-[#F6F4EF] sm:text-[15px]">
                      {skill.name}
                    </span>
                    <span className="font-mono text-[9.5px] uppercase tracking-[0.08em] text-[#9BA3B4]">
                      {skill.kind}
                    </span>
                  </div>

                  {linkedProjects.length > 0 && (
                    <div className="mt-1.5 flex flex-wrap gap-1.5">
                      {linkedProjects.map((project) => (
                        <button
                          key={project.id}
                          type="button"
                          onClick={(e) =>
                            onInspectProject(project, e.currentTarget)
                          }
                          className="inline-flex cursor-pointer items-center gap-1 rounded-full border border-[#F0EEE9]/15 bg-black/48 px-2 py-0.5 text-[10px] font-medium text-[#DDE2EB] transition-all hover:border-[#F0EEE9]/45 hover:bg-white/[0.08] hover:text-white"
                        >
                          <span
                            aria-hidden="true"
                            className="text-[8px]"
                            style={{ color: layer.accentHex }}
                          >
                            ✦
                          </span>
                          {project.title}
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            </div>
          );
        })}
      </div>

      {layer.id === 'infra' && (
        <p className="relative mt-5 font-mono text-[11px] text-[#7C8494]">
          Render held back until deployment is confirmed.
        </p>
      )}
    </div>
  );
}

export function SolarSystemSection({
  projects,
  quickView,
  onInspectProject,
}: SolarSystemSectionProps) {
  const [selectedLayerId, setSelectedLayerId] = useState<OrbitLayerId | null>(null);
  const [hoveredLayerId, setHoveredLayerId] = useState<OrbitLayerId | null>(null);
  const [bubbleKey, setBubbleKey] = useState(0);

  const handleSelectLayer = useCallback((layerId: OrbitLayerId) => {
    setSelectedLayerId((prev) => (prev === layerId ? null : layerId));
    setBubbleKey((k) => k + 1);
  }, []);

  const handleNextLayer = useCallback(() => {
    setSelectedLayerId((prev) => {
      if (!prev) return ORBIT_LAYERS[0].id;
      const idx = ORBIT_LAYERS.findIndex((l) => l.id === prev);
      return ORBIT_LAYERS[(idx + 1) % ORBIT_LAYERS.length].id;
    });
    setBubbleKey((k) => k + 1);
  }, []);

  const handleRailKeyDown = useCallback(
    (event: React.KeyboardEvent, index: number) => {
      if (event.key === 'ArrowRight') {
        event.preventDefault();
        const next = ORBIT_LAYERS[(index + 1) % ORBIT_LAYERS.length];
        setSelectedLayerId(next.id);
        setBubbleKey((k) => k + 1);
      } else if (event.key === 'ArrowLeft') {
        event.preventDefault();
        const prev =
          ORBIT_LAYERS[(index - 1 + ORBIT_LAYERS.length) % ORBIT_LAYERS.length];
        setSelectedLayerId(prev.id);
        setBubbleKey((k) => k + 1);
      } else if (event.key === 'Escape') {
        setSelectedLayerId(null);
      }
    },
    [],
  );

  if (quickView) {
    return (
      <section
        id="skills"
        className="relative w-full border-t border-[#F0EEE9]/12 bg-black"
        aria-labelledby="skills-heading"
      >
        <SkillsQuickList
          layers={ORBIT_LAYERS}
          projects={projects}
          onInspectProject={onInspectProject}
        />
      </section>
    );
  }

  const activeLayer =
    ORBIT_LAYERS.find((l) => l.id === selectedLayerId) ?? null;
  const previewLayer =
    ORBIT_LAYERS.find((l) => l.id === hoveredLayerId) ?? activeLayer;

  return (
    <section
      id="skills"
      className="relative w-full overflow-x-clip border-t border-[#F0EEE9]/12 bg-black"
      aria-labelledby="skills-heading"
    >
      {/* Full-bleed Solar System Stage — shifts left on desktop when an orbit is selected */}
      <div className="relative h-[64svh] min-h-[460px] max-h-[720px] w-full bg-black lg:h-[76svh] lg:min-h-[560px] lg:max-h-[780px]">
        <Suspense
          fallback={
            <div className="flex h-full w-full items-center justify-center bg-black text-xs text-[#7C8494]">
              Initializing solar system…
            </div>
          }
        >
          <SolarSystemScene
            layers={ORBIT_LAYERS}
            selectedLayerId={selectedLayerId}
            hoveredLayerId={hoveredLayerId}
            onSelectLayer={handleSelectLayer}
            onHoverLayer={setHoveredLayerId}
          />
        </Suspense>

        {/* Subtle vertical dissolves into #000000 */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-0 top-0 h-24 bg-gradient-to-b from-black/90 to-transparent"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-0 bottom-0 h-28 bg-gradient-to-t from-black via-black/45 to-transparent"
        />

        {/* Subtle atmospheric right-side scrim when floating bubbles are active on desktop */}
        {activeLayer && (
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-y-0 right-0 hidden w-[56%] bg-gradient-to-l from-black/82 via-black/52 to-transparent lg:block"
          />
        )}

        {/* Quiet top-left editorial heading floating over space */}
        <div className="pointer-events-none absolute inset-x-0 top-0 mx-auto max-w-6xl px-5 pt-8 sm:px-8 sm:pt-12">
          <div className="flex items-start justify-between gap-4">
            <div>
              <h2
                id="skills-heading"
                className="font-display text-2xl font-medium tracking-tight text-[#F0EEE9] sm:text-3xl"
                style={{ textShadow: '0 2px 18px rgba(0,0,0,0.92)' }}
              >
                Orrery
              </h2>
              <p
                className="mt-1.5 max-w-xs text-xs leading-relaxed text-[#B5BAC4] sm:text-sm"
                style={{ textShadow: '0 1px 12px rgba(0,0,0,0.95)' }}
              >
                Click any orbit or planet to inspect its layer.
              </p>
            </div>

            {previewLayer && !activeLayer && (
              <span
                aria-live="polite"
                className="hidden items-center gap-2 rounded-full border border-[#F0EEE9]/15 bg-black/55 px-3 py-1 font-mono text-[11px] text-[#F0EEE9] backdrop-blur-md sm:inline-flex"
              >
                <span
                  className="h-1.5 w-1.5 rounded-full"
                  style={{
                    backgroundColor: previewLayer.accentHex,
                    boxShadow: `0 0 8px ${previewLayer.accentHex}`,
                  }}
                />
                {previewLayer.order} · {previewLayer.name}
              </span>
            )}
          </div>
        </div>

        {/* Desktop Option 2: Right-half floating bubbles overlay */}
        {activeLayer && (
          <div className="pointer-events-none absolute inset-y-0 right-0 hidden w-[53%] max-w-3xl items-center justify-end pr-5 pl-4 lg:flex xl:pr-8">
            <FloatingBubbles
              layer={activeLayer}
              projects={projects}
              bubbleKey={bubbleKey}
              onInspectProject={onInspectProject}
              onNext={handleNextLayer}
              onClose={() => setSelectedLayerId(null)}
            />
          </div>
        )}
      </div>

      {/* Mobile / tablet floating bubbles directly beneath the canvas when selected */}
      {activeLayer && (
        <div className="mx-auto max-w-2xl px-5 pt-2 pb-8 lg:hidden">
          <FloatingBubbles
            layer={activeLayer}
            projects={projects}
            bubbleKey={bubbleKey}
            onInspectProject={onInspectProject}
            onNext={handleNextLayer}
            onClose={() => setSelectedLayerId(null)}
          />
        </div>
      )}

      {/* Sleek orbital order rail (01 Interface -> 05 Deployment) */}
      <div className="mx-auto max-w-6xl px-5 pb-14 sm:px-8 sm:pb-20">
        <div
          role="tablist"
          aria-label="Tech stack orbital layers in build order"
          className="flex flex-wrap items-center justify-center gap-2 border-t border-[#F0EEE9]/12 pt-5 sm:flex-nowrap sm:justify-between sm:gap-1"
        >
          {ORBIT_LAYERS.map((layer, index) => {
            const isSelected = selectedLayerId === layer.id;
            return (
              <div
                key={layer.id}
                className="flex items-center sm:flex-1 sm:last:flex-initial"
              >
                <button
                  type="button"
                  role="tab"
                  aria-selected={isSelected}
                  onClick={() => handleSelectLayer(layer.id)}
                  onMouseEnter={() => setHoveredLayerId(layer.id)}
                  onMouseLeave={() => setHoveredLayerId(null)}
                  onFocus={() => setHoveredLayerId(layer.id)}
                  onBlur={() => setHoveredLayerId(null)}
                  onKeyDown={(e) => handleRailKeyDown(e, index)}
                  className={`group inline-flex cursor-pointer items-center gap-2 rounded-full border px-3.5 py-1.5 text-left transition-all duration-200 ${
                    isSelected
                      ? 'border-[#F0EEE9]/40 bg-[#0D111C] text-[#F0EEE9]'
                      : 'border-transparent text-[#9CA3AF] hover:border-[#F0EEE9]/18 hover:bg-[#080B12] hover:text-[#F0EEE9]'
                  }`}
                >
                  <span
                    className="h-2 w-2 shrink-0 rounded-full transition-transform duration-200 group-hover:scale-125"
                    style={{
                      backgroundColor: layer.accentHex,
                      boxShadow: isSelected
                        ? `0 0 10px ${layer.accentHex}`
                        : 'none',
                    }}
                  />
                  <span className="font-mono text-[10px] tabular-nums text-[#7C8494]">
                    {layer.order}
                  </span>
                  <span className="font-display text-xs font-medium sm:text-sm">
                    {layer.name}
                  </span>
                </button>

                {index < ORBIT_LAYERS.length - 1 && (
                  <span
                    aria-hidden="true"
                    className="mx-2 hidden h-px flex-1 bg-gradient-to-r from-[#F0EEE9]/22 to-[#F0EEE9]/6 sm:block"
                  />
                )}
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
}
