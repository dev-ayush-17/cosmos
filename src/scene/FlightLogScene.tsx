import { useEffect, useMemo, useRef, useState } from 'react';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import * as THREE from 'three';
import {
  WAYPOINT_META,
  type FlightLogEntry,
} from '../data/flightLog';
import {
  ATMOSPHERE_RIM_FRAGMENT_SHADER,
  ATMOSPHERE_RIM_VERTEX_SHADER,
  HELIX_TUBE_FRAGMENT_SHADER,
  HELIX_TUBE_VERTEX_SHADER,
  STARFIELD_FRAGMENT_SHADER,
  STARFIELD_VERTEX_SHADER,
} from './shaders/flightLog';
import { SceneErrorBoundary } from './SceneErrorBoundary';

export interface FlightLogSceneProps {
  entries: FlightLogEntry[];
  /** Mutable scroll progress ref in [0, 1] (0 = NIT Patna at top, ~0.86 = CIL-iMIN Hackathon, 1 = Next destination) */
  progressRef: React.MutableRefObject<number>;
  activeIndex: number;
  isMobile: boolean;
  onSelectEntry: (index: number) => void;
  onUnavailable?: (unavailable: boolean) => void;
}

const HELIX_HEIGHT = 20;
const WAYPOINT_MAX_T = 0.86;

/** Deterministic pseudo-random generator for textures & stars */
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

