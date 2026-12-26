import { lazy, Suspense, useCallback, useEffect, useRef, useState } from 'react';
import {
  PROFILE,
  PROJECTS,
  type Project,
} from './data/portfolio';
import { HudHeader } from './ui/HudHeader';
import { FlightLogSection } from './ui/FlightLogSection';
import { HowIWorkSection } from './ui/HowIWorkSection';
import { LiveTelemetrySection } from './ui/LiveTelemetrySection';
import { NebulaQuickList } from './ui/NebulaQuickList';
import { NebulaStage } from './ui/NebulaStage';
import { ScanReport } from './ui/ScanReport';
import { SmoothScroll } from './ui/SmoothScroll';
import { SolarSystemSection } from './ui/SolarSystemSection';
import { TransmissionSection } from './ui/TransmissionSection';

const BlackHoleHero = lazy(() => import('./scene/BlackHoleHero'));
const NebulaScene = lazy(() => import('./scene/NebulaScene'));

function getInitialProjectFromUrl(): Project | null {
  if (typeof window === 'undefined') return null;
  const slug = new URLSearchParams(window.location.search).get('project');
  if (!slug) return null;
  return PROJECTS.find((p) => p.id === slug) ?? null;
}

function syncProjectUrl(projectId: string | null) {
  if (typeof window === 'undefined') return;
  const url = new URL(window.location.href);
  if (projectId) {
    url.searchParams.set('project', projectId);
  } else {
    url.searchParams.delete('project');
  }
  window.history.replaceState(null, '', url.toString());
}

