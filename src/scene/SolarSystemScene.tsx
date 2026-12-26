import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import * as THREE from 'three';
import type { OrbitLayer, OrbitLayerId } from '../data/skills';
import {
  PLANET_FRAGMENT_SHADER,
  PLANET_VERTEX_SHADER,
  SUN_FRAGMENT_SHADER,
  SUN_VERTEX_SHADER,
} from './shaders/sun';
import { SceneErrorBoundary } from './SceneErrorBoundary';

function getInitialReducedMotion(): boolean {
  if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') {
    return false;
  }
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

let webglUnavailableCached = false;

/** Deterministic pseudo-random helper for consistent procedural planet surfaces */
function mulberry32(seed: number) {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function hexToRgb(hex: string): [number, number, number] {
  const clean = hex.replace('#', '');
  const n = parseInt(clean, 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

function mixRgb(
  a: [number, number, number],
  b: [number, number, number],
  t: number,
): [number, number, number] {
  const k = Math.max(0, Math.min(1, t));
  return [
    Math.round(a[0] + (b[0] - a[0]) * k),
    Math.round(a[1] + (b[1] - a[1]) * k),
    Math.round(a[2] + (b[2] - a[2]) * k),
  ];
}

/** Generate an equirectangular procedural planet texture on an offscreen canvas */
function createPlanetTexture(
  palette: OrbitLayer['palette'],
  seed: number,
): THREE.CanvasTexture {
  const width = 512;
  const height = 256;
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d')!;
  const rand = mulberry32(seed);

  const base = hexToRgb(palette.base);
  const mid = hexToRgb(palette.mid);
  const high = hexToRgb(palette.high);

  const img = ctx.createImageData(width, height);
  const data = img.data;

  const p1 = rand() * Math.PI * 2;
  const p2 = rand() * Math.PI * 2;
  const p3 = rand() * Math.PI * 2;

  for (let y = 0; y < height; y++) {
    const v = y / height;
    const lat = (v - 0.5) * Math.PI;
    const polar = Math.pow(Math.abs(Math.sin(lat)), 3.2);

    for (let x = 0; x < width; x++) {
      const u = (x / width) * Math.PI * 2;
      let val = 0.5;

      if (palette.style === 'banded') {
        const swirl =
          0.09 * Math.sin(u * 2 + v * 14 + p1) +
          0.045 * Math.sin(u * 5 - v * 22 + p2);
        val =
          0.5 +
          0.34 * Math.sin((v + swirl) * 30 + p1) +
          0.18 * Math.cos((v - swirl * 0.5) * 56 + p2) +
          0.09 * Math.sin(u * 3 + v * 10 + p3);
      } else if (palette.style === 'cloud') {
        val =
          0.48 +
          0.28 * Math.sin(v * 20 + Math.sin(u * 2 + p1) * 1.6) +
          0.2 * Math.cos(u * 3 - v * 12 + p2) +
          0.12 * Math.sin(u * 6 + v * 24 + p3);
      } else if (palette.style === 'crystalline') {
        val =
          0.46 +
          0.26 * Math.sin(u * 3 + v * 8 + p1) * Math.cos(u * 2 - v * 6 + p2) +
          0.19 * Math.sin(u * 7 + v * 14 + p3) +
          polar * 0.28;
      } else if (palette.style === 'iron') {
        val =
          0.42 +
          0.24 * Math.sin(u * 2 + p1) * Math.cos(v * 7 + p2) +
          0.18 * Math.sin(u * 5 + v * 11 + p3) +
          0.11 * Math.cos(u * 11 - v * 17 + p1);
      } else {
        val =
          0.46 +
          0.3 * Math.sin(u * 2 + Math.cos(v * 5 + p1)) * Math.cos(v * 4 + p2) +
          0.18 * Math.sin(u * 5 - v * 9 + p3) +
          polar * 0.34;
      }

      const t = Math.max(0, Math.min(1, val));
      const color =
        t < 0.5 ? mixRgb(base, mid, t * 2) : mixRgb(mid, high, (t - 0.5) * 2);

      const idx = (y * width + x) * 4;
      data[idx] = color[0];
      data[idx + 1] = color[1];
      data[idx + 2] = color[2];
      data[idx + 3] = 255;
    }
  }
  ctx.putImageData(img, 0, 0);

  // Subtle surface craters / atmospheric storm ovals
  const featureCount = palette.style === 'iron' ? 34 : 18;
  for (let i = 0; i < featureCount; i++) {
    const cx = rand() * width;
    const cy = (0.12 + rand() * 0.76) * height;
    const rx =
      (palette.style === 'banded' ? 14 : 4) +
      rand() * (palette.style === 'banded' ? 24 : 13);
    const ry =
      palette.style === 'banded' ? rx * 0.32 : rx * (0.65 + rand() * 0.35);

    ctx.beginPath();
    ctx.ellipse(cx, cy, rx, ry, 0, 0, Math.PI * 2);
    ctx.fillStyle =
      rand() > 0.45
        ? `rgba(${base[0]},${base[1]},${base[2]},${0.18 + rand() * 0.18})`
        : `rgba(${high[0]},${high[1]},${high[2]},${0.14 + rand() * 0.16})`;
    ctx.fill();
  }

  const texture = new THREE.CanvasTexture(canvas);
  texture.wrapS = THREE.RepeatWrapping;
  texture.wrapT = THREE.ClampToEdgeWrapping;
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.needsUpdate = true;
  return texture;
}

/** Soft radial glow sprite texture for solar corona & planet atmospheres */
function createGlowTexture(
  innerColor: string,
  midColor: string,
  outerColor: string,
): THREE.CanvasTexture {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const half = size / 2;

  const grad = ctx.createRadialGradient(half, half, 0, half, half, half);
  grad.addColorStop(0.0, innerColor);
  grad.addColorStop(0.22, midColor);
  grad.addColorStop(0.5, outerColor);
  grad.addColorStop(1.0, 'rgba(0, 0, 0, 0)');

  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.needsUpdate = true;
  return texture;
}

/** Soft tiny circular dust sprite for shiny orbital dust grains */
function createDustSpriteTexture(): THREE.CanvasTexture {
  const size = 64;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const half = size / 2;

  const grad = ctx.createRadialGradient(half, half, 0, half, half, half);
  grad.addColorStop(0.0, 'rgba(255, 255, 255, 1.0)');
  grad.addColorStop(0.28, 'rgba(255, 255, 255, 0.72)');
  grad.addColorStop(0.6, 'rgba(255, 255, 255, 0.16)');
  grad.addColorStop(1.0, 'rgba(0, 0, 0, 0)');

  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.needsUpdate = true;
  return texture;
}

/** Soft concentric dust ring texture for the gas giant */
function createPlanetaryRingTexture(hex: string): THREE.CanvasTexture {
  const width = 256;
  const height = 16;
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d')!;
  const [r, g, b] = hexToRgb(hex);

  for (let x = 0; x < width; x++) {
    const t = x / width;
    const envelope = Math.sin(t * Math.PI);
    const cassiniGap = t > 0.56 && t < 0.64 ? 0.12 : 1;
    const bands = 0.58 + 0.42 * Math.sin(t * 72) * Math.cos(t * 23);
    const alpha = Math.max(0, Math.min(1, envelope * cassiniGap * bands * 0.78));
    ctx.fillStyle = `rgba(${r},${g},${b},${alpha.toFixed(3)})`;
    ctx.fillRect(x, 0, 1, height);
  }

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.needsUpdate = true;
  return texture;
}

/** Soft radial band texture for glowing dusty orbit ribbons */
function createOrbitSheenTexture(hex: string): THREE.CanvasTexture {
  const width = 128;
  const height = 8;
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d')!;
  const [r, g, b] = hexToRgb(hex);

  const grad = ctx.createLinearGradient(0, 0, width, 0);
  grad.addColorStop(0.0, `rgba(${r},${g},${b},0)`);
  grad.addColorStop(0.22, `rgba(${r},${g},${b},0.16)`);
  grad.addColorStop(0.4, `rgba(${r},${g},${b},0.42)`);
  grad.addColorStop(0.5, 'rgba(255,253,248,0.88)');
  grad.addColorStop(0.6, `rgba(${r},${g},${b},0.42)`);
  grad.addColorStop(0.78, `rgba(${r},${g},${b},0.16)`);
  grad.addColorStop(1.0, `rgba(${r},${g},${b},0)`);

  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, width, height);

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.needsUpdate = true;
  return texture;
}

/** Compute an orbital plane ellipse point in local (unrotated) orbital coordinates */
function sampleEllipse(semiMajor: number, eccentricity: number, angle: number) {
  const semiMinor = semiMajor * Math.sqrt(1 - eccentricity * eccentricity);
  const focusOffset = semiMajor * eccentricity;
  return {
    x: Math.cos(angle) * semiMajor - focusOffset,
    z: Math.sin(angle) * semiMinor,
  };
}

/** Deep-space pinpoint starfield + faint inclined galactic dust band */
function DeepStarfield({ dustTex }: { dustTex: THREE.CanvasTexture }) {
  const { geometry, material } = useMemo(() => {
    const count = 1350;
    const positions = new Float32Array(count * 3);
    const colors = new Float32Array(count * 3);
    const rand = mulberry32(4099);

    const palette: Array<[number, number, number]> = [
      [0.82, 0.9, 1.0],
      [0.96, 0.95, 0.92],
      [1.0, 0.89, 0.72],
      [0.72, 0.86, 0.98],
    ];

    for (let i = 0; i < count; i++) {
      const r = 20 + rand() * 34;
      const theta = rand() * Math.PI * 2;
      const inBand = i < count * 0.3;
      const phi = inBand
        ? Math.PI * 0.5 + (rand() - 0.5) * 0.42
        : Math.acos(2 * rand() - 1);

      let x = r * Math.sin(phi) * Math.cos(theta);
      let y = r * Math.cos(phi);
      let z = r * Math.sin(phi) * Math.sin(theta);

      if (inBand) {
        const tilt = 0.48;
        const ny = y * Math.cos(tilt) - z * Math.sin(tilt);
        const nz = y * Math.sin(tilt) + z * Math.cos(tilt);
        y = ny;
        z = nz;
      }

      positions[i * 3] = x;
      positions[i * 3 + 1] = y;
      positions[i * 3 + 2] = z;

      const base = palette[Math.floor(rand() * palette.length)];
      const brightness = inBand
        ? 0.22 + Math.pow(rand(), 1.8) * 0.58
        : 0.3 + Math.pow(rand(), 2.2) * 0.7;
      colors[i * 3] = base[0] * brightness;
      colors[i * 3 + 1] = base[1] * brightness;
      colors[i * 3 + 2] = base[2] * brightness;
    }

    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));

    const mat = new THREE.PointsMaterial({
      size: 0.14,
      map: dustTex,
      sizeAttenuation: true,
      vertexColors: true,
      transparent: true,
      opacity: 0.88,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });

    return { geometry: geo, material: mat };
  }, [dustTex]);

  useEffect(() => {
    return () => {
      geometry.dispose();
      material.dispose();
    };
  }, [geometry, material]);

  return <points geometry={geometry} material={material} />;
}

