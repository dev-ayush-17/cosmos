---
trigger: glob
globs: **/*.tsx
---

# Three.js & React Three Fiber Rules

- **No allocations inside `useFrame`:** reuse vectors, matrices, colors, and quaternions created outside the loop.
- **Instancing:** use `InstancedMesh` (or custom buffer geometry/points) for repeated objects.
- **Dispose resources:** properly dispose geometries, materials, and textures on unmount or replacement.
- **Lazy-load the 3D scene:** wrap heavy `<Canvas>` / scene modules in `React.lazy` + `Suspense` so initial HTML renders fast.
- **Respect reduced motion:** honor `prefers-reduced-motion: reduce` by disabling or simplifying continuous animations and camera motion.
- **Keep text in HTML:** render readable text, headings, labels, and HUD panels in accessible HTML/DOM rather than inside WebGL canvases.
