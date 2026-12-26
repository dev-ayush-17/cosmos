import { lazy, Suspense, useCallback, useRef, useState } from 'react';
import {
  PROFILE,
  PROJECTS,
  SKILL_GROUPS,
  SOCIAL_LINKS,
  type Project,
} from './data/portfolio';
import { HudHeader } from './ui/HudHeader';
import { ProjectModal } from './ui/ProjectModal';
import { SmoothScroll } from './ui/SmoothScroll';

const BlackHoleHero = lazy(() => import('./scene/BlackHoleHero'));

export default function App() {
  const [quickView, setQuickView] = useState(false);
  const [sceneUnavailable, setSceneUnavailable] = useState(false);
  const [selectedProject, setSelectedProject] = useState<Project | null>(null);
  const lastTriggerRef = useRef<HTMLButtonElement | null>(null);

  const handleCloseModal = useCallback(() => {
    setSelectedProject(null);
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

  return (
    <div id="top" className="min-h-screen bg-black text-[#F0EEE9]">
      <SmoothScroll paused={selectedProject !== null} />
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
                  href="#work"
                  className="rounded-md bg-[#F0EEE9] px-5 py-2.5 font-medium text-black transition-colors hover:bg-[#7DD3D8]"
                >
                  Explore work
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

        <div className="mx-auto max-w-6xl px-5 sm:px-8">

        {/* About */}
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

        {/* Work — calm hairline index */}
        <section
          id="work"
          className="border-t border-[#F0EEE9]/12 py-20 sm:py-28"
          aria-labelledby="work-heading"
        >
          <div className="max-w-xl">
            <h2
              id="work-heading"
              className="text-2xl font-medium tracking-tight text-[#F0EEE9] sm:text-3xl"
            >
              Selected work
            </h2>
            <p className="mt-2 text-sm text-[#9CA3AF]">
              Each entry opens a concise project report. In the 3D phase these
              will sit in an interactive spiral galaxy.
            </p>
          </div>

          <ul className="mt-12 border-t border-[#F0EEE9]/12">
            {PROJECTS.map((project) => (
              <li
                key={project.id}
                className="border-b border-[#F0EEE9]/12"
              >
                <button
                  type="button"
                  onClick={(event) => {
                    lastTriggerRef.current = event.currentTarget;
                    setSelectedProject(project);
                  }}
                  className="group grid w-full gap-3 py-7 text-left transition-colors hover:bg-[#08090D]/90 sm:grid-cols-12 sm:items-baseline sm:gap-6 sm:px-3"
                >
                  <span className="flex items-center gap-3 sm:col-span-4">
                    <span
                      aria-hidden="true"
                      className={`h-1.5 w-1.5 shrink-0 rounded-full ${
                        project.accent === 'ochre'
                          ? 'bg-[#D4A574]'
                          : 'bg-[#7DD3D8]'
                      }`}
                    />
                    <span className="font-display text-lg font-medium text-[#F0EEE9] transition-colors group-hover:text-[#7DD3D8]">
                      {project.title}
                    </span>
                  </span>

                  <span className="max-w-[54ch] text-sm leading-relaxed text-[#9CA3AF] sm:col-span-6">
                    {project.summary}
                  </span>

                  <span className="flex items-center justify-between text-xs text-[#9CA3AF] sm:col-span-2 sm:justify-end sm:gap-4">
                    <span>{project.year}</span>
                    <span className="text-[#F0EEE9]/70 underline-offset-4 group-hover:text-[#F0EEE9] group-hover:underline">
                      Read
                    </span>
                  </span>
                </button>
              </li>
            ))}
          </ul>
        </section>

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

      <ProjectModal
        project={selectedProject}
        onClose={handleCloseModal}
      />
    </div>
  );
}