/** Soft procedural cosmic nebula cloud sprite texture */
function createNebulaCloudTexture(
  r: number,
  g: number,
  b: number,
  seed: number,
): THREE.CanvasTexture {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const rand = mulberry32(seed);

  for (let i = 0; i < 14; i++) {
    const cx = size * (0.28 + rand() * 0.44);
    const cy = size * (0.28 + rand() * 0.44);
    const radius = size * (0.18 + rand() * 0.28);
    const grad = ctx.createRadialGradient(cx, cy, 0, cx, cy, radius);
    grad.addColorStop(0.0, `rgba(${r},${g},${b},${(0.12 + rand() * 0.1).toFixed(3)})`);
    grad.addColorStop(0.48, `rgba(${r},${g},${b},${(0.045 + rand() * 0.04).toFixed(3)})`);
    grad.addColorStop(1.0, 'rgba(0,0,0,0)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, size, size);
  }

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.needsUpdate = true;
  return texture;
}

/** Realistic background cosmic dust clouds & subtle ecliptic zodiacal haze */
function CosmicClouds({ reducedMotion }: { reducedMotion: boolean }) {
  const groupRef = useRef<THREE.Group>(null);

  const clouds = useMemo(
    () => [
      {
        tex: createNebulaCloudTexture(42, 72, 118, 101),
        pos: [-8.5, 3.2, -16.5] as [number, number, number],
        scale: [22, 13, 1] as [number, number, number],
        opacity: 0.42,
      },
      {
        tex: createNebulaCloudTexture(56, 112, 128, 202),
        pos: [7.8, -1.8, -18.0] as [number, number, number],
        scale: [24, 14, 1] as [number, number, number],
        opacity: 0.34,
      },
      {
        tex: createNebulaCloudTexture(138, 86, 52, 303),
        pos: [-1.5, -0.4, -15.5] as [number, number, number],
        scale: [20, 9.5, 1] as [number, number, number],
        opacity: 0.28,
      },
      {
        tex: createNebulaCloudTexture(86, 68, 132, 404),
        pos: [-11.5, -3.6, -19.0] as [number, number, number],
        scale: [20, 12, 1] as [number, number, number],
        opacity: 0.32,
      },
      {
        tex: createNebulaCloudTexture(168, 124, 78, 505),
        pos: [1.8, 2.8, -17.5] as [number, number, number],
        scale: [16, 8, 1] as [number, number, number],
        opacity: 0.22,
      },
    ],
    [],
  );

  useEffect(() => {
    return () => {
      clouds.forEach((c) => c.tex.dispose());
    };
  }, [clouds]);

  useFrame((state) => {
    if (!reducedMotion && groupRef.current) {
      groupRef.current.rotation.z = Math.sin(state.clock.elapsedTime * 0.02) * 0.025;
    }
  });

  return (
    <group ref={groupRef}>
      {clouds.map((c, idx) => (
        <sprite key={idx} position={c.pos} scale={c.scale}>
          <spriteMaterial
            map={c.tex}
            transparent
            opacity={c.opacity}
            depthWrite={false}
            blending={THREE.AdditiveBlending}
          />
        </sprite>
      ))}
    </group>
  );
}

/** Fine warm zodiacal dust grains scattered softly across the ecliptic plane */
function ZodiacalDust({
  dustTex,
  reducedMotion,
}: {
  dustTex: THREE.CanvasTexture;
  reducedMotion: boolean;
}) {
  const ref = useRef<THREE.Points>(null);

  const { geometry, material } = useMemo(() => {
    const count = 900;
    const positions = new Float32Array(count * 3);
    const colors = new Float32Array(count * 3);
    const rand = mulberry32(7717);

    for (let i = 0; i < count; i++) {
      const r = 1.45 + Math.pow(rand(), 0.78) * 5.8;
      const angle = rand() * Math.PI * 2;
      const y = (rand() - 0.5) * 0.34;
      positions[i * 3] = Math.cos(angle) * r;
      positions[i * 3 + 1] = y;
      positions[i * 3 + 2] = Math.sin(angle) * r;

      const warmth = rand();
      colors[i * 3] = 0.76 + warmth * 0.24;
      colors[i * 3 + 1] = 0.74 + warmth * 0.16;
      colors[i * 3 + 2] = 0.68 + (1 - warmth) * 0.24;
    }

    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));

    const mat = new THREE.PointsMaterial({
      size: 0.058,
      map: dustTex,
      vertexColors: true,
      transparent: true,
      opacity: 0.36,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });

    return { geometry: geo, material: mat };
  }, [dustTex]);

  useEffect(() => {
    return () => {
      geometry.dispose();
      material.dispose();
    };
  }, [geometry, material]);

  useFrame((_, delta) => {
    if (!reducedMotion && ref.current) {
      ref.current.rotation.y += Math.min(delta, 0.05) * 0.012;
    }
  });

  return <points ref={ref} geometry={geometry} material={material} />;
}

