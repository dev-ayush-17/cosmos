import { useEffect, useMemo, useRef, useState } from 'react';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import * as THREE from 'three';
import {
  STARFIELD_FRAGMENT_SHADER,
  STARFIELD_VERTEX_SHADER,
} from './shaders/flightLog';
import { SceneErrorBoundary } from './SceneErrorBoundary';

function mulberry32(seed: number) {
  let a = seed;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function createSpiralGalaxyTexture(
  coreColor: string,
  armColor: string,
  outerColor: string,
  seed: number,
  tiltY = 0.44,
): THREE.CanvasTexture {
  const size = 512;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const rand = mulberry32(seed);
  const c = size / 2;

  ctx.clearRect(0, 0, size, size);
  ctx.save();
  ctx.translate(c, c);
  ctx.scale(1, tiltY);

  const halo = ctx.createRadialGradient(0, 0, 8, 0, 0, c * 0.92);
  halo.addColorStop(0.0, coreColor);
  halo.addColorStop(0.22, armColor);
  halo.addColorStop(0.55, outerColor);
  halo.addColorStop(1.0, 'rgba(0,0,0,0)');
  ctx.fillStyle = halo;
  ctx.beginPath();
  ctx.arc(0, 0, c * 0.92, 0, Math.PI * 2);
  ctx.fill();

  const arms = 2;
  for (let a = 0; a < arms; a++) {
    const baseAngle = (a * Math.PI * 2) / arms;
    for (let i = 0; i < 210; i++) {
      const t = i / 210;
      const r = 14 + t * c * 0.78;
      const theta = baseAngle + t * 4.4 + (rand() - 0.5) * 0.55;
      const jitterR = (rand() - 0.5) * (10 + t * 28);
      const x = Math.cos(theta) * (r + jitterR);
      const y = Math.sin(theta) * (r + jitterR);
      const knotR = 6 + rand() * (14 + t * 18);

      const g = ctx.createRadialGradient(x, y, 0, x, y, knotR);
      g.addColorStop(0, i % 5 === 0 ? 'rgba(255,250,242,0.22)' : armColor);
      g.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(x, y, knotR, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  for (let i = 0; i < 160; i++) {
    const r = Math.pow(rand(), 0.75) * c * 0.8;
    const theta = rand() * Math.PI * 2;
    const x = Math.cos(theta) * r;
    const y = Math.sin(theta) * r;
    const sr = 0.7 + rand() * 1.6;
    ctx.fillStyle = `rgba(255, 250, 244, ${(0.25 + rand() * 0.55).toFixed(2)})`;
    ctx.beginPath();
    ctx.arc(x, y, sr, 0, Math.PI * 2);
    ctx.fill();
  }

  const bulge = ctx.createRadialGradient(0, 0, 0, 0, 0, 52);
  bulge.addColorStop(0.0, 'rgba(255,248,232,0.92)');
  bulge.addColorStop(0.32, coreColor);
  bulge.addColorStop(1.0, 'rgba(0,0,0,0)');
  ctx.fillStyle = bulge;
  ctx.beginPath();
  ctx.arc(0, 0, 52, 0, Math.PI * 2);
  ctx.fill();

  ctx.restore();
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

function TelemetryCosmos({
  isMobile,
  reducedMotion,
}: {
  isMobile: boolean;
  reducedMotion: boolean;
}) {
  const { gl } = useThree();
  const groupRef = useRef<THREE.Group | null>(null);

  const galaxies = useMemo(
    () => ({
      a: createSpiralGalaxyTexture(
        'rgba(255,212,162,0.58)',
        'rgba(125,180,224,0.22)',
        'rgba(82,66,138,0.08)',
        101,
        0.44,
      ),
      b: createSpiralGalaxyTexture(
        'rgba(244,218,196,0.52)',
        'rgba(178,132,196,0.22)',
        'rgba(66,84,128,0.07)',
        207,
        0.38,
      ),
      c: createSpiralGalaxyTexture(
        'rgba(220,238,255,0.46)',
        'rgba(110,190,204,0.18)',
        'rgba(58,86,122,0.06)',
        313,
        0.48,
      ),
    }),
    [],
  );

  const { starGeo, starUniforms } = useMemo(() => {
    const count = isMobile ? 1200 : 2400;
    const positions = new Float32Array(count * 3);
    const sizes = new Float32Array(count);
    const phases = new Float32Array(count);
    const speeds = new Float32Array(count);
    const colors = new Float32Array(count * 3);

    const rand = mulberry32(9421);
    const palette = [
      new THREE.Color('#CBE2FF'),
      new THREE.Color('#F5F7FF'),
      new THREE.Color('#FFF6E5'),
      new THREE.Color('#FFD9A8'),
      new THREE.Color('#B4C9FF'),
    ];

    for (let i = 0; i < count; i++) {
      // Wide spherical shell so stars smoothly drift across the entire view
      const r = 18 + rand() * 48;
      const theta = rand() * Math.PI * 2;
      const phi = Math.acos(2 * rand() - 1);
      positions[i * 3] = r * Math.sin(phi) * Math.cos(theta);
      positions[i * 3 + 1] = r * Math.cos(phi) * 0.72;
      positions[i * 3 + 2] = -14 - Math.abs(r * Math.sin(phi) * Math.sin(theta)) * 0.9;

      const isBright = rand() > 0.93;
      sizes[i] = isBright ? 2.5 + rand() * 2.1 : 0.7 + rand() * 1.45;
      phases[i] = rand() * Math.PI * 2;
      speeds[i] = 0.65 + rand() * 2.2;

      const col = palette[Math.floor(rand() * palette.length)];
      colors[i * 3] = col.r;
      colors[i * 3 + 1] = col.g;
      colors[i * 3 + 2] = col.b;
    }

    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    geo.setAttribute('aSize', new THREE.BufferAttribute(sizes, 1));
    geo.setAttribute('aPhase', new THREE.BufferAttribute(phases, 1));
    geo.setAttribute('aSpeed', new THREE.BufferAttribute(speeds, 1));
    geo.setAttribute('aColor', new THREE.BufferAttribute(colors, 3));

    const uniforms = {
      uTime: { value: 0 },
      uPixelRatio: { value: Math.min(2, gl.getPixelRatio()) },
    };

    return { starGeo: geo, starUniforms: uniforms };
  }, [isMobile, gl]);

  useEffect(() => {
    return () => {
      starGeo.dispose();
      galaxies.a.dispose();
      galaxies.b.dispose();
      galaxies.c.dispose();
    };
  }, [starGeo, galaxies]);

  useFrame((state, delta) => {
    if (reducedMotion) return;
    starUniforms.uTime.value = state.clock.elapsedTime;
    if (groupRef.current) {
      const clampedDelta = Math.min(delta, 0.05);
      groupRef.current.rotation.y += clampedDelta * 0.012;
      groupRef.current.rotation.x = Math.sin(state.clock.elapsedTime * 0.07) * 0.025;
    }
  });

  return (
    <group ref={groupRef}>
      <points geometry={starGeo}>
        <shaderMaterial
          vertexShader={STARFIELD_VERTEX_SHADER}
          fragmentShader={STARFIELD_FRAGMENT_SHADER}
          uniforms={starUniforms}
          transparent
          blending={THREE.AdditiveBlending}
          depthWrite={false}
        />
      </points>

      <sprite position={[-15, 5.5, -36]} scale={[24, 24, 1]}>
        <spriteMaterial
          map={galaxies.a}
          rotation={0.42}
          transparent
          opacity={0.48}
          blending={THREE.AdditiveBlending}
          depthWrite={false}
        />
      </sprite>

      <sprite position={[17, -2.5, -40]} scale={[26, 26, 1]}>
        <spriteMaterial
          map={galaxies.b}
          rotation={-0.55}
          transparent
          opacity={0.44}
          blending={THREE.AdditiveBlending}
          depthWrite={false}
        />
      </sprite>

      <sprite position={[-8, -10.5, -44]} scale={[22, 22, 1]}>
        <spriteMaterial
          map={galaxies.c}
          rotation={0.28}
          transparent
          opacity={0.40}
          blending={THREE.AdditiveBlending}
          depthWrite={false}
        />
      </sprite>
    </group>
  );
}

/**
 * Lazy-loaded 3D Flight Log deep-space backdrop for Live Telemetry.
 * Keeps <Canvas> mounted on webglcontextlost so recovery works cleanly.
 */
export default function TelemetrySpaceScene() {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const [inView, setInView] = useState(true);
  const [contextLost, setContextLost] = useState(false);

  const isMobile =
    typeof window !== 'undefined' ? window.innerWidth < 768 : false;
  const reducedMotion =
    typeof window !== 'undefined' &&
    typeof window.matchMedia === 'function' &&
    window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  useEffect(() => {
    const el = containerRef.current;
    if (!el || typeof IntersectionObserver === 'undefined') return;
    const observer = new IntersectionObserver(
      ([entry]) => setInView(Boolean(entry?.isIntersecting)),
      { threshold: 0.02 },
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  return (
    <div
      ref={containerRef}
      aria-hidden="true"
      className="pointer-events-none absolute inset-0 overflow-hidden bg-black"
    >
      <div className={contextLost ? 'invisible h-full w-full' : 'h-full w-full'}>
        <SceneErrorBoundary fallback={null}>
          <Canvas
            dpr={[1, 1.5]}
            camera={{ position: [0, 0, 12], fov: 50, near: 0.1, far: 160 }}
            frameloop={inView && !reducedMotion ? 'always' : 'demand'}
            gl={{
              antialias: false,
              alpha: false,
              powerPreference: 'high-performance',
            }}
            onCreated={({ gl }) => {
              gl.setClearColor('#000000', 1);
              const dom = gl.domElement;
              dom.addEventListener('webglcontextlost', (e) => {
                e.preventDefault();
                setContextLost(true);
              });
              dom.addEventListener('webglcontextrestored', () => {
                setContextLost(false);
              });
            }}
          >
            <TelemetryCosmos isMobile={isMobile} reducedMotion={reducedMotion} />
          </Canvas>
        </SceneErrorBoundary>
      </div>
    </div>
  );
}
