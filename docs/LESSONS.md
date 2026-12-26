# Lessons

- **GLSL `pow(negative, y)` NaN bug:** Never pass potentially negative signed values (like `p.y` or dot products) into `pow(x, 2.0)` — use `x * x` instead, since strict ANGLE/Metal/mobile drivers evaluate `pow(neg, y)` as NaN.
- **WebGL context restoration:** Unmounting `<Canvas>` inside `webglcontextlost` prevents `webglcontextrestored` from firing. Keep `<Canvas>` mounted (hide via CSS `invisible`) and overlay the fallback UI.
- **GLSL `smoothstep(edge0, edge1, x)` order:** `edge0 >= edge1` is undefined behavior in GLSL ES — write `1.0 - smoothstep(0.0, size, d)` instead of `smoothstep(size, 0.0, d)`.
- **Instanced `ShaderMaterial` + `instanceColor`:** Guard `instanceColor` with `#ifdef USE_INSTANCING_COLOR` inside custom vertex shaders so the shader compiles cleanly before `setColorAt()` initializes the attribute buffer.
- **Additive instanced stars around a black hole:** With `depthTest: false`, particles passing behind the event horizon (`zLocal < 0`) shine straight through the shadow unless explicitly occluded by projected shadow radius.
- **Discrete volumetric marching vs analytic plane crossing:** Marching fixed steps through a thin accretion disk creates zebra contour banding and split halves. Integrate pure geodesic motion with zero FBM inside the loop and sample the disk ONLY at exact interpolated `y = 0` plane crossings (`prevY → pos.y`) — eliminates banding completely and runs much faster.