/** Realistic asteroid belt between Data (03) and Intelligence (04) orbits */
function AsteroidBelt({
  dustTex,
  reducedMotion,
}: {
  dustTex: THREE.CanvasTexture;
  reducedMotion: boolean;
}) {
  const ref = useRef<THREE.Points>(null);

  const { geometry, material } = useMemo(() => {
    const count = 1300;
    const positions = new Float32Array(count * 3);
    const colors = new Float32Array(count * 3);
    const rand = mulberry32(9203);

    for (let i = 0; i < count; i++) {
      const r = 3.96 + Math.pow(rand(), 0.9) * 0.56;
      const angle = rand() * Math.PI * 2;
      const y = (rand() - 0.5) * 0.26;

      positions[i * 3] = Math.cos(angle) * r;
      positions[i * 3 + 1] = y;
      positions[i * 3 + 2] = Math.sin(angle) * r;

      const shade = 0.5 + rand() * 0.48;
      const warm = rand() * 0.16;
      colors[i * 3] = Math.min(1, shade + warm);
      colors[i * 3 + 1] = shade;
      colors[i * 3 + 2] = Math.min(1, shade + 0.08 - warm * 0.4);
    }

    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));

    const mat = new THREE.PointsMaterial({
      size: 0.075,
      map: dustTex,
      vertexColors: true,
      transparent: true,
      opacity: 0.62,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });

    return { geometry: geo, material: mat };
  }, [dustTex]);

  useEffect(() => {
    return () => {
      geometry.dispose();
      material.dispose();
    };
  }, [geometry, material]);

  useFrame((_, delta) => {
    if (!reducedMotion && ref.current) {
      ref.current.rotation.y += Math.min(delta, 0.05) * 0.025;
    }
  });

  return <points ref={ref} geometry={geometry} material={material} rotation={[0.04, 0, -0.02]} />;
}

