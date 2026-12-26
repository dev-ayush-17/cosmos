# Decisions

- **2026-12-25 — Theme:** Starship Commander (deep navy-black base, ice cyan HUD, warm amber highlights; Orbitron headings, Inter body).
- **2026-12-25 — Hero object:** Interactive black hole (with lensing and cursor reactions added iteratively).
- **2026-12-25 — Core stack:** Vite, React, TypeScript, Three.js, React Three Fiber 9, Drei 10, GLSL, GSAP, Lenis, Tailwind CSS, Vercel.
- **2026-12-26 — Agent setup:** Narrow custom agents (`scene-builder`, `ui-builder`, read-only `reviewer`) with non-overlapping file ownership.
- **2026-12-26 — Libraries:** Prefer well-maintained external libraries/packages instead of reinventing common functionality.
- **2026-12-26 — Plugins:**
  - `DietrichGebert/ponytail` — **installed** via `/snap/bin/agy plugin install` (7 skills, user scope). Code simplicity only (must not cut planned visual effects); `AGENTS.md` and `.agents/rules/*` always take precedence on any conflict.
  - `obra/superpowers` — **approved**, install failed once due to GitHub port 443 timeout; retry when network is steady. `AGENTS.md` and `.agents/rules/*` always take precedence on any conflict.
- **2026-12-26 — Framework:** Staying with **Vite + React + TypeScript** over Next.js for faster 3D/WebGL iteration and zero SSR/hydration friction with R3F 9, Drei 10, GSAP, and Lenis. If we later add the optional AI orb backend, a Vercel serverless function (`/api/*`) covers it cleanly.
- **2026-12-26 — Visual refinement (Anti-AI cosmic direction):** Moved from tinted navy + neon cyan/amber game-HUD cards to a **true black (`#000000`)** canvas with calm, luminous celestial accents (**Aurora Teal `#7DD3D8`**, **Solar Ochre `#D4A574`**, **Starlight Ivory `#F0EEE9`**), **Space Grotesk + Inter** typography in sentence case, asymmetric layout, and hairline index rows instead of generic rounded cards and ALL-CAPS eyebrows.
- **2026-12-26 — Skills installed (project scope, `.agents/skills/`):**
  - `vercel-labs/agent-skills`: `vercel-react-best-practices`, `web-design-guidelines` (security scan: Safe / 0 alerts).
  - `anthropics/skills`: `frontend-design` (security scan: Safe / 0 alerts).
  - `CloudAI-X/threejs-skills` — **approved**, clone timed out twice on GitHub port 443; retry later.
