# Lessons

- **GLSL `pow(negative, y)` NaN bug:** Never pass potentially negative signed values (like `p.y` or dot products) into `pow(x, 2.0)` — use `x * x` instead, since strict ANGLE/Metal/mobile drivers evaluate `pow(neg, y)` as NaN.
- **WebGL context restoration:** Unmounting `<Canvas>` inside `webglcontextlost` prevents `webglcontextrestored` from firing. Keep `<Canvas>` mounted (hide via CSS `invisible`) and overlay the fallback UI.
- **Portrait mobile raymarch framing:** Fixed camera distances clip black holes horizontally on 375px portrait screens — scale `camDist` dynamically using `aspect.x`.
