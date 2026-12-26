3D Portfolio Plan
Working note, 25 December 2026
Locked in
• Hero: a highly interactive 3D object. My suggestion: a helix that twists, pulls apart and reacts to the cursor or touch.
• Bio: my face starts as scattered particles and forms as the visitor scrolls. My signature is written underneath as the face builds. Use a stylised signature, not the one on official documents.
• Projects: arranged in a spiral. Clicking one opens its own sci-fi info panel, like an Iron Man style HUD.
Ideas to add
Worth doing first
• Boot sequence: a short, skippable loader where particles form my initials.
• Camera dive: on project click, the camera flies to the card, the rest dims, then the panel assembles line by line.
• HUD panel contents: problem, my role, tech used, a short demo clip, live link and code link.
• Quick view: a button that shows a plain, fast version for recruiters in a hurry.
Good extras
• Command palette: press Ctrl+K to jump to any section.
• Skill constellation: hovering a skill lights up the projects that use it.
• Scramble text: headings decode like a terminal.
• Sound: soft interface clicks, muted by default.
• Contact finale: the particles from my face regroup into “Say hello”.
Later, if time allows
• AI assistant: a small orb that answers questions about my work. It needs a backend so the API key stays private.
• Easter egg: a hidden mini game or theme.
Sites to study
• Bruno Simon: a portfolio you drive around.
• Lusion: fluid motion and cursor reactions.
• 3D portfolio examples: a list with notes on each.
• Three.js portfolio examples: includes sci-fi styles.
Build order
1.  Plain site with all content
2.  Particle face and signature
3.  Project spiral and HUD panel
4.  Hero object
5.  Extras, then mobile and speed testing
Still to decide
[ ] Colour theme
[ ] Hero object shape
[ ] List of projects
[ ] Face photo and signature SVG
Theme: Starship Commander (decided)
Astronomy is the world, gaming is how visitors move through it. Deep navy-black base, ice cyan HUD, warm amber highlights. Orbitron for headings, Inter for reading.
• Hero: an interactive black hole (this settles the hero object)
• Bio: pilot profile, stardust face and signature
• Projects: spiral galaxy, each planet opens a scan report
• Skills: constellations
• Contact: send a transmission
Toolkit
• Claude Code or Cursor (now Grok Build): writes and edits the code. Pick one.
• VS Code or your editor: where you review changes.
• Git and GitHub: save every working step so you can roll back.
• Vite, React, TypeScript: the app itself.
• Three.js, React Three Fiber 9, Drei 10: the 3D scene.
• GLSL shaders: black hole and particles.
• GSAP and Lenis: scroll animation and smooth scrolling.
• Tailwind CSS: HUD panels and layout.
• Figma or Inkscape: design sketches and the signature SVG.
• Blender (optional): custom models.
• Chrome DevTools and Lighthouse: speed and mobile checks.
• Vercel: hosting and preview links.
Track
This replaces the earlier build order.
1.  Prepare: write project content, pick a face photo, draw the signature, collect references. Done when everything is in one folder.
2.  Design: sketch each section for desktop and phone. Done when the scroll story reads start to finish.
3.  Skeleton: plain site with all content and theme colours, deployed. Done when the live link works.
4.  Stardust face and signature: done when it runs smoothly on a phone.
5.  Galaxy and scan reports: done when every project opens and closes, by keyboard too.
6.  Black hole hero: start simple, then add lensing and cursor effects.
7.  Extras: boot sequence, camera dive, quick view, contact finale.
8.  Launch: compress assets, test on real devices, add a reduced-motion version.
Working with AI
• Keep a project rules file with the stack, versions, colours and conventions (CLAUDE.md for Claude Code).
• One feature per session. Ask for a plan first, then code.
• Run it, read the changes, commit when it works.
• When stuck, give the error, a screenshot and what you expected.
Antigravity agent playbook
The main agent is your orchestrator. It plans, delegates, checks and reports. You approve plans, review each phase and handle logins.
Step 0: what you do yourself
1.  Install the Antigravity desktop app, the agy CLI, Node.js LTS and Git. Create GitHub and Vercel accounts.
2.  Make a folder starship-portfolio, run git init inside it, and only then add it as an Antigravity project.
3.  Export this note as Markdown and save it as docs/plan.md. Put your photo and signature SVG in assets/.
4.  Set permissions to Request Review, not Turbo. Add Deny rules for command(rm -rf) and command(git push --force).
5.  Pick the Orchestrator model if your plan has it (Pro or Ultra). Otherwise use the default.


11. FINAL VERDICT - THE STARSHIP COMMANDER IS THE FINAL THEME AND ON THE GO PROJECT TO BE BUILT WITH THE PROPER THEMES AND TOOLS. IF EXTERNAL WORK HAS TO BE DONE LIKE ANIMATING OBJECTS ON SOME OTHER SITES, TRY TO DO IT YOURSELF AND IF NOT POSSIBLE THEN ONLY BOTHER ME.