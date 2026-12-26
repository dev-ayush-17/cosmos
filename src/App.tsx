import { lazy, Suspense, useCallback, useEffect, useRef, useState } from 'react';
import {
  PROFILE,
  PROJECTS,
  SKILL_GROUPS,
  SOCIAL_LINKS,
  type Project,
} from './data/portfolio';
import { HudHeader } from './ui/HudHeader';
import { ScanReport } from './ui/ScanReport';
import { SmoothScroll } from './ui/SmoothScroll';
import { SpiralArmOverlay } from './ui/SpiralArmOverlay';
import { SpiralArmQuickList } from './ui/SpiralArmQuickList';

const BlackHoleHero = lazy(() => import('./scene/BlackHoleHero'));
const SpiralArmScene = lazy(() => import('./scene/SpiralArmScene'));

function getInitialProjectFromUrl(): { project: Project | null; index: number } {
  if (typeof window === 'undefined') return { project: null, index: 0 };
  const slug = new URLSearchParams(window.location.search).get('project');
  if (!slug) return { project: null, index: 0 };
  const foundIndex = PROJECTS.findIndex((p) => p.id === slug);
  if (foundIndex < 0) return { project: null, index: 0 };
  return { project: PROJECTS[foundIndex], index: foundIndex };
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
  const [spiralUnavailable, setSpiralUnavailable] = useState(false);
  const [activeIndex, setActiveIndex] = useState(
    () => getInitialProjectFromUrl().index,
  );
  const [selectedProject, setSelectedProject] = useState<Project | null>(
    () => getInitialProjectFromUrl().project,
  );

  const lastTriggerRef = useRef<HTMLButtonElement | null>(null);
  const spiralTrackRef = useRef<HTMLDivElement | null>(null);
  const selectedRef = useRef<Project | null>(selectedProject);
  const scrollLockUntilRef = useRef(0);

  useEffect(() => {
    selectedRef.current = selectedProject;
  }, [selectedProject]);

  const handleInspectProject = useCallback(
    (project: Project, trigger: HTMLButtonElement | null) => {
      const idx = PROJECTS.findIndex((p) => p.id === project.id);
      if (idx >= 0) setActiveIndex(idx);
      lastTriggerRef.current = trigger;
      setSelectedProject(project);
      syncProjectUrl(project.id);
    },
    [],
  );

  const handleSelectPlanetFromScene = useCallback((project: Project) => {
    const idx = PROJECTS.findIndex((p) => p.id === project.id);
    if (idx >= 0) setActiveIndex(idx);
    // Pick the currently visible Inspect trigger (desktop vs mobile) for focus restore
    const triggers = Array.from(
      document.querySelectorAll<HTMLButtonElement>(
        '#spiral-arm [data-inspect-trigger="true"]',
      ),
    );
    lastTriggerRef.current =
      triggers.find((el) => el.getClientRects().length > 0) ?? triggers[0] ?? null;
    setSelectedProject(project);
    syncProjectUrl(project.id);
  }, []);

  const handleCloseReport = useCallback(() => {
    setSelectedProject(null);
    syncProjectUrl(null);
    const trigger = lastTriggerRef.current;
    if (trigger) {
      requestAnimationFrame(() => {
        if (trigger.isConnected) trigger.focus();
      });
    }
  }, []);

  const handleSceneUnavailable = useCallback((unavailable: boolean) => {
    setSceneUnavailable(unavailable);
  }, []);

  const handleSpiralUnavailable = useCallback((unavailable: boolean) => {
    setSpiralUnavailable(unavailable);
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

  // Sync active station index as visitor scrolls through the pinned Spiral arm track
  const useInteractiveSpiral = !quickView && !spiralUnavailable;

  useEffect(() => {
    if (!useInteractiveSpiral) return;

    const onScroll = () => {
      if (selectedRef.current) return;
      if (performance.now() < scrollLockUntilRef.current) return;
      const track = spiralTrackRef.current;
      if (!track) return;

      const rect = track.getBoundingClientRect();
      const scrollable = Math.max(rect.height - window.innerHeight, 1);
      const raw = -rect.top / scrollable;
      if (raw < 0 || raw > 1) return;
      const progress = Math.min(Math.max(raw, 0), 0.9999);
      const nextIdx = Math.floor(progress * PROJECTS.length);
      setActiveIndex((prev) => (prev === nextIdx ? prev : nextIdx));
    };

    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, [useInteractiveSpiral]);

  const handleChangeActiveIndex = useCallback((index: number) => {
    const safeIdx = Math.min(Math.max(index, 0), PROJECTS.length - 1);
    setActiveIndex(safeIdx);
    const track = spiralTrackRef.current;
    if (!track) return;
    const rect = track.getBoundingClientRect();
    // Allow header scroll-margin-top (~72px) so nav-link jumps sync immediately
    const inView = rect.top <= 96 && rect.bottom >= window.innerHeight - 96;
    if (!inView) return;

    const trackStart = window.scrollY + rect.top;
    const scrollable = Math.max(rect.height - window.innerHeight, 1);
    const trackEnd = trackStart + scrollable;
    const targetProgress = (safeIdx + 0.5) / PROJECTS.length;
    const targetY = Math.min(
      Math.max(trackStart + targetProgress * scrollable, trackStart),
      trackEnd,
    );

    scrollLockUntilRef.current = performance.now() + 1400;
    window.scrollTo({ top: targetY, behavior: 'auto' });
  }, []);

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
                Quiet interfaces for complex, living space.
              </h1>
              <p className="mt-6 max-w-[46ch] text-base leading-relaxed text-[#B5BAC4] sm:text-lg">
                {PROFILE.intro}
              </p>

              <div className="mt-10 flex flex-wrap items-center gap-7 text-sm">
                <a
                  href="#spiral-arm"
                  className="rounded-md bg-[#F0EEE9] px-5 py-2.5 font-medium text-black transition-colors hover:bg-[#7DD3D8]"
                >
                  Explore spiral arm
                </a>
                <a
                  href="#contact"
                  className="border-b border-[#F0EEE9]/35 pb-0.5 text-[#F0EEE9]/90 transition-colors hover:border-[#D4A574] hover:text-[#D4A574]"
                >
                  Get in touch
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
                  About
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

        {/* Spiral arm — interactive 3D galaxy or plain Quick view / fallback list */}
        <section
          id="spiral-arm"
          className="relative w-full overflow-x-clip border-t border-[#F0EEE9]/12 bg-black"
          aria-label="Spiral arm"
        >
          {useInteractiveSpiral ? (
            <div ref={spiralTrackRef} className="relative h-[360vh] w-full">
              <div className="sticky top-0 h-[100svh] w-full overflow-hidden">
                <Suspense fallback={null}>
                  <SpiralArmScene
                    projects={PROJECTS}
                    activeIndex={activeIndex}
                    selectedProjectId={selectedProject?.id ?? null}
                    onSelectProject={handleSelectPlanetFromScene}
                    onUnavailable={handleSpiralUnavailable}
                  />
                </Suspense>

                <SpiralArmOverlay
                  projects={PROJECTS}
                  activeIndex={activeIndex}
                  selectedProjectId={selectedProject?.id ?? null}
                  onChangeActiveIndex={handleChangeActiveIndex}
                  onInspectProject={handleInspectProject}
                  sceneUnavailable={spiralUnavailable}
                />
              </div>
            </div>
          ) : (
            <SpiralArmQuickList
              projects={PROJECTS}
              onInspectProject={handleInspectProject}
              fallbackNotice={!quickView && spiralUnavailable}
            />
          )}
        </section>

        <div className="mx-auto max-w-6xl px-5 sm:px-8">
          {/* Skills — quiet typographic columns */}
          <section
            id="skills"
            className="border-t border-[#F0EEE9]/12 py-20 sm:py-28"
            aria-labelledby="skills-heading"
          >
            <h2
              id="skills-heading"
              className="text-2xl font-medium tracking-tight text-[#F0EEE9] sm:text-3xl"
            >
              Capabilities
            </h2>

            <div className="mt-12 grid gap-10 sm:grid-cols-3">
              {SKILL_GROUPS.map((group) => (
                <div key={group.name}>
                  <h3 className="text-sm font-medium text-[#D4A574]">
                    {group.name}
                  </h3>
                  <ul className="mt-4 space-y-2.5 text-sm text-[#9CA3AF]">
                    {group.skills.map((skill) => (
                      <li key={skill}>{skill}</li>
                    ))}
                  </ul>
                </div>
              ))}
            </div>
          </section>

          {/* Contact */}
          <section
            id="contact"
            className="border-t border-[#F0EEE9]/12 py-24 sm:py-32"
            aria-labelledby="contact-heading"
          >
            <h2
              id="contact-heading"
              className="text-sm font-medium text-[#9CA3AF]"
            >
              Contact
            </h2>
            <p className="mt-4 max-w-[44ch] text-2xl font-medium tracking-tight text-[#F0EEE9] sm:text-4xl">
              Let us build something thoughtful together.
            </p>

            <div className="mt-10 flex flex-col items-start gap-5 sm:flex-row sm:flex-wrap sm:items-center sm:gap-8">
              <a
                href={`mailto:${PROFILE.email}`}
                className="font-display border-b border-[#7DD3D8] pb-1 text-lg text-[#7DD3D8] transition-colors hover:border-[#D4A574] hover:text-[#D4A574]"
              >
                {PROFILE.email}
              </a>

              <div className="flex items-center gap-6">
                {SOCIAL_LINKS.map((link) => (
                  <a
                    key={link.label}
                    href={link.href}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-sm text-[#9CA3AF] transition-colors hover:text-[#F0EEE9]"
                  >
                    {link.label}
                  </a>
                ))}
              </div>
            </div>
          </section>
        </div>
      </main>

      <footer className="border-t border-[#F0EEE9]/10 py-8">
        <div className="mx-auto flex max-w-6xl flex-col gap-2 px-5 text-xs text-[#7C8494] sm:flex-row sm:items-center sm:justify-between sm:px-8">
          <span>{PROFILE.name}</span>
          <span>{PROFILE.location}</span>
        </div>
      </footer>
      </div>

      <ScanReport project={selectedProject} onClose={handleCloseReport} />
    </div>
  );
}
