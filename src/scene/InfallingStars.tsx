import { useCallback, useEffect, useMemo, useRef } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import * as THREE from 'three';

const PARTICLE_COUNT = 120;
const INNER_RADIUS = 2.08;
const OUTER_RADIUS = 7.45;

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
    float core = exp(-r * r * 10.5);
    float glow = exp(-r * r * 3.0) * 0.35;
    float alpha = (core + glow) * (1.0 - smoothstep(0.60, 1.0, r));
    gl_FragColor = vec4(vColor * alpha, alpha);
  }
`;

interface OrbitalSeed {
  radius: number;
  angle: number;
  speed: number;
  infallRate: number;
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
const COOL_COLOR = new THREE.Color('#8ecfe0');
const WARM_COLOR = new THREE.Color('#f0eee9');
const OCHRE_COLOR = new THREE.Color('#d4a574');

const camPos = new THREE.Vector3();
const camForward = new THREE.Vector3();
const camRight = new THREE.Vector3();
const camUp = new THREE.Vector3();
const worldUp = new THREE.Vector3(0.22, 1.0, 0.0).normalize();
const pWorld = new THREE.Vector3();
const pNext = new THREE.Vector3();
const relVec = new THREE.Vector3();
const relNext = new THREE.Vector3();

interface InfallingStarsProps {
  reducedMotion: boolean;
  pointerCurrentRef: React.MutableRefObject<{ x: number; y: number }>;
  scrollRef: React.MutableRefObject<number>;
  pulseRef: React.MutableRefObject<number>;
}

export function InfallingStars({
  reducedMotion,
  pointerCurrentRef,
  scrollRef,
  pulseRef,
}: InfallingStarsProps) {
  const meshRef = useRef<THREE.InstancedMesh>(null);
  const { size, viewport, invalidate } = useThree();

  // Crisp 2-triangle pinpoint billboard quad (240 triangles total — silky smooth)
  const geometry = useMemo(() => new THREE.PlaneGeometry(0.010, 0.010), []);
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
        radius: INNER_RADIUS + seeded(i, 1) * (OUTER_RADIUS - INNER_RADIUS),
        angle: seeded(i, 2) * Math.PI * 2,
        speed: 0.48 + seeded(i, 3) * 0.56,
        infallRate: 0.16 + seeded(i, 4) * 0.28,
        heightOffset: (seeded(i, 5) - 0.5) * 0.22,
        baseScale: 0.45 + seeded(i, 6) * 0.85,
        phase: seeded(i, 7),
        isCool: seeded(i, 8) < 0.28,
      });
    }
    return list;
  }, []);

  useEffect(() => {
    const mesh = meshRef.current;
    return () => {
      geometry.dispose();
      material.dispose();
      mesh?.dispose();
    };
  }, [geometry, material]);

  // Project stars through the EXACT same camera basis as blackHole.ts (zero drift/slide)
  const updateInstances = useCallback(
    (delta: number, advance: boolean, elapsedTime: number) => {
      const mesh = meshRef.current;
      if (!mesh) return;

      const aspect = size.width / Math.max(size.height, 1);
      const uCenterOffset = getBlackHoleCenterOffset(size.width);
      const portraitPullback = Math.max(1.0, 1.42 / Math.max(aspect, 0.46));
      const motionScale = reducedMotion ? 0 : 1;
      const time = elapsedTime * motionScale;

      const pulse = pulseRef.current * motionScale;
      const camDist = (23.2 + scrollRef.current * 4.5 - pulse * 1.9) * portraitPullback;
      const yaw = -0.14 + pointerCurrentRef.current.x * 0.42 * motionScale + time * 0.014;
      const pitch = Math.min(
        Math.max(0.245 + pointerCurrentRef.current.y * 0.22 * motionScale + scrollRef.current * 0.08, 0.06),
        0.52,
      );

      camPos.set(
        Math.sin(yaw) * Math.cos(pitch) * camDist,
        Math.sin(pitch) * camDist,
        Math.cos(yaw) * Math.cos(pitch) * camDist,
      );

      camForward.copy(camPos).negate().normalize();
      camRight.crossVectors(camForward, worldUp).normalize();
      camUp.crossVectors(camRight, camForward);

      const focal = 1.65;
      const shadowWorldR = 2.65; // Exact Schwarzschild critical impact parameter (~2.60 * RS)

      for (let i = 0; i < PARTICLE_COUNT; i++) {
        const o = orbits[i];

        if (advance) {
          const speedBoost = 1.0 + pulse * 2.4;
          const rFactor = 1.8 / Math.max(o.radius, 1.2);
          o.angle += o.speed * Math.pow(rFactor, 0.85) * delta * 0.36 * speedBoost;
          o.radius -= o.infallRate * (0.65 + rFactor * 0.45) * delta * (1.0 + pulse * 1.8);

          if (o.radius <= INNER_RADIUS) {
            o.radius = OUTER_RADIUS - 0.18 * seeded(i, 11);
            o.angle = seeded(i, 12) * Math.PI * 2 + o.phase * 4.0;
          }
        }

        const normR = (o.radius - INNER_RADIUS) / (OUTER_RADIUS - INNER_RADIUS);
        const fadeIn = Math.min(Math.max((1 - normR) / 0.16, 0), 1);
        const fadeOut = Math.min(Math.max(normR / 0.14, 0), 1);
        const life = fadeIn * fadeOut;

        pWorld.set(
          Math.cos(o.angle) * o.radius,
          o.heightOffset,
          Math.sin(o.angle) * o.radius,
        );
        // Sample slight tangent offset in 3D to align velocity streak precisely in screen space
        const nextAngle = o.angle + 0.08;
        pNext.set(
          Math.cos(nextAngle) * o.radius,
          o.heightOffset,
          Math.sin(nextAngle) * o.radius,
        );

        relVec.subVectors(pWorld, camPos);
        const depth = relVec.dot(camForward);
        if (depth <= 0.1) {
          dummy.scale.set(0, 0, 0);
          dummy.updateMatrix();
          mesh.setMatrixAt(i, dummy.matrix);
          continue;
        }

        const sx = (relVec.dot(camRight) / depth) * focal + uCenterOffset * aspect;
        const sy = (relVec.dot(camUp) / depth) * focal;

        // Convert shader UV space back to Three.js world space at z = 0
        const worldX = (sx / aspect) * viewport.width;
        const worldY = sy * viewport.height;

        relNext.subVectors(pNext, camPos);
        const depthNext = Math.max(relNext.dot(camForward), 0.1);
        const sxNext = (relNext.dot(camRight) / depthNext) * focal + uCenterOffset * aspect;
        const syNext = (relNext.dot(camUp) / depthNext) * focal;
        const screenAngle = Math.atan2(syNext - sy, sxNext - sx);

        // Occlude sparks traveling behind the event horizon shadow (depth > camDist)
        let occlusion = 1.0;
        if (depth > camDist) {
          const distCenter = Math.hypot(relVec.dot(camRight), relVec.dot(camUp));
          occlusion = Math.min(
            Math.max((distCenter - shadowWorldR * 0.92) / 0.35, 0),
            1,
          );
        }

        dummy.position.set(worldX, worldY, 0);

        const stretch = 1.0 + (1.0 - normR) * 2.6;
        const s = o.baseScale * (0.48 + life * 0.85) * (23.2 / depth);
        dummy.scale.set(s * stretch, s * 0.56, 1);
        dummy.rotation.set(0, 0, screenAngle);

        dummy.updateMatrix();
        mesh.setMatrixAt(i, dummy.matrix);

        if (o.isCool) {
          tempColor.lerpColors(OCHRE_COLOR, COOL_COLOR, normR);
        } else {
          tempColor.lerpColors(OCHRE_COLOR, WARM_COLOR, Math.min(normR * 1.15, 1));
        }
        tempColor.multiplyScalar(life * occlusion * 0.78);
        mesh.setColorAt(i, tempColor);
      }

      mesh.instanceMatrix.needsUpdate = true;
      if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
    },
    [orbits, pointerCurrentRef, pulseRef, reducedMotion, scrollRef, size.height, size.width, viewport.height, viewport.width],
  );

  useEffect(() => {
    updateInstances(0, false, 0);
    if (reducedMotion) {
      invalidate();
    }
    const onScroll = () => {
      if (reducedMotion) {
        updateInstances(0, false, 0);
        invalidate();
      }
    };
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, [invalidate, reducedMotion, updateInstances]);

  useFrame((state, delta) => {
    if (reducedMotion) return;
    updateInstances(Math.min(delta, 0.05), true, state.clock.elapsedTime);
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
