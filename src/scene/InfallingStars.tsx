import { useCallback, useEffect, useMemo, useRef } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import * as THREE from 'three';

const PARTICLE_COUNT = 160;
const INNER_NORM = 0.20; // Shadow rim relative to viewport height
const OUTER_NORM = 0.82; // Outer inspiraling capture zone

// Shared helper matching blackHole.ts horizontal center offset across all viewports
export function getBlackHoleCenterOffset(width: number): number {
  if (width >= 1280) return 0.18;
  if (width >= 1024) return 0.15;
  if (width >= 640) return 0.08;
  return 0.0;
}

const SPARK_VERTEX_SHADER = /* glsl */ `
  varying vec2 vUv;
  varying vec3 vColor;

  void main() {
    vUv = uv;
    #ifdef USE_INSTANCING_COLOR
      vColor = instanceColor;
    #else
      vColor = vec3(1.0);
    #endif
    vec4 worldPos = modelMatrix * instanceMatrix * vec4(position, 1.0);
    gl_Position = projectionMatrix * viewMatrix * worldPos;
  }
`;

const SPARK_FRAGMENT_SHADER = /* glsl */ `
  precision mediump float;

  varying vec2 vUv;
  varying vec3 vColor;

  void main() {
    vec2 centered = (vUv - 0.5) * 2.0;
    float r = length(centered);
    if (r > 1.0) discard;
    float core = exp(-r * r * 7.5);
    float glow = exp(-r * r * 2.4) * 0.45;
    float alpha = (core + glow) * (1.0 - smoothstep(0.65, 1.0, r));
    gl_FragColor = vec4(vColor * alpha, alpha);
  }
`;

interface OrbitalSeed {
  radius: number;
  angle: number;
  speed: number;
  infallRate: number;
  tiltX: number;
  tiltZ: number;
  heightOffset: number;
  baseScale: number;
  phase: number;
  isCool: boolean;
}

function seeded(index: number, salt: number): number {
  const x = Math.sin(index * 127.1 + salt * 311.7) * 43758.5453;
  return x - Math.floor(x);
}

// Pre-allocated scratch objects outside React render loop (zero GC in useFrame)
const dummy = new THREE.Object3D();
const tempColor = new THREE.Color();
const COOL_COLOR = new THREE.Color('#7dd3d8');
const WARM_COLOR = new THREE.Color('#f0eee9');
const OCHRE_COLOR = new THREE.Color('#d4a574');

interface InfallingStarsProps {
  reducedMotion: boolean;
  pointerCurrentRef: React.MutableRefObject<{ x: number; y: number }>;
  scrollRef: React.MutableRefObject<number>;
}