/** Realistic incandescent Sun with convective photosphere shader and layered corona */
function RealisticSun({ reducedMotion }: { reducedMotion: boolean }) {
  const meshRef = useRef<THREE.Mesh>(null);

  const { sphereGeo, sunMat, coronaTex, outerHaloTex } = useMemo(() => {
    return {
      sphereGeo: new THREE.SphereGeometry(0.84, 56, 56),
      sunMat: new THREE.ShaderMaterial({
        vertexShader: SUN_VERTEX_SHADER,
        fragmentShader: SUN_FRAGMENT_SHADER,
        uniforms: {
          uTime: { value: 0 },
        },
      }),
      coronaTex: createGlowTexture(
        'rgba(255, 250, 232, 0.98)',
        'rgba(255, 208, 122, 0.65)',
        'rgba(225, 118, 36, 0.22)',
      ),
      outerHaloTex: createGlowTexture(
        'rgba(255, 224, 158, 0.42)',
        'rgba(218, 122, 46, 0.16)',
        'rgba(120, 48, 14, 0.04)',
      ),
    };
  }, []);

  useEffect(() => {
    return () => {
      sphereGeo.dispose();
      sunMat.dispose();
      coronaTex.dispose();
      outerHaloTex.dispose();
    };
  }, [coronaTex, outerHaloTex, sphereGeo, sunMat]);

  useFrame((state, delta) => {
    if (reducedMotion) return;
    sunMat.uniforms.uTime.value = state.clock.elapsedTime;
    if (meshRef.current) {
      meshRef.current.rotation.y += Math.min(delta, 0.05) * 0.038;
    }
  });

  return (
    <group>
      <mesh ref={meshRef} geometry={sphereGeo} material={sunMat} />
      <sprite scale={[3.05, 3.05, 1]}>
        <spriteMaterial
          map={coronaTex}
          blending={THREE.AdditiveBlending}
          depthWrite={false}
          transparent
          opacity={0.86}
        />
      </sprite>
      <sprite scale={[5.6, 2.3, 1]}>
        <spriteMaterial
          map={outerHaloTex}
          blending={THREE.AdditiveBlending}
          depthWrite={false}
          transparent
          opacity={0.34}
        />
      </sprite>
      <sprite scale={[5.2, 5.2, 1]}>
        <spriteMaterial
          map={outerHaloTex}
          blending={THREE.AdditiveBlending}
          depthWrite={false}
          transparent
          opacity={0.28}
        />
      </sprite>
    </group>
  );
}

interface OrbitAssemblyProps {
  layer: OrbitLayer;
  seed: number;
  dustTex: THREE.CanvasTexture;
  selected: boolean;
  hovered: boolean;
  anySelected: boolean;
  reducedMotion: boolean;
  onSelect: (layerId: OrbitLayerId) => void;
  onHover: (layerId: OrbitLayerId | null) => void;
}

