import { useState } from 'react';
import { ArrowDown, Mail, Orbit, Radio, Sparkles } from 'lucide-react';
import {
  CONTACT_LINKS,
  PILOT_PROFILE,
  PROJECTS,
  SKILL_GROUPS,
  type Project,
} from './data/portfolio';
import { HudHeader } from './ui/HudHeader';
import { ProjectModal } from './ui/ProjectModal';

export default function App() {
  const [quickView, setQuickView] = useState(false);
  const [selectedProject, setSelectedProject] = useState<Project | null>(null);

  return (
    <div className="min-h-screen bg-[#050814] text-slate-100">
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-50 focus:rounded-lg focus:bg-cyan-300 focus:px-4 focus:py-2 focus:text-xs focus:font-semibold focus:text-[#050814]"
      >
        Skip to main content
      </a>

      <HudHeader
        quickView={quickView}
        onToggleQuickView={() => setQuickView((prev) => !prev)}
      />

      <main id="main-content" className="mx-auto max-w-6xl px-4 sm:px-6">
        {/* HERO — Black Hole placeholder */}
        <section
          id="hero"
          className="relative flex min-h-[82vh] flex-col items-center justify-center py-20 text-center"
        >
          {!quickView && (
            <div
              aria-hidden="true"
              className="pointer-events-none mb-8 flex h-44 w-44 items-center justify-center rounded-full border border-cyan-400/25 bg-[radial-gradient(circle_at_center,#000_32%,#0a1026_55%,rgba(103,232,249,0.2)_72%,transparent_100%)] shadow-[0_0_80px_rgba(103,232,249,0.16)] sm:h-56 sm:w-56"
            >
              <Orbit className="h-14 w-14 text-amber-400/75" />
            </div>
          )}

          <p className="font-display text-xs tracking-[0.3em] text-amber-400 uppercase">
            {PILOT_PROFILE.callsign} · Ready for Launch
          </p>
          <h1 className="mt-4 max-w-3xl text-3xl font-extrabold tracking-tight text-slate-50 sm:text-5xl md:text-6xl">
            Interactive 3D Portfolio
          </h1>
          <p className="mt-4 max-w-xl text-sm leading-relaxed text-slate-300 sm:text-base">
            {PILOT_PROFILE.tagline}. Built with React, TypeScript, Three.js,
            and GLSL shaders.
          </p>

          <div className="mt-8 flex flex-wrap items-center justify-center gap-3">
            <a
              href="#projects"
              className="inline-flex items-center gap-2 rounded-lg bg-cyan-300 px-5 py-2.5 text-xs font-semibold tracking-wider text-[#050814] uppercase transition-colors hover:bg-amber-300"
            >
              Explore Galaxy
              <ArrowDown className="h-3.5 w-3.5" aria-hidden="true" />
            </a>
            <a
              href="#contact"
              className="inline-flex items-center gap-2 rounded-lg border border-cyan-400/35 px-5 py-2.5 text-xs font-semibold tracking-wider text-cyan-200 uppercase transition-colors hover:border-amber-400/60 hover:text-amber-200"
            >
              Send Transmission
            </a>
          </div>
        </section>

        {/* BIO — Pilot Profile & Stardust Face placeholder */}
        <section
          id="bio"
          className="border-t border-cyan-400/15 py-20"
          aria-labelledby="bio-heading"
        >
          <div className="grid gap-10 md:grid-cols-2 md:items-center">
            <div>
              <p className="font-display text-xs tracking-[0.25em] text-cyan-300 uppercase">
                Sector 01 · Pilot Profile
              </p>
              <h2
                id="bio-heading"
                className="mt-2 text-2xl font-bold text-slate-50 sm:text-3xl"
              >
                {PILOT_PROFILE.name}
              </h2>
              <p className="mt-4 text-sm leading-relaxed text-slate-300 sm:text-base">
                {PILOT_PROFILE.bio}
              </p>
              <p className="mt-4 text-xs tracking-wider text-amber-300 uppercase">
                {PILOT_PROFILE.location}
              </p>
            </div>

            <div className="flex flex-col items-center justify-center rounded-2xl border border-cyan-400/20 bg-[#0a1026]/80 p-8 text-center">
              <Sparkles
                className="h-10 w-10 text-cyan-300"
                aria-hidden="true"
              />
              <p className="mt-3 text-xs tracking-widest text-slate-300 uppercase">
                Stardust Face &amp; Signature Slot
              </p>
              <p className="mt-1 text-xs text-slate-400">
                Add photo and stylised SVG to <code>assets/</code> for Phase 4.
              </p>
            </div>
          </div>
        </section>

        {/* PROJECTS — Spiral Galaxy placeholder */}
        <section
          id="projects"
          className="border-t border-cyan-400/15 py-20"
          aria-labelledby="projects-heading"
        >
          <p className="font-display text-xs tracking-[0.25em] text-cyan-300 uppercase">
            Sector 02 · Spiral Galaxy
          </p>
          <h2
            id="projects-heading"
            className="mt-2 text-2xl font-bold text-slate-50 sm:text-3xl"
          >
            Selected Missions
          </h2>
          <p className="mt-2 max-w-xl text-sm text-slate-300">
            Select any planet card to open its scan report HUD panel.
          </p>

          <div className="mt-8 grid gap-4 sm:grid-cols-2">
            {PROJECTS.map((project) => (
              <button
                key={project.id}
                type="button"
                onClick={() => setSelectedProject(project)}
                className="group rounded-2xl border border-cyan-400/20 bg-[#0a1026]/80 p-6 text-left transition-colors hover:border-cyan-300/60 hover:bg-[#111a3b]/70"
              >
                <div className="flex items-center justify-between">
                  <span
                    className={`font-display text-xs tracking-[0.2em] uppercase ${
                      project.sectorColor === 'amber'
                        ? 'text-amber-400'
                        : 'text-cyan-300'
                    }`}
                  >
                    {project.code}
                  </span>
                  <span className="text-xs text-slate-400 group-hover:text-cyan-200">
                    Open Scan →
                  </span>
                </div>
                <h3 className="mt-3 text-lg font-bold text-slate-50">
                  {project.title}
                </h3>
                <p className="mt-2 text-sm text-slate-300">{project.summary}</p>
                <ul className="mt-4 flex flex-wrap gap-1.5">
                  {project.tech.map((item) => (
                    <li
                      key={item}
                      className="rounded-full border border-cyan-400/15 bg-cyan-950/30 px-2.5 py-0.5 text-[11px] text-cyan-100"
                    >
                      {item}
                    </li>
                  ))}
                </ul>
              </button>
            ))}
          </div>
        </section>

        {/* SKILLS — Constellations */}
        <section
          id="skills"
          className="border-t border-cyan-400/15 py-20"
          aria-labelledby="skills-heading"
        >
          <p className="font-display text-xs tracking-[0.25em] text-cyan-300 uppercase">
            Sector 03 · Constellations
          </p>
          <h2
            id="skills-heading"
            className="mt-2 text-2xl font-bold text-slate-50 sm:text-3xl"
          >
            Core Systems
          </h2>

          <div className="mt-8 grid gap-4 md:grid-cols-3">
            {SKILL_GROUPS.map((group) => (
              <div
                key={group.name}
                className="rounded-2xl border border-cyan-400/20 bg-[#0a1026]/80 p-5"
              >
                <h3 className="font-display text-sm font-semibold tracking-wider text-amber-300 uppercase">
                  {group.name}
                </h3>
                <ul className="mt-3 flex flex-wrap gap-2">
                  {group.skills.map((skill) => (
                    <li
                      key={skill}
                      className="rounded-full border border-cyan-400/20 bg-cyan-950/25 px-3 py-1 text-xs text-slate-200"
                    >
                      {skill}
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
        </section>

        {/* CONTACT — Transmission Finale */}
        <section
          id="contact"
          className="border-t border-cyan-400/15 py-20 text-center"
          aria-labelledby="contact-heading"
        >
          <Radio
            className="mx-auto h-8 w-8 text-amber-400"
            aria-hidden="true"
          />
          <p className="font-display mt-3 text-xs tracking-[0.25em] text-cyan-300 uppercase">
            Sector 04 · Open Channel
          </p>
          <h2
            id="contact-heading"
            className="mt-2 text-2xl font-bold text-slate-50 sm:text-3xl"
          >
            Send a Transmission
          </h2>
          <p className="mx-auto mt-3 max-w-md text-sm text-slate-300">
            Ready to collaborate on interactive web experiences or 3D
            interfaces? Reach out on any frequency below.
          </p>

          <div className="mt-7 flex flex-wrap items-center justify-center gap-3">
            <a
              href={CONTACT_LINKS.email}
              className="inline-flex items-center gap-2 rounded-lg bg-cyan-300 px-5 py-2.5 text-xs font-semibold tracking-wider text-[#050814] uppercase transition-colors hover:bg-amber-300"
            >
              <Mail className="h-3.5 w-3.5" aria-hidden="true" />
              Say Hello
            </a>
            <a
              href={CONTACT_LINKS.github}
              target="_blank"
              rel="noreferrer"
              className="rounded-lg border border-cyan-400/35 px-4 py-2.5 text-xs font-semibold tracking-wider text-cyan-200 uppercase transition-colors hover:border-amber-400/60 hover:text-amber-200"
            >
              GitHub
            </a>
            <a
              href={CONTACT_LINKS.linkedin}
              target="_blank"
              rel="noreferrer"
              className="rounded-lg border border-cyan-400/35 px-4 py-2.5 text-xs font-semibold tracking-wider text-cyan-200 uppercase transition-colors hover:border-amber-400/60 hover:text-amber-200"
            >
              LinkedIn
            </a>
          </div>
        </section>
      </main>

      <footer className="border-t border-cyan-400/10 py-6 text-center text-xs text-slate-400">
        Starship Commander Portfolio · Skeleton Build
      </footer>

      <ProjectModal
        project={selectedProject}
        onClose={() => setSelectedProject(null)}
      />
    </div>
  );
}