function createSoftGlowTexture(): THREE.CanvasTexture {
  const size = 128;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const half = size / 2;
  const grad = ctx.createRadialGradient(half, half, 0, half, half, half);
  grad.addColorStop(0.0, 'rgba(255,255,255,1.0)');
  grad.addColorStop(0.16, 'rgba(255,255,255,0.78)');
  grad.addColorStop(0.42, 'rgba(255,255,255,0.22)');
  grad.addColorStop(0.74, 'rgba(255,255,255,0.05)');
  grad.addColorStop(1.0, 'rgba(255,255,255,0.0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);
  const tex = new THREE.CanvasTexture(canvas);
  tex.needsUpdate = true;
  return tex;
}

function createSpiralGalaxyTexture(
  coreColor: string,
  armColor: string,
  outerColor: string,
  seed: number,
  tiltY = 0.42,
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

  // Soft outer galactic dust halo
  const halo = ctx.createRadialGradient(0, 0, 8, 0, 0, c * 0.92);
  halo.addColorStop(0.0, coreColor);
  halo.addColorStop(0.22, armColor);
  halo.addColorStop(0.55, outerColor);
  halo.addColorStop(1.0, 'rgba(0,0,0,0)');
  ctx.fillStyle = halo;
  ctx.beginPath();
  ctx.arc(0, 0, c * 0.92, 0, Math.PI * 2);
  ctx.fill();

  // Logarithmic spiral arms painted as overlapping soft dust knots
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

  // Luminous pinpoint star clusters along the disc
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

  // Warm dense galactic bulge core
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

function createDiffractionTexture(): THREE.CanvasTexture {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const c = size / 2;

  ctx.clearRect(0, 0, size, size);

  const core = ctx.createRadialGradient(c, c, 0, c, c, c * 0.45);
  core.addColorStop(0, 'rgba(255,252,238,1)');
  core.addColorStop(0.2, 'rgba(255,232,168,0.68)');
  core.addColorStop(0.55, 'rgba(232,201,109,0.14)');
  core.addColorStop(1, 'rgba(232,201,109,0)');
  ctx.fillStyle = core;
  ctx.fillRect(0, 0, size, size);

  ctx.save();
  ctx.translate(c, c);
  for (let i = 0; i < 3; i++) {
    ctx.save();
    ctx.rotate((i * Math.PI) / 3);
    const len = i === 0 ? c * 0.98 : c * 0.8;
    const g = ctx.createLinearGradient(-len, 0, len, 0);
    g.addColorStop(0, 'rgba(255,244,210,0)');
    g.addColorStop(0.35, 'rgba(255,244,210,0.32)');
    g.addColorStop(0.5, 'rgba(255,255,255,0.96)');
    g.addColorStop(0.65, 'rgba(255,244,210,0.32)');
    g.addColorStop(1, 'rgba(255,244,210,0)');
    ctx.fillStyle = g;
    ctx.fillRect(-len, -1.5, len * 2, 3.0);
    ctx.restore();
  }
  ctx.restore();

  const tex = new THREE.CanvasTexture(canvas);
  tex.needsUpdate = true;
  return tex;
}

function createGoldFoilBumpTexture(): THREE.CanvasTexture {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const rand = mulberry32(991);

  ctx.fillStyle = '#808080';
  ctx.fillRect(0, 0, size, size);

  // Overlapping crinkled triangular MLI facets
  for (let i = 0; i < 380; i++) {
    const x = rand() * size;
    const y = rand() * size;
    const r = 6 + rand() * 18;
    const shade = Math.round(70 + rand() * 135);
    ctx.fillStyle = `rgba(${shade},${shade},${shade},0.42)`;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x + (rand() - 0.5) * r * 2, y + (rand() - 0.5) * r * 2);
    ctx.lineTo(x + (rand() - 0.5) * r * 2, y + (rand() - 0.5) * r * 2);
    ctx.closePath();
    ctx.fill();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.needsUpdate = true;
  return tex;
}

function createShipSolarTexture(): THREE.CanvasTexture {
  const w = 256;
  const h = 128;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#090D16';
  ctx.fillRect(0, 0, w, h);

  const cols = 12;
  const rows = 4;
  const cw = w / cols;
  const ch = h / rows;

  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      ctx.fillStyle = (r + c) % 2 === 0 ? '#11223A' : '#0E1C30';
      ctx.fillRect(c * cw + 1.8, r * ch + 1.8, cw - 3.6, ch - 3.6);
      ctx.strokeStyle = 'rgba(125,211,216,0.34)';
      ctx.lineWidth = 0.7;
      ctx.strokeRect(c * cw + 1.8, r * ch + 1.8, cw - 3.6, ch - 3.6);
      ctx.beginPath();
      ctx.moveTo(c * cw + cw / 2, r * ch + 1.8);
      ctx.lineTo(c * cw + cw / 2, r * ch + ch - 1.8);
      ctx.stroke();
    }
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

function createRingedPlanetTexture(): THREE.CanvasTexture {
  const width = 512;
  const height = 256;
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d')!;
  const img = ctx.createImageData(width, height);
  const data = img.data;

  for (let y = 0; y < height; y++) {
    const v = y / height;
    const lat = (v - 0.5) * Math.PI;
    const polar = Math.pow(Math.abs(Math.sin(lat)), 2.6);

    for (let x = 0; x < width; x++) {
      const u = (x / width) * Math.PI * 2;
      const swirl =
        0.048 * Math.sin(u * 3 + v * 16) +
        0.025 * Math.cos(u * 6 - v * 28) +
        0.015 * Math.sin(u * 10 + v * 42);
      const band =
        0.5 +
        0.3 * Math.sin((v + swirl) * 28) +
        0.16 * Math.cos((v - swirl * 0.6) * 56) +
        0.08 * Math.sin(u * 2 + v * 14);

      const t = Math.max(0, Math.min(1, band * (1 - polar * 0.25)));
      // Deep obsidian-violet -> muted amethyst -> pale lavender mist
      const r = Math.round(44 + t * 134 + polar * 22);
      const g = Math.round(36 + t * 112 + polar * 18);
      const b = Math.round(76 + t * 138 + polar * 26);

      const idx = (y * width + x) * 4;
      data[idx] = Math.min(255, r);
      data[idx + 1] = Math.min(255, g);
      data[idx + 2] = Math.min(255, b);
      data[idx + 3] = 255;
    }
  }
  ctx.putImageData(img, 0, 0);

  // Subtle oval storm vortex
  const sg = ctx.createRadialGradient(310, 152, 2, 310, 152, 28);
  sg.addColorStop(0, 'rgba(220,204,250,0.42)');
  sg.addColorStop(0.55, 'rgba(130,104,185,0.22)');
  sg.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.save();
  ctx.translate(310, 152);
  ctx.scale(1.5, 0.72);
  ctx.fillStyle = sg;
  ctx.beginPath();
  ctx.arc(0, 0, 28, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

function createSaturnRingTexture(): THREE.CanvasTexture {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = 1;
  const ctx = canvas.getContext('2d')!;
  const img = ctx.createImageData(size, 1);

  for (let x = 0; x < size; x++) {
    const r = x / (size - 1);
    let alpha = 0;
    if (r > 0.06 && r < 0.22) {
      alpha = ((r - 0.06) / 0.16) * 0.28;
    } else if (r >= 0.22 && r < 0.56) {
      alpha = 0.58 + 0.24 * Math.sin(r * 105);
    } else if (r >= 0.56 && r < 0.65) {
      // Cassini gap
      alpha = 0.05;
    } else if (r >= 0.65 && r < 0.91) {
      alpha = 0.36 + 0.18 * Math.cos(r * 125);
    } else if (r >= 0.95 && r < 0.985) {
      // Thin outer F-ring filament
      alpha = 0.35;
    }

    const shimmer = 0.85 + 0.15 * Math.sin(r * 185);
    const idx = x * 4;
    img.data[idx] = Math.round(196 * shimmer);
    img.data[idx + 1] = Math.round(182 * shimmer);
    img.data[idx + 2] = Math.round(230 * shimmer);
    img.data[idx + 3] = Math.round(Math.max(0, Math.min(1, alpha)) * 255);
  }
  ctx.putImageData(img, 0, 0);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

function createSolarPanelTexture(): THREE.CanvasTexture {
  const w = 128;
  const h = 64;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#2A1F14';
  ctx.fillRect(0, 0, w, h);

  const cols = 8;
  const rows = 4;
  const cw = w / cols;
  const ch = h / rows;

  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      ctx.fillStyle = (r + c) % 2 === 0 ? '#855E34' : '#6A4A28';
      ctx.fillRect(c * cw + 1.5, r * ch + 1.5, cw - 3, ch - 3);
      ctx.strokeStyle = 'rgba(232, 197, 155, 0.38)';
      ctx.lineWidth = 0.8;
      ctx.beginPath();
      ctx.moveTo(c * cw + cw / 2, r * ch + 1.5);
      ctx.lineTo(c * cw + cw / 2, r * ch + ch - 1.5);
      ctx.stroke();
    }
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

function createStarPhotosphereTexture(): THREE.CanvasTexture {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const rand = mulberry32(3141);

  ctx.fillStyle = '#F6D984';
  ctx.fillRect(0, 0, size, size);

  for (let i = 0; i < 420; i++) {
    const x = rand() * size;
    const y = rand() * size;
    const r = 4 + rand() * 14;
    const bright = rand() > 0.45;
    const g = ctx.createRadialGradient(x, y, 0, x, y, r);
    g.addColorStop(0, bright ? 'rgba(255,253,238,0.55)' : 'rgba(202,148,46,0.42)');
    g.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

/** Realistic multi-spectral twinkling starfield & distant galaxies (non-interactive backdrop) */
function DeepSpaceBackdrop({
  isMobile,
  galaxyTexA,
  galaxyTexB,
  galaxyTexC,
}: {
  isMobile: boolean;
  galaxyTexA: THREE.CanvasTexture;
  galaxyTexB: THREE.CanvasTexture;
  galaxyTexC: THREE.CanvasTexture;
}) {
  const { gl } = useThree();

  const { starGeo, starUniforms } = useMemo(() => {
    const count = isMobile ? 1100 : 1900;
    const positions = new Float32Array(count * 3);
    const sizes = new Float32Array(count);
    const phases = new Float32Array(count);
    const speeds = new Float32Array(count);
    const colors = new Float32Array(count * 3);

    const rand = mulberry32(8201);
    const palette = [
      new THREE.Color('#CBE2FF'), // O/B blue-white
      new THREE.Color('#F5F7FF'), // A pure white
      new THREE.Color('#FFF6E5'), // F/G warm white
      new THREE.Color('#FFD9A8'), // K pale amber
      new THREE.Color('#B4C9FF'), // blue tint
    ];

    for (let i = 0; i < count; i++) {
      // Spread widely across the vertical journey corridor and deep into -Z
      positions[i * 3] = (rand() - 0.5) * 86;
      positions[i * 3 + 1] = 10 - rand() * (HELIX_HEIGHT + 34);
      positions[i * 3 + 2] = -14 - rand() * 58;

      const isBright = rand() > 0.94;
      sizes[i] = isBright ? 2.4 + rand() * 1.9 : 0.75 + rand() * 1.45;
      phases[i] = rand() * Math.PI * 2;
      speeds[i] = 0.7 + rand() * 2.4;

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

  useEffect(() => () => starGeo.dispose(), [starGeo]);

  useFrame((state) => {
    starUniforms.uTime.value = state.clock.elapsedTime;
  });

  return (
    <group>
      {/* Multi-spectral twinkling stars */}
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

      {/* Distant spiral galaxies shining calmly in the background */}
      <sprite position={[-16, -2.5, -38]} scale={[22, 22, 1]}>
        <spriteMaterial
          map={galaxyTexA}
          rotation={0.42}
          transparent
          opacity={0.42}
          blending={THREE.AdditiveBlending}
          depthWrite={false}
        />
      </sprite>

      <sprite position={[19, -11.5, -42]} scale={[24, 24, 1]}>
        <spriteMaterial
          map={galaxyTexB}
          rotation={-0.55}
          transparent
          opacity={0.38}
          blending={THREE.AdditiveBlending}
          depthWrite={false}
        />
      </sprite>

      <sprite position={[-12, -19.5, -44]} scale={[20, 20, 1]}>
        <spriteMaterial
          map={galaxyTexC}
          rotation={0.28}
          transparent
          opacity={0.36}
          blending={THREE.AdditiveBlending}
          depthWrite={false}
        />
      </sprite>
    </group>
  );
}

/** High-craft deep-space research spacecraft (Cassini / Europa Clipper inspired) */
function SpaceProbe({
  probeRef,
  glowTex,
  foilBumpTex,
  shipSolarTex,
  plumeRef,
  plumeCoreRef,
  plumeSpriteRef,
}: {
  probeRef: React.RefObject<THREE.Group | null>;
  glowTex: THREE.CanvasTexture;
  foilBumpTex: THREE.CanvasTexture;
  shipSolarTex: THREE.CanvasTexture;
  plumeRef: React.RefObject<THREE.Mesh | null>;
  plumeCoreRef: React.RefObject<THREE.Mesh | null>;
  plumeSpriteRef: React.RefObject<THREE.Sprite | null>;
}) {
  const strobePortRef = useRef<THREE.Sprite>(null);
  const strobeStbdRef = useRef<THREE.Sprite>(null);

  const dishGeometry = useMemo(() => {
    const pts: THREE.Vector2[] = [];
    for (let i = 0; i <= 18; i++) {
      const t = i / 18;
      const r = t * 0.44;
      const y = r * r * 0.92;
      pts.push(new THREE.Vector2(r, y));
    }
    const geo = new THREE.LatheGeometry(pts, 40);
    geo.rotateX(Math.PI / 2);
    return geo;
  }, []);

  useEffect(() => () => dishGeometry.dispose(), [dishGeometry]);

  useFrame((state) => {
    const blink = Math.sin(state.clock.elapsedTime * 3.6) > 0.65 ? 0.9 : 0.2;
    if (strobePortRef.current) strobePortRef.current.material.opacity = blink;
    if (strobeStbdRef.current) strobeStbdRef.current.material.opacity = blink;
  });

  return (
    <group ref={probeRef} scale={1.14}>
      {/* Aft Ion Engine Halo Glow */}
      <sprite ref={plumeSpriteRef} position={[0, 0, -0.78]} scale={[1.15, 1.15, 1]}>
        <spriteMaterial
          map={glowTex}
          color="#7DD3D8"
          transparent
          opacity={0.78}
          blending={THREE.AdditiveBlending}
          depthWrite={false}
        />
      </sprite>

      {/* Outer Volumetric Plasma Cone */}
      <mesh
        ref={plumeRef}
        position={[0, 0, -0.74]}
        rotation={[-Math.PI / 2, 0, 0]}
      >
        <coneGeometry args={[0.135, 0.92, 20, 1, true]} />
        <meshBasicMaterial
          color="#7DD3D8"
          transparent
          opacity={0.54}
          blending={THREE.AdditiveBlending}
          depthWrite={false}
          side={THREE.DoubleSide}
        />
      </mesh>

      {/* Inner White-Hot Shock Core */}
      <mesh
        ref={plumeCoreRef}
        position={[0, 0, -0.52]}
        rotation={[-Math.PI / 2, 0, 0]}
      >
        <coneGeometry args={[0.06, 0.46, 14, 1, true]} />
        <meshBasicMaterial
          color="#F5FDFF"
          transparent
          opacity={0.88}
          blending={THREE.AdditiveBlending}
          depthWrite={false}
        />
      </mesh>

      {/* Central Main Ion Engine Bell */}
      <mesh position={[0, 0, -0.3]} rotation={[Math.PI / 2, 0, 0]}>
        <cylinderGeometry args={[0.065, 0.115, 0.16, 20]} />
        <meshStandardMaterial color="#334155" metalness={0.92} roughness={0.28} />
      </mesh>
      <mesh position={[0, 0, -0.365]} rotation={[Math.PI / 2, 0, 0]}>
        <torusGeometry args={[0.105, 0.012, 8, 24]} />
        <meshStandardMaterial color="#9CE3E7" emissive="#7DD3D8" emissiveIntensity={1.1} />
      </mesh>

      {/* 4 Flanking Vernier RCS Thruster Nozzles */}
      {[0, 1, 2, 3].map((i) => {
        const ang = (i * Math.PI) / 2 + Math.PI / 4;
        return (
          <mesh
            key={i}
            position={[Math.cos(ang) * 0.145, Math.sin(ang) * 0.145, -0.27]}
            rotation={[Math.PI / 2, 0, 0]}
          >
            <cylinderGeometry args={[0.022, 0.036, 0.08, 10]} />
            <meshStandardMaterial color="#475569" metalness={0.88} roughness={0.32} />
          </mesh>
        );
      })}

      {/* Sculpted Aft Structural Bulkhead Ring */}
      <mesh position={[0, 0, -0.2]} rotation={[Math.PI / 2, 0, 0]}>
        <cylinderGeometry args={[0.21, 0.19, 0.07, 16]} />
        <meshStandardMaterial color="#1E293B" metalness={0.85} roughness={0.32} />
      </mesh>

      {/* Main Crinkled Gold-Foil MLI Thermal Bus Core */}
      <mesh position={[0, 0, -0.02]} rotation={[Math.PI / 2, 0, 0]}>
        <cylinderGeometry args={[0.19, 0.21, 0.34, 8]} />
        <meshStandardMaterial
          color="#CFA05C"
          bumpMap={foilBumpTex}
          bumpScale={0.028}
          metalness={0.92}
          roughness={0.38}
          emissive="#3B240A"
          emissiveIntensity={0.28}
        />
      </mesh>

      {/* Titanium Structural Rib Bands */}
      {[-0.08, 0.06].map((z) => (
        <mesh key={z} position={[0, 0, z]} rotation={[Math.PI / 2, 0, 0]}>
          <torusGeometry args={[0.198, 0.01, 8, 24]} />
          <meshStandardMaterial color="#94A3B8" metalness={0.9} roughness={0.24} />
        </mesh>
      ))}

      {/* Forward Avionics Collar & Star-Tracker Housing */}
      <mesh position={[0, 0, 0.18]} rotation={[Math.PI / 2, 0, 0]}>
        <cylinderGeometry args={[0.14, 0.175, 0.09, 16]} />
        <meshStandardMaterial color="#E2E8F0" metalness={0.35} roughness={0.4} />
      </mesh>
      <mesh position={[0, 0.175, 0.11]}>
        <boxGeometry args={[0.07, 0.06, 0.1]} />
        <meshStandardMaterial color="#334155" metalness={0.78} roughness={0.35} />
      </mesh>
      <mesh position={[0, 0.18, 0.165]} rotation={[Math.PI / 2, 0, 0]}>
        <cylinderGeometry args={[0.018, 0.018, 0.02, 12]} />
        <meshStandardMaterial color="#7DD3D8" emissive="#7DD3D8" emissiveIntensity={1.2} />
      </mesh>

      {/* High-Gain Parabolic Dish Antenna */}
      <mesh geometry={dishGeometry} position={[0, 0, 0.2]}>
        <meshStandardMaterial
          color="#ECEAE4"
          metalness={0.25}
          roughness={0.42}
          side={THREE.DoubleSide}
        />
      </mesh>
      <mesh position={[0, 0, 0.378]}>
        <torusGeometry args={[0.44, 0.01, 8, 40]} />
        <meshStandardMaterial color="#64748B" metalness={0.85} roughness={0.28} />
      </mesh>

      {/* Feed-horn tripod receiver cap */}
      <mesh position={[0, 0, 0.42]}>
        <cylinderGeometry args={[0.028, 0.042, 0.06, 12]} />
        <meshStandardMaterial color="#1E293B" metalness={0.8} roughness={0.3} />
      </mesh>
      <mesh position={[0, 0, 0.46]}>
        <sphereGeometry args={[0.028, 12, 12]} />
        <meshStandardMaterial
          color="#FFFFFF"
          emissive="#7DD3D8"
          emissiveIntensity={1.15}
        />
      </mesh>

      {/* Tripod struts */}
      {[0, 1, 2].map((i) => {
        const ang = (i * Math.PI * 2) / 3;
        return (
          <mesh
            key={i}
            position={[Math.cos(ang) * 0.14, Math.sin(ang) * 0.14, 0.31]}
            rotation={[Math.sin(ang) * 0.65, -Math.cos(ang) * 0.65, 0]}
          >
            <cylinderGeometry args={[0.008, 0.008, 0.31, 6]} />
            <meshStandardMaterial color="#CBD5E1" metalness={0.85} roughness={0.28} />
          </mesh>
        );
      })}

      {/* Twin Articulated Dark-Silicon Solar Array Wings */}
      {[-1, 1].map((side) => (
        <group key={side} position={[side * 0.22, 0, -0.02]}>
          {/* Hinge gimbal strut */}
          <mesh position={[side * 0.08, 0, 0]} rotation={[0, 0, Math.PI / 2]}>
            <cylinderGeometry args={[0.016, 0.018, 0.16, 8]} />
            <meshStandardMaterial color="#64748B" metalness={0.9} roughness={0.28} />
          </mesh>
          {/* Main solar panel wing */}
          <mesh position={[side * 0.44, 0, 0]}>
            <boxGeometry args={[0.58, 0.012, 0.26]} />
            <meshStandardMaterial
              map={shipSolarTex}
              metalness={0.72}
              roughness={0.24}
              emissive="#0C253A"
              emissiveIntensity={0.35}
            />
          </mesh>
          {/* Wingtip navigation strobe */}
          <sprite
            ref={side < 0 ? strobePortRef : strobeStbdRef}
            position={[side * 0.74, 0.02, 0]}
            scale={[0.16, 0.16, 1]}
          >
            <spriteMaterial
              map={glowTex}
              color={side < 0 ? '#F59E0B' : '#7DD3D8'}
              transparent
              opacity={0.7}
              blending={THREE.AdditiveBlending}
              depthWrite={false}
            />
          </sprite>
        </group>
      ))}

      {/* Slender Magnetometer Boom extending diagonally */}
      <mesh position={[0.18, 0.24, -0.14]} rotation={[0.25, 0, -0.62]}>
        <cylinderGeometry args={[0.006, 0.009, 0.52, 6]} />
        <meshStandardMaterial color="#B5BAC4" metalness={0.85} roughness={0.3} />
      </mesh>
      <mesh position={[0.33, 0.44, -0.18]}>
        <sphereGeometry args={[0.024, 10, 10]} />
        <meshStandardMaterial color="#F1F5F9" metalness={0.82} roughness={0.22} />
      </mesh>
    </group>
  );
}

/** Realistic Ringed Gas Giant with storm bands, Cassini division, atmosphere rim & orbiting moon */
function EducationWaypoint({
  planetTex,
  ringTex,
  glowTex,
  isActive,
}: {
  planetTex: THREE.CanvasTexture;
  ringTex: THREE.CanvasTexture;
  glowTex: THREE.CanvasTexture;
  isActive: boolean;
}) {
  const spinRef = useRef<THREE.Mesh>(null);
  const moonPivotRef = useRef<THREE.Group>(null);
  const rimUniforms = useMemo(
    () => ({
      uColor: { value: new THREE.Color('#C1B5E3') },
      uIntensity: { value: 0.85 },
      uPower: { value: 2.5 },
    }),
    [],
  );

  const ringGeo = useMemo(() => {
    const geo = new THREE.RingGeometry(0.64, 1.24, 72);
    const pos = geo.attributes.position;
    const uv = geo.attributes.uv;
    const v3 = new THREE.Vector3();
    for (let i = 0; i < pos.count; i++) {
      v3.fromBufferAttribute(pos, i);
      const radius = v3.length();
      uv.setXY(i, (radius - 0.64) / (1.24 - 0.64), 0.5);
    }
    geo.rotateX(-Math.PI / 2);
    return geo;
  }, []);

  useEffect(() => () => ringGeo.dispose(), [ringGeo]);

  useFrame((_, delta) => {
    const dt = Math.min(delta, 0.05);
    if (spinRef.current) spinRef.current.rotation.y += dt * (isActive ? 0.25 : 0.12);
    if (moonPivotRef.current) moonPivotRef.current.rotation.y += dt * 0.55;
  });

  return (
    <group>
      <sprite scale={isActive ? [3.1, 3.1, 1] : [2.2, 2.2, 1]}>
        <spriteMaterial
          map={glowTex}
          color="#9E8EC9"
          transparent
          opacity={isActive ? 0.44 : 0.24}
          blending={THREE.AdditiveBlending}
          depthWrite={false}
        />
      </sprite>

      <group rotation={[0.38, 0.2, -0.26]}>
        <mesh ref={spinRef}>
          <sphereGeometry args={[0.48, 40, 28]} />
          <meshStandardMaterial
            map={planetTex}
            roughness={0.76}
            metalness={0.08}
            emissive="#251D3D"
            emissiveIntensity={isActive ? 0.55 : 0.28}
          />
        </mesh>

        {/* Atmospheric Fresnel limb glow */}
        <mesh scale={1.048}>
          <sphereGeometry args={[0.48, 36, 22]} />
          <shaderMaterial
            vertexShader={ATMOSPHERE_RIM_VERTEX_SHADER}
            fragmentShader={ATMOSPHERE_RIM_FRAGMENT_SHADER}
            uniforms={rimUniforms}
            transparent
            blending={THREE.AdditiveBlending}
            depthWrite={false}
          />
        </mesh>

        {/* Cassini-division rings */}
        <mesh geometry={ringGeo}>
          <meshBasicMaterial
            map={ringTex}
            transparent
            opacity={isActive ? 0.96 : 0.74}
            side={THREE.DoubleSide}
            depthWrite={false}
          />
        </mesh>

        {/* Orbiting icy shepherd moon */}
        <group ref={moonPivotRef} rotation={[0.08, 0.6, 0]}>
          <mesh position={[1.38, 0.04, 0]}>
            <sphereGeometry args={[0.075, 16, 16]} />
            <meshStandardMaterial color="#D8D2E8" roughness={0.65} metalness={0.12} />
          </mesh>
        </group>
      </group>
    </group>
  );
}

/** Realistic Modular Orbital Station for Work / Blockchain waypoints */
function WorkStationWaypoint({
  solarTex,
  glowTex,
  isActive,
}: {
  solarTex: THREE.CanvasTexture;
  glowTex: THREE.CanvasTexture;
  isActive: boolean;
}) {
  const stationRef = useRef<THREE.Group>(null);
  const beaconRef = useRef<THREE.Sprite>(null);

  useFrame((state, delta) => {
    const dt = Math.min(delta, 0.05);
    if (stationRef.current) {
      stationRef.current.rotation.y += dt * (isActive ? 0.24 : 0.13);
    }
    if (beaconRef.current) {
      const pulse = 0.5 + 0.5 * Math.sin(state.clock.elapsedTime * 3.1);
      beaconRef.current.material.opacity = (isActive ? 0.45 : 0.2) + pulse * 0.45;
    }
  });

  return (
    <group>
      <sprite scale={isActive ? [2.8, 2.8, 1] : [2.0, 2.0, 1]}>
        <spriteMaterial
          map={glowTex}
          color="#D4A574"
          transparent
          opacity={isActive ? 0.36 : 0.2}
          blending={THREE.AdditiveBlending}
          depthWrite={false}
        />
      </sprite>

      <group ref={stationRef} rotation={[0.24, 0.4, 0.12]}>
        {/* Main horizontal truss spine */}
        <mesh rotation={[0, 0, Math.PI / 2]}>
          <boxGeometry args={[0.055, 1.82, 0.055]} />
          <meshStandardMaterial color="#94A3B8" metalness={0.86} roughness={0.32} />
        </mesh>

        {/* Pressurized central habitat module */}
        <mesh rotation={[Math.PI / 2, 0, 0]}>
          <cylinderGeometry args={[0.115, 0.115, 0.78, 18]} />
          <meshStandardMaterial color="#D8DCE3" metalness={0.65} roughness={0.32} />
        </mesh>

        {/* Cross lab node */}
        <mesh>
          <sphereGeometry args={[0.142, 18, 18]} />
          <meshStandardMaterial
            color="#E8C59B"
            metalness={0.75}
            roughness={0.26}
            emissive="#6A4520"
            emissiveIntensity={isActive ? 0.52 : 0.24}
          />
        </mesh>

        {/* Forward & aft docking collars */}
        {[-0.41, 0.41].map((z) => (
          <mesh key={z} position={[0, 0, z]} rotation={[Math.PI / 2, 0, 0]}>
            <cylinderGeometry args={[0.078, 0.095, 0.08, 14]} />
            <meshStandardMaterial color="#475569" metalness={0.84} roughness={0.3} />
          </mesh>
        ))}

        {/* Twin Photovoltaic Solar Array Wing Pairs */}
        {[-0.68, 0.68].map((x) => (
          <group key={x} position={[x, 0, 0]}>
            <mesh position={[0, 0.36, 0]}>
              <boxGeometry args={[0.26, 0.6, 0.012]} />
              <meshStandardMaterial
                map={solarTex}
                metalness={0.7}
                roughness={0.26}
                emissive="#4A2E10"
                emissiveIntensity={isActive ? 0.44 : 0.22}
              />
            </mesh>
            <mesh position={[0, -0.36, 0]}>
              <boxGeometry args={[0.26, 0.6, 0.012]} />
              <meshStandardMaterial
                map={solarTex}
                metalness={0.7}
                roughness={0.26}
                emissive="#4A2E10"
                emissiveIntensity={isActive ? 0.44 : 0.22}
              />
            </mesh>
          </group>
        ))}

        {/* Thermal Radiator fins */}
        {[-0.24, 0.24].map((x) => (
          <mesh key={x} position={[x, 0, -0.28]} rotation={[0.3, 0, 0]}>
            <boxGeometry args={[0.11, 0.012, 0.3]} />
            <meshStandardMaterial color="#E2E8F0" metalness={0.35} roughness={0.48} />
          </mesh>
        ))}

        {/* Navigation beacon light */}
        <sprite ref={beaconRef} position={[0, 0.22, 0]} scale={[0.42, 0.42, 1]}>
          <spriteMaterial
            map={glowTex}
            color="#FDE68A"
            transparent
            opacity={0.78}
            blending={THREE.AdditiveBlending}
            depthWrite={false}
          />
        </sprite>
      </group>
    </group>
  );
}

/** Sleek Orbital Launch Vehicle & Plasma Flare for Project Launch waypoints */
function ProjectRocketWaypoint({
  glowTex,
  isActive,
}: {
  glowTex: THREE.CanvasTexture;
  isActive: boolean;
}) {
  const flareRef = useRef<THREE.Sprite>(null);
  const plumeRef = useRef<THREE.Mesh>(null);

  useFrame((state) => {
    const t = state.clock.elapsedTime;
    const flicker = 0.88 + 0.12 * Math.sin(t * 14.0) + 0.06 * Math.cos(t * 23.0);
    if (flareRef.current) {
      const s = (isActive ? 2.1 : 1.35) * flicker;
      flareRef.current.scale.set(s, s, 1);
      flareRef.current.material.opacity = (isActive ? 0.74 : 0.44) * flicker;
    }
    if (plumeRef.current) {
      plumeRef.current.scale.set(1, flicker, 1);
    }
  });

  return (
    <group rotation={[0.25, -0.35, -0.45]}>
      <sprite ref={flareRef} position={[0, -0.52, 0]} scale={[1.7, 1.7, 1]}>
        <spriteMaterial
          map={glowTex}
          color="#7DD3D8"
          transparent
          opacity={0.58}
          blending={THREE.AdditiveBlending}
          depthWrite={false}
        />
      </sprite>

      <mesh ref={plumeRef} position={[0, -0.68, 0]} rotation={[Math.PI, 0, 0]}>
        <coneGeometry args={[0.145, 0.86, 18, 1, true]} />
        <meshBasicMaterial
          color="#9CE3E7"
          transparent
          opacity={isActive ? 0.72 : 0.42}
          blending={THREE.AdditiveBlending}
          depthWrite={false}
          side={THREE.DoubleSide}
        />
      </mesh>

      <mesh position={[0, -0.38, 0]} rotation={[Math.PI, 0, 0]}>
        <coneGeometry args={[0.065, 0.36, 12, 1, true]} />
        <meshBasicMaterial
          color="#FFFFFF"
          transparent
          opacity={0.82}
          blending={THREE.AdditiveBlending}
          depthWrite={false}
        />
      </mesh>

      {/* Ogive Payload Fairing */}
      <mesh position={[0, 0.44, 0]}>
        <coneGeometry args={[0.13, 0.36, 24]} />
        <meshStandardMaterial color="#ECEEF2" metalness={0.38} roughness={0.28} />
      </mesh>

      {/* Carbon Interstage */}
      <mesh position={[0, 0.22, 0]}>
        <cylinderGeometry args={[0.13, 0.13, 0.09, 24]} />
        <meshStandardMaterial color="#1E293B" metalness={0.82} roughness={0.32} />
      </mesh>

      {/* Metallic Cryogenic Fuselage */}
      <mesh position={[0, -0.04, 0]}>
        <cylinderGeometry args={[0.13, 0.12, 0.44, 24]} />
        <meshStandardMaterial
          color="#D1D8E0"
          metalness={0.72}
          roughness={0.26}
          emissive="#163F47"
          emissiveIntensity={isActive ? 0.48 : 0.22}
        />
      </mesh>

      {/* 3 Clustered Engine Bells */}
      {[0, 1, 2].map((i) => {
        const ang = (i * Math.PI * 2) / 3;
        return (
          <mesh
            key={i}
            position={[Math.cos(ang) * 0.055, -0.29, Math.sin(ang) * 0.055]}
          >
            <cylinderGeometry args={[0.032, 0.045, 0.08, 12]} />
            <meshStandardMaterial color="#334155" metalness={0.9} roughness={0.28} />
          </mesh>
        );
      })}

      {/* Stabilizing Fins */}
      {[0, 1, 2, 3].map((i) => {
        const ang = (i * Math.PI) / 2;
        return (
          <mesh
            key={i}
            position={[Math.cos(ang) * 0.155, -0.18, Math.sin(ang) * 0.155]}
            rotation={[0, -ang, 0]}
          >
            <boxGeometry args={[0.11, 0.18, 0.016]} />
            <meshStandardMaterial color="#334155" metalness={0.78} roughness={0.34} />
          </mesh>
        );
      })}
    </group>
  );
}

/** Pulsing JWST-style Diffraction Star with photosphere granulation for Achievement waypoints */
function AchievementStarWaypoint({
  glowTex,
  diffractionTex,
  starTex,
  isActive,
}: {
  glowTex: THREE.CanvasTexture;
  diffractionTex: THREE.CanvasTexture;
  starTex: THREE.CanvasTexture;
  isActive: boolean;
}) {
  const spikeRef = useRef<THREE.Sprite>(null);
  const haloRef = useRef<THREE.Sprite>(null);
  const ringRef = useRef<THREE.Mesh>(null);
  const ringInnerRef = useRef<THREE.Mesh>(null);
  const coreRef = useRef<THREE.Mesh>(null);

  useFrame((state, delta) => {
    const dt = Math.min(delta, 0.05);
    const pulse = 0.88 + 0.12 * Math.sin(state.clock.elapsedTime * 2.4);
    if (spikeRef.current) {
      const s = (isActive ? 3.25 : 2.3) * pulse;
      spikeRef.current.scale.set(s, s, 1);
      spikeRef.current.material.opacity = (isActive ? 0.96 : 0.74) * pulse;
    }
    if (haloRef.current) {
      const h = (isActive ? 2.55 : 1.8) * pulse;
      haloRef.current.scale.set(h, h, 1);
    }
    if (ringRef.current) ringRef.current.rotation.z += dt * 0.22;
    if (ringInnerRef.current) ringInnerRef.current.rotation.y -= dt * 0.34;
    if (coreRef.current) coreRef.current.rotation.y += dt * 0.18;
  });

  return (
    <group>
      <sprite ref={haloRef} scale={[2.2, 2.2, 1]}>
        <spriteMaterial
          map={glowTex}
          color="#E8C96D"
          transparent
          opacity={isActive ? 0.56 : 0.36}
          blending={THREE.AdditiveBlending}
          depthWrite={false}
        />
      </sprite>

      <sprite ref={spikeRef} scale={[2.6, 2.6, 1]}>
        <spriteMaterial
          map={diffractionTex}
          color="#F7E39E"
          transparent
          opacity={0.88}
          blending={THREE.AdditiveBlending}
          depthWrite={false}
        />
      </sprite>

      {/* Granulated photosphere core */}
      <mesh ref={coreRef}>
        <sphereGeometry args={[0.25, 28, 24]} />
        <meshBasicMaterial map={starTex} color="#FFF9E6" />
      </mesh>

      {/* Dual tilted astrolabe halo rings */}
      <mesh ref={ringRef} rotation={[1.15, 0.35, 0]}>
        <torusGeometry args={[0.6, 0.011, 8, 64]} />
        <meshBasicMaterial
          color="#E8C96D"
          transparent
          opacity={isActive ? 0.72 : 0.35}
        />
      </mesh>
      <mesh ref={ringInnerRef} rotation={[0.45, 1.1, 0]}>
        <torusGeometry args={[0.44, 0.008, 8, 56]} />
        <meshBasicMaterial
          color="#F7E39E"
          transparent
          opacity={isActive ? 0.5 : 0.22}
        />
      </mesh>
    </group>
  );
}

/** Inner 3D scene mounted inside R3F Canvas */
function FlightLogWorld({
  entries,
  progressRef,
  activeIndex,
  isMobile,
  onSelectEntry,
}: {
  entries: FlightLogEntry[];
  progressRef: React.MutableRefObject<number>;
  activeIndex: number;
  isMobile: boolean;
  onSelectEntry: (index: number) => void;
}) {
  const { camera } = useThree();
  const radius = isMobile ? 2.15 : 3.35;
  const turns = useMemo(() => Math.max(1.3, entries.length / 3), [entries.length]);

  const smoothProgressRef = useRef(progressRef.current);
  const lastSmoothRef = useRef(progressRef.current);
  const probePos = useMemo(() => new THREE.Vector3(), []);
  const probeTan = useMemo(() => new THREE.Vector3(), []);
  const targetPos = useMemo(() => new THREE.Vector3(), []);
  const lookAtTarget = useMemo(() => new THREE.Vector3(), []);
  const desiredCamPos = useMemo(() => new THREE.Vector3(), []);
  const desiredLookAt = useMemo(() => new THREE.Vector3(), []);
  const smoothLookAt = useMemo(() => new THREE.Vector3(0, 0, 0), []);
  const probeRef = useRef<THREE.Group>(null);
  const plumeRef = useRef<THREE.Mesh>(null);
  const plumeCoreRef = useRef<THREE.Mesh>(null);
  const plumeSpriteRef = useRef<THREE.Sprite>(null);
  const nextBeaconRef = useRef<THREE.Group>(null);

  // Build procedural textures once and dispose cleanly on unmount
  const textures = useMemo(() => {
    return {
      glow: createSoftGlowTexture(),
      diffraction: createDiffractionTexture(),
      foilBump: createGoldFoilBumpTexture(),
      shipSolar: createShipSolarTexture(),
      planet: createRingedPlanetTexture(),
      ring: createSaturnRingTexture(),
      solar: createSolarPanelTexture(),
      starTex: createStarPhotosphereTexture(),
      galaxyA: createSpiralGalaxyTexture(
        'rgba(255,212,162,0.58)',
        'rgba(125,180,224,0.22)',
        'rgba(82,66,138,0.08)',
        101,
        0.44,
      ),
      galaxyB: createSpiralGalaxyTexture(
        'rgba(244,218,196,0.5)',
        'rgba(178,132,196,0.22)',
        'rgba(48,66,112,0.08)',
        207,
        0.38,
      ),
      galaxyC: createSpiralGalaxyTexture(
        'rgba(218,238,255,0.48)',
        'rgba(112,202,214,0.2)',
        'rgba(52,58,108,0.08)',
        319,
        0.48,
      ),
    };
  }, []);

  useEffect(() => {
    return () => {
      Object.values(textures).forEach((t) => t.dispose());
    };
  }, [textures]);

  // Continuous helical CatmullRomCurve3 going TOP -> BOTTOM to match page scroll!
  // t = 0 (y = 0) is NIT Patna -> t = 0.86 is CIL-iMIN Hackathon -> t = 1 is Next destination
  const {
    curve,
    innerTubeGeo,
    outerTubeGeo,
    waypointPositions,
    futureLineObj,
    nextDestPos,
    axisLineObj,
    tetherLineObj,
  } = useMemo(() => {
    const sampleCount = 84;
    const pts: THREE.Vector3[] = [];
    for (let i = 0; i <= sampleCount; i++) {
      const t = i / sampleCount;
      const angle = t * Math.PI * 2 * turns - Math.PI * 0.65;
      const y = -t * HELIX_HEIGHT;
      const futureT = Math.max(0, (t - WAYPOINT_MAX_T) / (1 - WAYPOINT_MAX_T));
      const r = radius * (1 - futureT * 0.32);
      pts.push(new THREE.Vector3(Math.cos(angle) * r, y, Math.sin(angle) * r));
    }

    const helixCurve = new THREE.CatmullRomCurve3(pts, false, 'centripetal');
    const innerTube = new THREE.TubeGeometry(helixCurve, 300, 0.038, 12, false);
    const outerTube = new THREE.TubeGeometry(helixCurve, 260, 0.105, 12, false);

    const wpPos = entries.map((_, idx) => {
      const frac = entries.length > 1 ? idx / (entries.length - 1) : 0;
      const t = frac * WAYPOINT_MAX_T;
      return helixCurve.getPointAt(t);
    });

    const futurePts: THREE.Vector3[] = [];
    for (let i = 0; i <= 28; i++) {
      const ft = WAYPOINT_MAX_T + (i / 28) * (1 - WAYPOINT_MAX_T);
      futurePts.push(helixCurve.getPointAt(ft));
    }
    const fGeo = new THREE.BufferGeometry().setFromPoints(futurePts);
    const fMat = new THREE.LineDashedMaterial({
      color: '#9CA3AF',
      dashSize: 0.24,
      gapSize: 0.22,
      transparent: true,
      opacity: 0.56,
    });
    const fLine = new THREE.Line(fGeo, fMat);
    fLine.computeLineDistances();

    const dest = helixCurve.getPointAt(1);

    const axisGeo = new THREE.BufferGeometry().setFromPoints([
      new THREE.Vector3(0, 1.4, 0),
      new THREE.Vector3(0, -HELIX_HEIGHT - 1.4, 0),
    ]);
    const axisMat = new THREE.LineBasicMaterial({
      color: '#F0EEE9',
      transparent: true,
      opacity: 0.08,
    });
    const aLine = new THREE.Line(axisGeo, axisMat);

    const tetherPts: THREE.Vector3[] = [];
    wpPos.forEach((p) => {
      tetherPts.push(new THREE.Vector3(0, p.y, 0), p.clone());
    });
    const tGeo = new THREE.BufferGeometry().setFromPoints(tetherPts);
    const tMat = new THREE.LineBasicMaterial({
      color: '#7DD3D8',
      transparent: true,
      opacity: 0.16,
    });
    const tLine = new THREE.LineSegments(tGeo, tMat);

    return {
      curve: helixCurve,
      innerTubeGeo: innerTube,
      outerTubeGeo: outerTube,
      waypointPositions: wpPos,
      futureLineObj: fLine,
      nextDestPos: dest,
      axisLineObj: aLine,
      tetherLineObj: tLine,
    };
  }, [entries, radius, turns]);

  useEffect(() => {
    return () => {
      innerTubeGeo.dispose();
      outerTubeGeo.dispose();
      futureLineObj.geometry.dispose();
      (futureLineObj.material as THREE.Material).dispose();
      axisLineObj.geometry.dispose();
      (axisLineObj.material as THREE.Material).dispose();
      tetherLineObj.geometry.dispose();
      (tetherLineObj.material as THREE.Material).dispose();
    };
  }, [innerTubeGeo, outerTubeGeo, futureLineObj, axisLineObj, tetherLineObj]);

  const innerTubeUniforms = useMemo(
    () => ({
      uProgress: { value: 0 },
      uTime: { value: 0 },
      uColorTrail: { value: new THREE.Color('#7DD3D8') },
      uColorHead: { value: new THREE.Color('#FFFFFF') },
      uColorAhead: { value: new THREE.Color('#64748B') },
      uIsOuter: { value: 0.0 },
    }),
    [],
  );

  const outerTubeUniforms = useMemo(
    () => ({
      uProgress: { value: 0 },
      uTime: { value: 0 },
      uColorTrail: { value: new THREE.Color('#5EC2CA') },
      uColorHead: { value: new THREE.Color('#B5F0F5') },
      uColorAhead: { value: new THREE.Color('#475569') },
      uIsOuter: { value: 1.0 },
    }),
    [],
  );

  useFrame((state, delta) => {
    const dt = Math.min(delta, 0.05);
    const elapsed = state.clock.elapsedTime;

    const targetP = Math.max(0, Math.min(1, progressRef.current));
    const lerpFactor = 1 - Math.exp(-dt * 8.5);
    smoothProgressRef.current += (targetP - smoothProgressRef.current) * lerpFactor;
    const p = smoothProgressRef.current;

    const vel = Math.abs(p - lastSmoothRef.current) / Math.max(dt, 0.001);
    lastSmoothRef.current = p;

    const shaderP = Math.min(p, WAYPOINT_MAX_T + 0.01);
    innerTubeUniforms.uProgress.value = shaderP;
    innerTubeUniforms.uTime.value = elapsed;
    outerTubeUniforms.uProgress.value = shaderP;
    outerTubeUniforms.uTime.value = elapsed;

    const probeT = Math.min(p, WAYPOINT_MAX_T + 0.03);
    curve.getPointAt(probeT, probePos);
    curve.getTangentAt(probeT, probeTan);

    if (probeRef.current) {
      probeRef.current.position.copy(probePos);
      targetPos.copy(probePos).add(probeTan);
      probeRef.current.lookAt(targetPos);
      probeRef.current.rotateZ(Math.sin(elapsed * 1.1) * 0.1);
    }

    const thrustBoost = Math.min(1.5, 0.78 + vel * 2.4);
    if (plumeRef.current) {
      plumeRef.current.scale.set(
        0.95 + Math.sin(elapsed * 19) * 0.05,
        thrustBoost + Math.cos(elapsed * 23) * 0.08,
        0.95 + Math.sin(elapsed * 19) * 0.05,
      );
    }
    if (plumeCoreRef.current) {
      plumeCoreRef.current.scale.set(1, thrustBoost * 0.92, 1);
    }
    if (plumeSpriteRef.current) {
      const sp = 0.95 * thrustBoost;
      plumeSpriteRef.current.scale.set(sp, sp, 1);
      plumeSpriteRef.current.material.opacity = Math.min(0.95, 0.5 + vel * 1.5);
    }

    if (nextBeaconRef.current) {
      nextBeaconRef.current.rotation.y += dt * 0.42;
      nextBeaconRef.current.rotation.x = Math.sin(elapsed * 0.6) * 0.25;
    }

    // Smooth camera descends downward alongside the probe from NIT Patna -> CIL-iMIN Hackathon
    const camXOffset = isMobile ? 0 : 1.75;
    const camZDist = isMobile ? 12.2 : 11.4;
    const focusY = -p * HELIX_HEIGHT;

    desiredCamPos.set(
      camXOffset + Math.sin(elapsed * 0.16) * 0.28,
      focusY + (isMobile ? 0.5 : 0.7),
      camZDist,
    );
    camera.position.lerp(desiredCamPos, 1 - Math.exp(-dt * 4.2));

    desiredLookAt.set(
      isMobile ? 0 : 1.25,
      focusY + (isMobile ? -0.8 : -0.1),
      0,
    );
    smoothLookAt.lerp(desiredLookAt, 1 - Math.exp(-dt * 5.0));
    lookAtTarget.copy(smoothLookAt);
    camera.lookAt(lookAtTarget);
  });

  return (
    <>
      <color attach="background" args={['#000000']} />

      {/* Realistic deep-space directional + cyan rim lighting */}
      <ambientLight intensity={0.42} color="#C7D2FE" />
      <directionalLight position={[12, 14, 14]} intensity={2.0} color="#FFF4E0" />
      <directionalLight position={[-12, -8, -6]} intensity={0.68} color="#7DD3D8" />

      {/* Non-interactive twinkling stars & distant spiral galaxies */}
      <DeepSpaceBackdrop
        isMobile={isMobile}
        galaxyTexA={textures.galaxyA}
        galaxyTexB={textures.galaxyB}
        galaxyTexC={textures.galaxyC}
      />

      {/* Ephemeris axis and waypoint radial tethers */}
      <primitive object={axisLineObj} />
      <primitive object={tetherLineObj} />

      {/* Dual-layer luminous helical trajectory ribbon */}
      <mesh geometry={outerTubeGeo}>
        <shaderMaterial
          vertexShader={HELIX_TUBE_VERTEX_SHADER}
          fragmentShader={HELIX_TUBE_FRAGMENT_SHADER}
          uniforms={outerTubeUniforms}
          transparent
          blending={THREE.AdditiveBlending}
          depthWrite={false}
          side={THREE.DoubleSide}
        />
      </mesh>
      <mesh geometry={innerTubeGeo}>
        <shaderMaterial
          vertexShader={HELIX_TUBE_VERTEX_SHADER}
          fragmentShader={HELIX_TUBE_FRAGMENT_SHADER}
          uniforms={innerTubeUniforms}
          transparent
          depthWrite={false}
          side={THREE.DoubleSide}
        />
      </mesh>

      {/* Future dashed trajectory extension */}
      <primitive object={futureLineObj} />

      {/* Next destination beacon */}
      <group ref={nextBeaconRef} position={nextDestPos}>
        <mesh>
          <torusGeometry args={[0.56, 0.016, 10, 48]} />
          <meshBasicMaterial color="#7DD3D8" transparent opacity={0.6} />
        </mesh>
        <mesh rotation={[Math.PI / 2.2, 0.3, 0]}>
          <torusGeometry args={[0.4, 0.012, 8, 40]} />
          <meshBasicMaterial color="#F0EEE9" transparent opacity={0.42} />
        </mesh>
        <sprite scale={[1.6, 1.6, 1]}>
          <spriteMaterial
            map={textures.glow}
            color="#7DD3D8"
            transparent
            opacity={0.42}
            blending={THREE.AdditiveBlending}
            depthWrite={false}
          />
        </sprite>
        <mesh>
          <sphereGeometry args={[0.095, 16, 16]} />
          <meshBasicMaterial color="#F0EEE9" />
        </mesh>
      </group>

      {/* Waypoints ordered top -> bottom along the helix */}
      {entries.map((entry, idx) => {
        const pos = waypointPositions[idx];
        const meta = WAYPOINT_META[entry.type];
        const isActive = idx === activeIndex;
        const scale = isActive ? 1.15 : 0.92;

        return (
          <group
            key={entry.id}
            position={pos}
            scale={scale}
            onClick={(e) => {
              e.stopPropagation();
              onSelectEntry(idx);
            }}
            onPointerOver={() => {
              document.body.style.cursor = 'pointer';
            }}
            onPointerOut={() => {
              document.body.style.cursor = '';
            }}
          >
            <mesh rotation={[Math.PI / 2, 0, 0]}>
              <torusGeometry args={[0.96, 0.008, 6, 52]} />
              <meshBasicMaterial
                color={meta.accentHex}
                transparent
                opacity={isActive ? 0.48 : 0.14}
              />
            </mesh>

            {entry.type === 'education' && (
              <EducationWaypoint
                planetTex={textures.planet}
                ringTex={textures.ring}
                glowTex={textures.glow}
                isActive={isActive}
              />
            )}
            {entry.type === 'work' && (
              <WorkStationWaypoint
                solarTex={textures.solar}
                glowTex={textures.glow}
                isActive={isActive}
              />
            )}
            {entry.type === 'project' && (
              <ProjectRocketWaypoint
                glowTex={textures.glow}
                isActive={isActive}
              />
            )}
            {entry.type === 'achievement' && (
              <AchievementStarWaypoint
                glowTex={textures.glow}
                diffractionTex={textures.diffraction}
                starTex={textures.starTex}
                isActive={isActive}
              />
            )}
          </group>
        );
      })}

      {/* Upgraded Cassini/Clipper-grade deep-space probe */}
      <SpaceProbe
        probeRef={probeRef}
        glowTex={textures.glow}
        foilBumpTex={textures.foilBump}
        shipSolarTex={textures.shipSolar}
        plumeRef={plumeRef}
        plumeCoreRef={plumeCoreRef}
        plumeSpriteRef={plumeSpriteRef}
      />
    </>
  );
}

export default function FlightLogScene({
  entries,
  progressRef,
  activeIndex,
  isMobile,
  onSelectEntry,
  onUnavailable,
}: FlightLogSceneProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const [isVisible, setIsVisible] = useState(true);
  const [contextLost, setContextLost] = useState(false);

  useEffect(() => {
    const el = containerRef.current;
    if (!el || typeof IntersectionObserver === 'undefined') return;
    const io = new IntersectionObserver(
      ([entry]) => {
        setIsVisible(entry.isIntersecting);
      },
      { rootMargin: '200px 0px' },
    );
    io.observe(el);
    return () => io.disconnect();
  }, []);

  useEffect(() => {
    return () => {
      document.body.style.cursor = '';
    };
  }, []);

  if (contextLost) {
    return null;
  }

  return (
    <div ref={containerRef} className="h-full w-full">
      <SceneErrorBoundary
        fallback={null}
        onError={() => onUnavailable?.(true)}
      >
        <Canvas
          frameloop={isVisible ? 'always' : 'demand'}
          dpr={[1, 2]}
          camera={{ position: [1.75, 0.7, 11.4], fov: 40, near: 0.1, far: 140 }}
          gl={{
            antialias: true,
            alpha: true,
            powerPreference: 'high-performance',
          }}
          onCreated={({ gl }) => {
            const canvas = gl.domElement;
            const handleLost = (e: Event) => {
              e.preventDefault();
              setContextLost(true);
              onUnavailable?.(true);
            };
            canvas.addEventListener('webglcontextlost', handleLost, { once: true });
          }}
        >
          <FlightLogWorld
            entries={entries}
            progressRef={progressRef}
            activeIndex={activeIndex}
            isMobile={isMobile}
            onSelectEntry={onSelectEntry}
          />
        </Canvas>
      </SceneErrorBoundary>
    </div>
  );
}