function OrbitAssembly({
  layer,
  seed,
  dustTex,
  selected,
  hovered,
  anySelected,
  reducedMotion,
  onSelect,
  onHover,
}: OrbitAssemblyProps) {
  const {
    semiMajor,
    eccentricity,
    inclinationDeg,
    ascendingNodeDeg,
    speed,
    initialAngle,
    planetRadius,
    hasRing,
    moonCount = 0,
  } = layer.orbit;

  const planetGroupRef = useRef<THREE.Group>(null);
  const planetMeshRef = useRef<THREE.Mesh>(null);
  const dustPointsRef = useRef<THREE.Points>(null);
  const moonRefs = useRef<Array<THREE.Mesh | null>>([]);
  const angleRef = useRef(initialAngle);

  const incRad = THREE.MathUtils.degToRad(inclinationDeg);
  const nodeRad = THREE.MathUtils.degToRad(ascendingNodeDeg);

  const {
    lineObj,
    sheenGeo,
    sheenTex,
    sheenMat,
    dustGeo,
    dustMat,
    hitGeo,
    planetGeo,
    planetTex,
    planetMat,
    atmoTex,
    ringGeo,
    ringTex,
    moonGeo,
    moonMat,
  } = useMemo(() => {
    const segments = 192;
    const points: THREE.Vector3[] = [];
    for (let i = 0; i < segments; i++) {
      const theta = (i / segments) * Math.PI * 2;
      const { x, z } = sampleEllipse(semiMajor, eccentricity, theta);
      points.push(new THREE.Vector3(x, 0, z));
    }

    const orbitLineGeo = new THREE.BufferGeometry().setFromPoints(points);
    const orbitLineMat = new THREE.LineBasicMaterial({
      color: layer.accentHex,
      transparent: true,
      opacity: 0.82,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    const line = new THREE.LineLoop(orbitLineGeo, orbitLineMat);

    const semiMinor = semiMajor * Math.sqrt(1 - eccentricity * eccentricity);
    const ribbonInner = Math.max(0.2, semiMajor - 0.24);
    const ribbonOuter = semiMajor + 0.24;
    const sGeo = new THREE.RingGeometry(ribbonInner, ribbonOuter, 128);
    const rPos = sGeo.attributes.position;
    const rUv = sGeo.attributes.uv;
    for (let i = 0; i < rPos.count; i++) {
      const x = rPos.getX(i);
      const y = rPos.getY(i);
      const dist = Math.sqrt(x * x + y * y);
      rUv.setXY(i, (dist - ribbonInner) / (ribbonOuter - ribbonInner), 0.5);
    }
    sGeo.rotateX(-Math.PI / 2);
    sGeo.scale(1, 1, semiMinor / semiMajor);
    sGeo.translate(-semiMajor * eccentricity, 0, 0);
    const sTex = createOrbitSheenTexture(layer.accentHex);
    const sMat = new THREE.MeshBasicMaterial({
      map: sTex,
      transparent: true,
      opacity: 0.62,
      depthWrite: false,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
    });

    const dustCount = 520;
    const dustPos = new Float32Array(dustCount * 3);
    const dustCol = new Float32Array(dustCount * 3);
    const rand = mulberry32(seed * 17 + 31);
    const [ar, ag, ab] = hexToRgb(layer.accentHex);
    for (let i = 0; i < dustCount; i++) {
      const theta = rand() * Math.PI * 2;
      const radialJitter = (rand() - 0.5) * 0.28;
      const { x, z } = sampleEllipse(semiMajor + radialJitter, eccentricity, theta);
      dustPos[i * 3] = x;
      dustPos[i * 3 + 1] = (rand() - 0.5) * 0.085;
      dustPos[i * 3 + 2] = z;

      const whiteMix = Math.pow(rand(), 1.35);
      dustCol[i * 3] = (ar / 255) * (1 - whiteMix) + whiteMix;
      dustCol[i * 3 + 1] = (ag / 255) * (1 - whiteMix) + whiteMix;
      dustCol[i * 3 + 2] = (ab / 255) * (1 - whiteMix) + whiteMix;
    }
    const dGeo = new THREE.BufferGeometry();
    dGeo.setAttribute('position', new THREE.BufferAttribute(dustPos, 3));
    dGeo.setAttribute('color', new THREE.BufferAttribute(dustCol, 3));
    const dMat = new THREE.PointsMaterial({
      size: 0.118,
      map: dustTex,
      vertexColors: true,
      transparent: true,
      opacity: 0.86,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });

    const hitShapeGeo = new THREE.RingGeometry(
      Math.max(0.2, semiMajor - 0.34),
      semiMajor + 0.34,
      96,
    );
    hitShapeGeo.rotateX(-Math.PI / 2);
    hitShapeGeo.scale(1, 1, semiMinor / semiMajor);
    hitShapeGeo.translate(-semiMajor * eccentricity, 0, 0);

    const pGeo = new THREE.SphereGeometry(planetRadius, 40, 40);
    const pTex = createPlanetTexture(layer.palette, seed);
    const pMat = new THREE.ShaderMaterial({
      vertexShader: PLANET_VERTEX_SHADER,
      fragmentShader: PLANET_FRAGMENT_SHADER,
      uniforms: {
        uMap: { value: pTex },
        uAtmosphere: { value: new THREE.Color(layer.palette.atmosphere) },
        uHighlight: { value: 0 },
        uDim: { value: 0 },
      },
    });

    const [pr, pg, pb] = hexToRgb(layer.palette.atmosphere);
    const aTex = createGlowTexture(
      `rgba(${pr},${pg},${pb},0.48)`,
      `rgba(${pr},${pg},${pb},0.18)`,
      `rgba(${pr},${pg},${pb},0.03)`,
    );

    let rGeo: THREE.RingGeometry | null = null;
    let rTex: THREE.CanvasTexture | null = null;
    if (hasRing) {
      rGeo = new THREE.RingGeometry(planetRadius * 1.4, planetRadius * 2.42, 84);
      const pos = rGeo.attributes.position;
      const uv = rGeo.attributes.uv;
      const inner = planetRadius * 1.4;
      const outer = planetRadius * 2.42;
      for (let i = 0; i < pos.count; i++) {
        const x = pos.getX(i);
        const y = pos.getY(i);
        const dist = Math.sqrt(x * x + y * y);
        uv.setXY(i, (dist - inner) / (outer - inner), 0.5);
      }
      rTex = createPlanetaryRingTexture(layer.palette.high);
    }

    const mGeo = new THREE.SphereGeometry(0.038, 12, 12);
    const mMat = new THREE.MeshBasicMaterial({ color: '#D4DBE3' });

    return {
      lineObj: line,
      sheenGeo: sGeo,
      sheenTex: sTex,
      sheenMat: sMat,
      dustGeo: dGeo,
      dustMat: dMat,
      hitGeo: hitShapeGeo,
      planetGeo: pGeo,
      planetTex: pTex,
      planetMat: pMat,
      atmoTex: aTex,
      ringGeo: rGeo,
      ringTex: rTex,
      moonGeo: mGeo,
      moonMat: mMat,
    };
  }, [
    dustTex,
    eccentricity,
    hasRing,
    layer.accentHex,
    layer.palette,
    planetRadius,
    seed,
    semiMajor,
  ]);

  useEffect(() => {
    return () => {
      lineObj.geometry.dispose();
      (lineObj.material as THREE.Material).dispose();
      sheenGeo.dispose();
      sheenTex.dispose();
      sheenMat.dispose();
      dustGeo.dispose();
      dustMat.dispose();
      hitGeo.dispose();
      planetGeo.dispose();
      planetTex.dispose();
      planetMat.dispose();
      atmoTex.dispose();
      ringGeo?.dispose();
      ringTex?.dispose();
      moonGeo.dispose();
      moonMat.dispose();
    };
  }, [
    atmoTex,
    dustGeo,
    dustMat,
    hitGeo,
    lineObj,
    moonGeo,
    moonMat,
    planetGeo,
    planetMat,
    planetTex,
    ringGeo,
    ringTex,
    sheenGeo,
    sheenMat,
    sheenTex,
  ]);

  useEffect(() => {
    if (!planetGroupRef.current) return;
    const { x, z } = sampleEllipse(semiMajor, eccentricity, angleRef.current);
    planetGroupRef.current.position.set(x, 0, z);
  }, [eccentricity, semiMajor]);

  useFrame((state, delta) => {
    const dt = Math.min(delta, 0.05);
    const k = 1 - Math.exp(-dt * 8);

    const lineMat = lineObj.material as THREE.LineBasicMaterial;
    const targetLine = selected ? 1.0 : hovered ? 0.94 : anySelected ? 0.28 : 0.78;
    lineMat.opacity += (targetLine - lineMat.opacity) * k;

    const targetSheen = selected ? 0.95 : hovered ? 0.78 : anySelected ? 0.18 : 0.58;
    sheenMat.opacity += (targetSheen - sheenMat.opacity) * k;

    const targetDust = selected ? 1.0 : hovered ? 0.92 : anySelected ? 0.28 : 0.84;
    dustMat.opacity += (targetDust - dustMat.opacity) * k;

    const targetHighlight = selected ? 1 : hovered ? 0.55 : 0;
    const targetDim = anySelected && !selected && !hovered ? 0.65 : 0;
    planetMat.uniforms.uHighlight.value +=
      (targetHighlight - planetMat.uniforms.uHighlight.value) * k;
    planetMat.uniforms.uDim.value +=
      (targetDim - planetMat.uniforms.uDim.value) * k;

    if (!reducedMotion) {
      const rate = selected ? speed * 0.42 : speed;
      angleRef.current += dt * rate;
    }

    if (planetGroupRef.current) {
      const { x, z } = sampleEllipse(semiMajor, eccentricity, angleRef.current);
      planetGroupRef.current.position.set(x, 0, z);
    }

    if (!reducedMotion && planetMeshRef.current) {
      planetMeshRef.current.rotation.y += dt * 0.18;
    }

    if (moonCount > 0) {
      const t = state.clock.elapsedTime;
      for (let i = 0; i < moonCount; i++) {
        const moon = moonRefs.current[i];
        if (!moon) continue;
        const mRadius = planetRadius + 0.15 + i * 0.11;
        const mAngle = reducedMotion
          ? 1.2 + i * 2.1
          : t * (0.95 - i * 0.28) + i * 2.2;
        moon.position.set(
          Math.cos(mAngle) * mRadius,
          Math.sin(mAngle * 0.8) * 0.03,
          Math.sin(mAngle) * mRadius,
        );
      }
    }
  });

  return (
    <group rotation={[incRad, nodeRad, 0]}>
      <mesh geometry={sheenGeo} material={sheenMat} />
      <primitive object={lineObj} />
      <points ref={dustPointsRef} geometry={dustGeo} material={dustMat} />

      <mesh
        geometry={hitGeo}
        onClick={(e) => {
          e.stopPropagation();
          onSelect(layer.id);
        }}
        onPointerOver={(e) => {
          e.stopPropagation();
          onHover(layer.id);
          document.body.style.cursor = 'pointer';
        }}
        onPointerOut={() => {
          onHover(null);
          document.body.style.cursor = '';
        }}
      >
        <meshBasicMaterial
          transparent
          opacity={0}
          depthWrite={false}
          side={THREE.DoubleSide}
        />
      </mesh>

      <group
        ref={planetGroupRef}
        onClick={(e) => {
          e.stopPropagation();
          onSelect(layer.id);
        }}
        onPointerOver={(e) => {
          e.stopPropagation();
          onHover(layer.id);
          document.body.style.cursor = 'pointer';
        }}
        onPointerOut={() => {
          onHover(null);
          document.body.style.cursor = '';
        }}
      >
        <mesh ref={planetMeshRef} geometry={planetGeo} material={planetMat} />

        <sprite scale={[planetRadius * 4.4, planetRadius * 4.4, 1]}>
          <spriteMaterial
            map={atmoTex}
            blending={THREE.AdditiveBlending}
            depthWrite={false}
            transparent
            opacity={selected ? 1.0 : anySelected && !hovered ? 0.32 : 0.82}
          />
        </sprite>

        {ringGeo && ringTex && (
          <mesh geometry={ringGeo} rotation={[Math.PI * 0.42, 0.22, 0]}>
            <meshBasicMaterial
              map={ringTex}
              transparent
              opacity={selected ? 0.95 : anySelected && !hovered ? 0.35 : 0.78}
              side={THREE.DoubleSide}
              depthWrite={false}
            />
          </mesh>
        )}

        {Array.from({ length: moonCount }).map((_, idx) => (
          <mesh
            key={idx}
            ref={(el) => {
              moonRefs.current[idx] = el;
            }}
            geometry={moonGeo}
            material={moonMat}
          />
        ))}
      </group>
    </group>
  );
}

/**
 * Camera rig:
 * - Zoomed in closer for richer surface & dusty orbit visibility.
 * - Smoothly shifts the Solar System into the LEFT HALF of the viewport on desktop
 *   whenever an orbit is selected, creating an elegant stage for floating bubbles on the right.
 */
function CameraRig({
  reducedMotion,
  shiftLeft,
}: {
  reducedMotion: boolean;
  shiftLeft: boolean;
}) {
  const { camera, size } = useThree();
  const targetRef = useRef({ x: 0, y: 0 });
  const currentRef = useRef({ x: 0, y: 0 });
  const shiftRef = useRef(0);

  useEffect(() => {
    const onMove = (e: PointerEvent) => {
      const nx = (e.clientX / Math.max(window.innerWidth, 1)) * 2 - 1;
      const ny = (e.clientY / Math.max(window.innerHeight, 1)) * 2 - 1;
      targetRef.current.x = Math.max(-1, Math.min(1, nx));
      targetRef.current.y = Math.max(-1, Math.min(1, ny));
    };
    window.addEventListener('pointermove', onMove, { passive: true });
    return () => window.removeEventListener('pointermove', onMove);
  }, []);

  useFrame((_, delta) => {
    const dt = Math.min(delta, 0.05);
    const lerp = 1 - Math.exp(-dt * 2.6);
    const shiftLerp = 1 - Math.exp(-dt * 4.2);

    if (!reducedMotion) {
      currentRef.current.x += (targetRef.current.x - currentRef.current.x) * lerp;
      currentRef.current.y += (targetRef.current.y - currentRef.current.y) * lerp;
    }

    const isNarrow = size.width < 1024;
    const goalShift = shiftLeft && !isNarrow ? 1 : 0;
    if (reducedMotion) {
      shiftRef.current = goalShift;
    } else {
      shiftRef.current += (goalShift - shiftRef.current) * shiftLerp;
    }

    const baseDist =
      size.width < 640 ? 15.8 : isNarrow ? 12.2 : 10.7 + shiftRef.current * 2.2;
    const baseHeight =
      size.width < 640 ? 7.4 : isNarrow ? 5.6 : 4.9 + shiftRef.current * 1.1;

    const lookX = shiftRef.current * 3.15;

    camera.position.set(
      lookX + currentRef.current.x * 0.85,
      baseHeight + currentRef.current.y * 0.55,
      baseDist,
    );
    camera.lookAt(lookX, -0.05, 0);
  });

  return null;
}

/** Clean SVG solar system fallback when WebGL is unavailable */
function SolarSystemFallback({
  layers,
  selectedLayerId,
  onSelectLayer,
}: {
  layers: OrbitLayer[];
  selectedLayerId: OrbitLayerId | null;
  onSelectLayer: (id: OrbitLayerId) => void;
}) {
  return (
    <div className="relative flex h-full w-full items-center justify-center bg-black">
      <svg
        viewBox="0 0 900 480"
        className="h-full w-full max-w-5xl"
        role="img"
        aria-label="Solar system orbital diagram representing five tech stack layers"
      >
        <defs>
          <radialGradient id="fallback-sun" cx="50%" cy="50%" r="50%">
            <stop offset="0%" stopColor="#FFF6E0" />
            <stop offset="35%" stopColor="#F5A64B" stopOpacity="0.9" />
            <stop offset="68%" stopColor="#C45318" stopOpacity="0.28" />
            <stop offset="100%" stopColor="#000000" stopOpacity="0" />
          </radialGradient>
        </defs>
        <circle cx="450" cy="240" r="68" fill="url(#fallback-sun)" />
        <circle cx="450" cy="240" r="24" fill="#FFE6B5" />
        {layers.map((layer, index) => {
          const rx = 86 + index * 70;
          const ry = rx * 0.4;
          const selected = selectedLayerId === layer.id;
          const angle = layer.orbit.initialAngle;
          const px = 450 + Math.cos(angle) * rx;
          const py = 240 + Math.sin(angle) * ry;
          return (
            <g
              key={layer.id}
              onClick={() => onSelectLayer(layer.id)}
              className="cursor-pointer"
            >
              <ellipse
                cx="450"
                cy="240"
                rx={rx}
                ry={ry}
                fill="none"
                stroke={layer.accentHex}
                strokeOpacity={selected ? 0.95 : 0.48}
                strokeWidth={selected ? 1.8 : 1.1}
              />
              <circle
                cx={px}
                cy={py}
                r={selected ? 9 : 7}
                fill={layer.accentHex}
              />
            </g>
          );
        })}
      </svg>
    </div>
  );
}

export interface SolarSystemSceneProps {
  layers: OrbitLayer[];
  selectedLayerId: OrbitLayerId | null;
  hoveredLayerId: OrbitLayerId | null;
  onSelectLayer: (layerId: OrbitLayerId) => void;
  onHoverLayer: (layerId: OrbitLayerId | null) => void;
}

export default function SolarSystemScene({
  layers,
  selectedLayerId,
  hoveredLayerId,
  onSelectLayer,
  onHoverLayer,
}: SolarSystemSceneProps) {
  const [reducedMotion, setReducedMotion] = useState(getInitialReducedMotion);
  const [inView, setInView] = useState(false);
  const [contextLost, setContextLost] = useState(false);
  const [failed, setFailed] = useState(webglUnavailableCached);

  const containerRef = useRef<HTMLDivElement | null>(null);
  const cleanupRef = useRef<(() => void) | null>(null);

  const dustTex = useMemo(() => createDustSpriteTexture(), []);
  useEffect(() => {
    return () => dustTex.dispose();
  }, [dustTex]);

  useEffect(() => {
    const el = containerRef.current;
    if (!el || typeof IntersectionObserver === 'undefined') {
      setInView(true);
      return;
    }
    const observer = new IntersectionObserver(
      (entries) => {
        setInView(entries.some((e) => e.isIntersecting));
      },
      { rootMargin: '120px 0px' },
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') {
      return;
    }
    const media = window.matchMedia('(prefers-reduced-motion: reduce)');
    const update = () => setReducedMotion(media.matches);
    update();
    if (typeof media.addEventListener === 'function') {
      media.addEventListener('change', update);
      return () => media.removeEventListener('change', update);
    }
    media.addListener(update);
    return () => media.removeListener(update);
  }, []);

  useEffect(() => {
    return () => {
      cleanupRef.current?.();
      cleanupRef.current = null;
      document.body.style.cursor = '';
    };
  }, []);

  const handleCreated = useCallback(({ gl }: { gl: THREE.WebGLRenderer }) => {
    cleanupRef.current?.();
    const canvas = gl.domElement;

    const onLost = (event: Event) => {
      event.preventDefault();
      setContextLost(true);
    };
    const onRestored = () => {
      setContextLost(false);
    };

    canvas.addEventListener('webglcontextlost', onLost, false);
    canvas.addEventListener('webglcontextrestored', onRestored, false);
    cleanupRef.current = () => {
      canvas.removeEventListener('webglcontextlost', onLost, false);
      canvas.removeEventListener('webglcontextrestored', onRestored, false);
    };
  }, []);

  const handleError = useCallback(() => {
    webglUnavailableCached = true;
    setFailed(true);
  }, []);

  if (failed) {
    return (
      <SolarSystemFallback
        layers={layers}
        selectedLayerId={selectedLayerId}
        onSelectLayer={onSelectLayer}
      />
    );
  }

  return (
    <SceneErrorBoundary
      fallback={
        <SolarSystemFallback
          layers={layers}
          selectedLayerId={selectedLayerId}
          onSelectLayer={onSelectLayer}
        />
      }
      onError={handleError}
    >
      <div
        ref={containerRef}
        className="relative h-full w-full overflow-hidden bg-black"
      >
        <div className={contextLost ? 'invisible h-full w-full' : 'h-full w-full'}>
          <Canvas
            frameloop={!inView ? 'demand' : 'always'}
            dpr={[1, 1.5]}
            camera={{ position: [0, 4.9, 10.7], fov: 36, near: 0.1, far: 120 }}
            gl={{
              alpha: false,
              antialias: true,
              powerPreference: 'high-performance',
              stencil: false,
            }}
            onCreated={handleCreated}
          >
            <color attach="background" args={['#000000']} />
            <CameraRig
              reducedMotion={reducedMotion}
              shiftLeft={selectedLayerId !== null}
            />
            <DeepStarfield dustTex={dustTex} />
            <CosmicClouds reducedMotion={reducedMotion} />
            <ZodiacalDust dustTex={dustTex} reducedMotion={reducedMotion} />
            <RealisticSun reducedMotion={reducedMotion} />
            <AsteroidBelt dustTex={dustTex} reducedMotion={reducedMotion} />

            {layers.map((layer, index) => (
              <OrbitAssembly
                key={layer.id}
                layer={layer}
                seed={1337 + index * 97}
                dustTex={dustTex}
                selected={selectedLayerId === layer.id}
                hovered={hoveredLayerId === layer.id}
                anySelected={selectedLayerId !== null}
                reducedMotion={reducedMotion}
                onSelect={onSelectLayer}
                onHover={onHoverLayer}
              />
            ))}
          </Canvas>
        </div>

        {contextLost && (
          <SolarSystemFallback
            layers={layers}
            selectedLayerId={selectedLayerId}
            onSelectLayer={onSelectLayer}
          />
        )}
      </div>
    </SceneErrorBoundary>
  );
}
