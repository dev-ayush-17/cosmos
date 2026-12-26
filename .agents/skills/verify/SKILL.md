---
name: verify
description: Verify the app with typecheck, lint, build, tests, browser checks at desktop and 375px mobile widths, console error checks, and keyboard accessibility.
---

# Verify

Run all available checks and show the actual output:

1. **Typecheck:** `npx tsc --noEmit`
2. **Lint:** `npm run lint`
3. **Build:** `npm run build`
4. **Tests:** `npm test` (if configured)
5. **Browser check:**
   - Check desktop viewport (e.g., 1440×900) and mobile viewport (375px wide).
   - Confirm zero uncaught console errors or page errors.
   - Verify keyboard navigation (Tab order, Enter/Space activation, Escape to close modals/HUD panels, visible focus states).
   - Verify `prefers-reduced-motion` does not break layout or usability.
