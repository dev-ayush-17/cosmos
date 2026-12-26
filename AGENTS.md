# AGENTS.md — Starship Commander 3D Portfolio

## Goal
Build a **Starship Commander** themed interactive 3D portfolio featuring an interactive black hole hero, scroll-driven stardust face & signature bio, spiral galaxy projects with scan-report HUD panels, skill constellations, and a contact transmission finale.

## Priority Order (when instructions clash)
1. Security (no secrets in git, no unsafe bypasses)
2. User's explicit request
3. This `AGENTS.md`
4. `docs/plan.md`
5. Installed skills

## Stack
- **App:** Vite, React, TypeScript
- **3D:** Three.js, React Three Fiber 9, Drei 10, GLSL shaders
- **Motion & UI:** GSAP, Lenis, Tailwind CSS
- **Fonts & Theme:** Orbitron (headings), Inter (body); deep navy-black base, ice cyan HUD, warm amber highlights
- **Hosting:** Vercel (preview + production)

## Commands
(To be finalized when the Vite app is scaffolded)
- Install: `npm install`
- Dev server: `npm run dev`
- Typecheck: `npx tsc --noEmit`
- Lint: `npm run lint`
- Build: `npm run build`
- Tests: `npm test`

## Folder Map
- `docs/` — plan, `STATE.md`, `DECISIONS.md`, `LESSONS.md`
- `assets/` — source face photo, signature SVG, references (to be added)
- `src/scene/` — 3D scenes, shaders, R3F components (to be created)
- `src/ui/` — HTML layout, HUD panels, accessibility, styles (to be created)
- `.agents/` — project rules, skills, and custom agents

## Docs & Workflow
- Always read `docs/STATE.md` at the start of a task and update it at the end.
- Record design/tech choices in `docs/DECISIONS.md` and gotchas in `docs/LESSONS.md`.
- Plan first, build one feature per session, verify, review, and commit working steps.
