---
name: deploy
description: Safe deployment workflow: run verification checks, deploy preview, get user approval, publish to production, and run a live smoke test.
---

# Deploy

1. **Checks:** Run the `verify` skill and confirm everything passes with output shown.
2. **Preview:** Deploy a preview build (e.g., Vercel preview URL) and share the link.
3. **Approval:** Ask the user for explicit approval before publishing to production.
4. **Production:** Deploy to production only after approval.
5. **Smoke test:** Load the live production URL, check desktop and 375px viewports, confirm zero console errors, and verify primary links/interactions work.
6. **Memory:** Record the deployed URL and status in `docs/STATE.md`.