export function InfallingStars({
  reducedMotion,
  pointerCurrentRef,
  scrollRef,
}: InfallingStarsProps) {
  const meshRef = useRef<THREE.InstancedMesh>(null);
  const { size, viewport, invalidate } = useThree();

  // Soft radial glow billboard quad (2 triangles × 160 = 320 tris total — zero lag)
  const geometry = useMemo(() => new THREE.PlaneGeometry(0.016, 0.016), []);
  const material = useMemo(
    () =>
      new THREE.ShaderMaterial({
        vertexShader: SPARK_VERTEX_SHADER,
        fragmentShader: SPARK_FRAGMENT_SHADER,
        transparent: true,
        depthTest: false,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
      }),
    [],
  );

  const orbits = useMemo<OrbitalSeed[]>(() => {
    const list: OrbitalSeed[] = [];
    for (let i = 0; i < PARTICLE_COUNT; i++) {
      list.push({
        radius: INNER_NORM + seeded(i, 1) * (OUTER_NORM - INNER_NORM),
        angle: seeded(i, 2) * Math.PI * 2,
        speed: 0.42 + seeded(i, 3) * 0.58,
        infallRate: 0.020 + seeded(i, 4) * 0.044,
        tiltX: (seeded(i, 5) - 0.5) * 0.36,
        tiltZ: -0.16 + (seeded(i, 6) - 0.5) * 0.14,
        heightOffset: (seeded(i, 7) - 0.5) * 0.035,
        baseScale: 0.55 + seeded(i, 8) * 1.15,
        phase: seeded(i, 9),
        isCool: seeded(i, 10) < 0.32,
      });
    }
    return list;
  }, []);

  // Dispose GPU geometry, material, and instanced buffers on unmount
  useEffect(() => {
    const mesh = meshRef.current;
    return () => {
      geometry.dispose();
      material.dispose();
      mesh?.dispose();
    };
  }, [geometry, material]);

  const updateInstances = useCallback(
    (delta: number, advance: boolean) => {
      const mesh = meshRef.current;
      if (!mesh) return;

      const aspect = size.width / Math.max(size.height, 1);
      const centerX = getBlackHoleCenterOffset(size.width) * viewport.width;
      const unitScale = viewport.height;

      // Mirror shader portrait pullback + scroll pullback so sparks stay locked to horizon
      const portraitPullback = Math.max(1.0, 1.32 / Math.max(aspect, 0.48));
      const scrollScale = 11.6 / (11.6 + scrollRef.current * 2.8);
      const worldScale = (unitScale / portraitPullback) * scrollScale;

      // Match smoothed pointer parallax (never snaps raw target)
      const parallaxX = pointerCurrentRef.current.x * 0.022 * worldScale;
      const parallaxY = pointerCurrentRef.current.y * 0.015 * worldScale;

      // Projected event horizon shadow radius in world units for back-side occlusion
      const shadowR = 0.195 * worldScale;

      for (let i = 0; i < PARTICLE_COUNT; i++) {
        const o = orbits[i];

        if (advance) {
          const rFactor = 1 / Math.max(o.radius, 0.18);
          o.angle += o.speed * Math.pow(rFactor, 0.72) * delta * 0.42;
          o.radius -= o.infallRate * (0.55 + rFactor * 0.25) * delta;

          if (o.radius <= INNER_NORM) {
            o.radius = OUTER_NORM - 0.04 * seeded(i, 11);
            o.angle = seeded(i, 12) * Math.PI * 2 + o.phase * 4.0;
          }
        }

        const normR = (o.radius - INNER_NORM) / (OUTER_NORM - INNER_NORM);
        const fadeIn = Math.min(Math.max((1 - normR) / 0.16, 0), 1);
        const fadeOut = Math.min(Math.max(normR / 0.14, 0), 1);
        const life = fadeIn * fadeOut;

        const rWorld = o.radius * worldScale;
        const xLocal = Math.cos(o.angle) * rWorld;
        const zLocal = Math.sin(o.angle) * rWorld;
        const yLocal = (o.heightOffset * worldScale + zLocal * o.tiltX) * 0.56;

        const cosT = Math.cos(o.tiltZ);
        const sinT = Math.sin(o.tiltZ);
        const xRot = xLocal * cosT - yLocal * sinT;
        const yRot = xLocal * sinT + yLocal * cosT;

        const zFactor = 1 / (1 + (zLocal / Math.max(worldScale, 0.01)) * 0.28);
        const px = xRot * zFactor;
        const py = yRot * zFactor;

        // Occlude sparks passing BEHIND the event horizon shadow (keeps void pure #000)
        let occlusion = 1.0;
        if (zLocal < 0) {
          const distFromShadow = Math.hypot(px, py);
          occlusion = Math.min(Math.max((distFromShadow - shadowR * 0.88) / (shadowR * 0.28), 0), 1);
        }

        dummy.position.set(px + centerX + parallaxX, py + parallaxY, 0);

        // Smooth tangential spaghettification as sparks approach the horizon
        const stretch = 1.0 + (1.0 - normR) * 3.6;
        const s = o.baseScale * (0.45 + life * 0.85) * zFactor;
        dummy.scale.set(s * stretch, s * 0.78, 1);

        const tx = -Math.sin(o.angle);
        const ty = Math.cos(o.angle) * o.tiltX * 0.56;
        dummy.rotation.set(0, 0, Math.atan2(ty, tx) + o.tiltZ);

        dummy.updateMatrix();
        mesh.setMatrixAt(i, dummy.matrix);

        if (o.isCool) {
          tempColor.lerpColors(OCHRE_COLOR, COOL_COLOR, normR);
        } else {
          tempColor.lerpColors(OCHRE_COLOR, WARM_COLOR, Math.min(normR * 1.15, 1));
        }
        tempColor.multiplyScalar(life * occlusion * 0.85);
        mesh.setColorAt(i, tempColor);
      }

      mesh.instanceMatrix.needsUpdate = true;
      if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
    },
    [orbits, pointerCurrentRef, scrollRef, size.height, size.width, viewport.height, viewport.width],
  );

  // Sync static initial/resized frame without running on unrelated re-renders
  useEffect(() => {
    updateInstances(0, false);
    if (reducedMotion) {
      invalidate();
    }
  }, [invalidate, reducedMotion, updateInstances]);

  useFrame((_, delta) => {
    if (reducedMotion) return;
    updateInstances(Math.min(delta, 0.05), true);
  });

  return (
    <instancedMesh
      ref={meshRef}
      args={[geometry, material, PARTICLE_COUNT]}
      frustumCulled={false}
      renderOrder={1}
    />
  );
}