export default function App() {
  const [quickView, setQuickView] = useState(false);
  const [sceneUnavailable, setSceneUnavailable] = useState(false);
  const [selectedProject, setSelectedProject] = useState<Project | null>(
    () => getInitialProjectFromUrl(),
  );

  const lastTriggerRef = useRef<HTMLButtonElement | null>(null);

  const handleInspectProject = useCallback(
    (project: Project, trigger: HTMLButtonElement | null) => {
      lastTriggerRef.current = trigger;
      setSelectedProject(project);
      syncProjectUrl(project.id);
    },
    [],
  );

  const handleNavigateProject = useCallback((project: Project) => {
    setSelectedProject(project);
    syncProjectUrl(project.id);
  }, []);

  const handleCloseReport = useCallback(() => {
    setSelectedProject(null);
    syncProjectUrl(null);
    const trigger = lastTriggerRef.current;
    if (trigger) {
      requestAnimationFrame(() => {
        if (trigger.isConnected) trigger.focus({ preventScroll: true });
      });
    }
  }, []);

  const handleSceneUnavailable = useCallback((unavailable: boolean) => {
    setSceneUnavailable(unavailable);
  }, []);

  // Lock native document scroll while ScanReport modal is open
  useEffect(() => {
    if (!selectedProject) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = prevOverflow;
    };
  }, [selectedProject]);

  return (
    <div id="top" className="min-h-screen bg-black text-[#F0EEE9]">
      <SmoothScroll paused={selectedProject !== null} />

      <div
        inert={selectedProject !== null}
        aria-hidden={selectedProject !== null ? true : undefined}
      >
        <a
          href="#main-content"
          className="sr-only focus:not-sr-only focus:fixed focus:top-4 focus:left-4 focus:z-50 focus:rounded-md focus:bg-[#7DD3D8] focus:px-4 focus:py-2 focus:text-xs focus:font-semibold focus:text-black"
        >
          Skip to main content
        </a>

        <HudHeader
          quickView={quickView}
          onToggleQuickView={() => setQuickView((prev) => !prev)}
        />

        <main id="main-content">
          {/* Hero — full-bleed black-hole canvas with asymmetric editorial foreground */}
          <section className="relative flex min-h-[calc(100svh-5.4rem)] w-full items-center overflow-hidden bg-black sm:min-h-[calc(100svh-3.6rem)]">
            {!quickView && (
              <Suspense fallback={null}>
                <BlackHoleHero onUnavailable={handleSceneUnavailable} />
              </Suspense>
            )}

            {/* Subtle scrim ensuring strong text contrast on both mobile and desktop */}
            {!quickView && (
              <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-0 bg-black/62 sm:bg-transparent sm:bg-gradient-to-r sm:from-black/82 sm:via-black/32 sm:to-transparent"
              />
            )}

            <div className="relative z-10 mx-auto w-full max-w-6xl px-5 py-20 sm:px-8 lg:py-28">
              <div className="max-w-xl">
                <h1 className="text-4xl font-medium tracking-tight text-[#F0EEE9] sm:text-6xl lg:text-[4.25rem] lg:leading-[1.05]">
                  Charting calm systems through deep space.
                </h1>
                <p className="mt-6 max-w-[52ch] text-base leading-relaxed text-[#B5BAC4] sm:text-lg">
                  {PROFILE.intro}
                </p>

                <div className="mt-10 flex flex-wrap items-center gap-7 text-sm">
                  <a
                    href="#nebula"
                    className="rounded-md bg-[#F0EEE9] px-5 py-2.5 font-medium text-black transition-colors hover:bg-[#7DD3D8]"
                  >
                    Enter nebula
                  </a>
                  <a
                    href="#contact"
                    className="border-b border-[#F0EEE9]/35 pb-0.5 text-[#F0EEE9]/90 transition-colors hover:border-[#D4A574] hover:text-[#D4A574]"
                  >
                    Open transmission
                  </a>
                </div>
              </div>
            </div>

            {!quickView && !sceneUnavailable && (
              <p
                aria-hidden="true"
                className="pointer-events-none absolute right-5 bottom-6 z-10 hidden text-xs text-[#B5BAC4] sm:right-8 [@media(hover:hover)_and_(pointer:fine)_and_(prefers-reduced-motion:no-preference)]:block"
              >
                Move cursor to bend light
              </p>
            )}
          </section>

          {/* About */}
          <div className="mx-auto max-w-6xl px-5 sm:px-8">
            <section
              id="about"
              className="border-t border-[#F0EEE9]/12 py-20 sm:py-28"
              aria-labelledby="about-heading"
            >
              <div className="grid gap-12 lg:grid-cols-12 lg:items-start">
                <div className="lg:col-span-5">
                  <h2
                    id="about-heading"
                    className="text-2xl font-medium tracking-tight text-[#F0EEE9] sm:text-3xl"
                  >
                    Genesis
                  </h2>
                  <p className="mt-2 text-sm text-[#9CA3AF]">{PROFILE.role}</p>
                </div>

                <div className="space-y-8 lg:col-span-7">
                  <p className="max-w-[60ch] text-base leading-relaxed text-[#9CA3AF]">
                    {PROFILE.bio}
                  </p>

                  <div className="border border-[#F0EEE9]/12 bg-[#08090D] p-8 sm:p-10">
                    <p className="text-sm text-[#F0EEE9]">
                      Portrait and signature canvas
                    </p>
                    <p className="mt-1.5 max-w-[46ch] text-sm text-[#9CA3AF]">
                      Place your face photo and stylised signature SVG in{' '}
                      <code className="text-[#7DD3D8]">assets/</code> to assemble
                      the scroll-driven stardust reveal here.
                    </p>
                  </div>
                </div>
              </div>
            </section>
          </div>

          {/* Nebula — lightweight shader nebula with clickable project stars */}
          <section
            id="nebula"
            className="relative w-full overflow-x-clip border-t border-[#F0EEE9]/12 bg-black"
            aria-labelledby="nebula-heading"
          >
            {quickView ? (
              <NebulaQuickList
                projects={PROJECTS}
                onInspectProject={handleInspectProject}
              />
            ) : (
              <>
                <Suspense fallback={null}>
                  <NebulaScene />
                </Suspense>
                <NebulaStage
                  projects={PROJECTS}
                  selectedProjectId={selectedProject?.id ?? null}
                  onInspectProject={handleInspectProject}
                />
              </>
            )}
          </section>

          {/* Skills — realistic heliocentric solar system with orbit-click scatter */}
          <SolarSystemSection
            projects={PROJECTS}
            quickView={quickView}
            onInspectProject={handleInspectProject}
          />

          {/* How I work — SVG/CSS orbital workflow (Build. Break. Ship.) */}
          <HowIWorkSection quickView={quickView} />

          {/* Flight Log — helical trajectory with Quinjet-style spacecraft and unique worlds */}
          <FlightLogSection quickView={quickView} />

          {/* Live Telemetry — GitHub activity fetched at build time */}
          <LiveTelemetrySection />

          {/* Transmission — interactive particle message, glass profile bubbles & Web3Forms contact */}
          <TransmissionSection />
        </main>

        <footer className="border-t border-[#F0EEE9]/10 bg-black py-12 sm:py-16">
          <div className="mx-auto max-w-6xl px-5 sm:px-8">
            <div className="grid gap-10 sm:grid-cols-2 lg:grid-cols-12">
              <div className="lg:col-span-5">
                <p className="font-display text-base font-medium text-[#F0EEE9]">
                  Ayush{' '}
                  <span className="font-sans text-xs font-normal text-[#8A94A3]">
                    (built with <span aria-hidden="true">🔮</span> by lbyarinth)
                  </span>
                </p>
                <p className="mt-3 max-w-sm text-xs leading-relaxed text-[#7C8494]">
                  Student builder exploring AI systems, full-stack apps, and
                  real-time WebGL worlds — learning by building, breaking, and
                  fixing in public.
                </p>
              </div>

              <div className="lg:col-span-4">
                <p className="font-mono text-[11px] text-[#9CA3AF]">
                  Navigation
                </p>
                <ul className="mt-3 grid grid-cols-2 gap-x-6 gap-y-2 text-xs text-[#7C8494]">
                  <li><a href="#about" className="transition-colors hover:text-[#F0EEE9]">Genesis</a></li>
                  <li><a href="#nebula" className="transition-colors hover:text-[#F0EEE9]">Nebula</a></li>
                  <li><a href="#skills" className="transition-colors hover:text-[#F0EEE9]">Orrery</a></li>
                  <li><a href="#how-i-work" className="transition-colors hover:text-[#F0EEE9]">Ignition</a></li>
                  <li><a href="#flight-log" className="transition-colors hover:text-[#F0EEE9]">Flight Log</a></li>
                  <li><a href="#telemetry" className="transition-colors hover:text-[#F0EEE9]">Telemetry</a></li>
                  <li><a href="#contact" className="transition-colors hover:text-[#F0EEE9]">Transmission</a></li>
                </ul>
              </div>

              <div className="lg:col-span-3">
                <p className="font-mono text-[11px] text-[#9CA3AF]">
                  Coordinates
                </p>
                <ul className="mt-3 space-y-2 text-xs text-[#7C8494]">
                  <li>{PROFILE.location}</li>
                  <li>
                    <a
                      href="https://github.com/dev-ayush-17"
                      target="_blank"
                      rel="noopener noreferrer"
                      className="transition-colors hover:text-[#7DD3D8]"
                    >
                      github.com/dev-ayush-17
                    </a>
                  </li>
                  <li>
                    <a
                      href="#top"
                      className="transition-colors hover:text-[#F0EEE9]"
                    >
                      Back to top ↑
                    </a>
                  </li>
                </ul>
              </div>
            </div>

            <div className="mt-10 flex flex-col gap-2 border-t border-[#F0EEE9]/8 pt-6 text-[11px] text-[#646B78] sm:flex-row sm:items-center sm:justify-between">
              <span>© {new Date().getFullYear()} Ayush. Built with React, Three.js, and custom GLSL.</span>
              <span className="font-mono">cosmos · main</span>
            </div>
          </div>
        </footer>
      </div>

      <ScanReport
        project={selectedProject}
        projects={PROJECTS}
        onNavigate={handleNavigateProject}
        onClose={handleCloseReport}
      />
    </div>
  );
}
