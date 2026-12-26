---
name: build-feature
description: End-to-end workflow for building one portfolio feature: plan, build, verify, review, commit, and update memory docs.
---

# Build Feature

1. **Context:** Read `docs/STATE.md` and `docs/plan.md`.
2. **Plan:** Define the minimal scope, files to touch, and acceptance criteria. Ensure no two writing agents edit the same file. Reuse existing external libraries/packages rather than reinventing common features.
3. **Build:** Implement the feature (delegate 3D/shaders to `scene-builder` and HTML/HUD/a11y to `ui-builder` when splitting work).
4. **Verify:** Run the `verify` skill (typecheck, lint, build, tests, browser check at desktop and 375px, console errors, keyboard navigation).
5. **Review:** Run `reviewer` (read-only) to inspect the diff for bugs, rule violations, and regressions. Fix any issues found.
6. **Commit:** Commit the working changes with a clear message.
7. **Memory:** Update `docs/STATE.md` (done, next, blocked), and add entries to `docs/DECISIONS.md` or `docs/LESSONS.md` if applicable.
