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
  WORMHOLE_FRAGMENT_SHADER,
  WORMHOLE_VERTEX_SHADER,
} from './shaders/flightLog';
import { SceneErrorBoundary } from './SceneErrorBoundary';

export interface FlightLogSceneProps {
  entries: FlightLogEntry[];
  /** Mutable scroll progress ref in [0, 1] (0 = Earth / NIT Patna at top, ~0.86 = Wormhole / CIL-iMIN Hackathon, 1 = Next destination) */
  progressRef: React.MutableRefObject<number>;
  activeIndex: number;
  isMobile: boolean;
  onSelectEntry: (index: number) => void;
  onUnavailable?: (unavailable: boolean) => void;
}

const HELIX_HEIGHT = 20;
const WAYPOINT_MAX_T = 0.86;

/** Deterministic pseudo-random generator for procedural textures & stars */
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

/** Realistic Earth procedural equirectangular texture (oceans, continents, deserts, polar caps) */
function createEarthTexture(): THREE.CanvasTexture {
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
    const polar = Math.pow(Math.abs(Math.sin(lat)), 5.8);

    for (let x = 0; x < width; x++) {
      const u = (x / width) * Math.PI * 2;
      // Layered spherical harmonics approximation for convincing continents
      const n =
        0.48 +
        0.24 * Math.sin(u * 2.0 + Math.cos(v * 5.2)) * Math.cos(lat * 1.4) +
        0.16 * Math.cos(u * 3.0 - v * 9.5) +
        0.11 * Math.sin(u * 5.0 + v * 14.0) +
        0.07 * Math.cos(u * 9.0 - v * 21.0) +
        0.04 * Math.sin(u * 15.0 + v * 31.0);

      let r: number;
      let g: number;
      let b: number;

      if (polar > 0.58) {
        // Polar ice caps
        r = 220;
        g = 232;
        b = 244;
      } else if (n < 0.56) {
        // Deep ocean -> shallow coastal turquoise shelf
        const depth = Math.max(0, Math.min(1, n / 0.56));
        r = Math.round(11 + depth * 18);
        g = Math.round(34 + depth * 56);
        b = Math.round(78 + depth * 72);
      } else {
        // Landmasses: lush green -> warm ochre highlands -> rocky mountains
        const elev = Math.max(0, Math.min(1, (n - 0.56) / 0.34));
        const arid = Math.max(0, Math.cos(lat * 2.8)) * 0.45;
        r = Math.round(38 + elev * 95 + arid * 68);
        g = Math.round(88 + elev * 64 + arid * 22);
        b = Math.round(48 + elev * 32);
      }

      const idx = (y * width + x) * 4;
      data[idx] = Math.min(255, r);
      data[idx + 1] = Math.min(255, g);
      data[idx + 2] = Math.min(255, b);
      data[idx + 3] = 255;
    }
  }
  ctx.putImageData(img, 0, 0);
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

/** Swirling translucent white Earth cloud deck */
function createEarthCloudsTexture(): THREE.CanvasTexture {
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
    for (let x = 0; x < width; x++) {
      const u = (x / width) * Math.PI * 2;
      const swirl = 0.08 * Math.sin(u * 2 + v * 12) + 0.04 * Math.cos(u * 5 - v * 20);
      const c =
        0.5 +
        0.26 * Math.sin(u * 3 + v * 16 + swirl * 6) +
        0.18 * Math.cos(u * 6 - v * 22) +
        0.12 * Math.sin(u * 11 + v * 34);
      const alpha = Math.max(0, Math.min(1, (c - 0.56) * 2.5));
      const idx = (y * width + x) * 4;
      data[idx] = 242;
      data[idx + 1] = 248;
      data[idx + 2] = 255;
      data[idx + 3] = Math.round(alpha * 185);
    }
  }
  ctx.putImageData(img, 0, 0);
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

/** Oceanic cerulean-teal exoplanet with archipelago lights (Full-Stack Web world) */
function createOceanExoplanetTexture(): THREE.CanvasTexture {
  const width = 512;
  const height = 256;
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d')!;
  const rand = mulberry32(404);
  const img = ctx.createImageData(width, height);
  const data = img.data;

  for (let y = 0; y < height; y++) {
    const v = y / height;
    const lat = (v - 0.5) * Math.PI;
    const polar = Math.pow(Math.abs(Math.sin(lat)), 4.6);

    for (let x = 0; x < width; x++) {
      const u = (x / width) * Math.PI * 2;
      const n =
        0.48 +
        0.25 * Math.sin(u * 3 + v * 10) +
        0.16 * Math.cos(u * 5 - v * 18) +
        0.1 * Math.sin(u * 9 + v * 28);

      let r: number;
      let g: number;
      let b: number;
      if (polar > 0.52) {
        r = 185;
        g = 232;
        b = 240;
      } else if (n < 0.62) {
        const t = Math.max(0, n / 0.62);
        r = Math.round(12 + t * 28);
        g = Math.round(68 + t * 92);
        b = Math.round(92 + t * 104);
      } else {
        const t = (n - 0.62) / 0.3;
        r = Math.round(48 + t * 88);
        g = Math.round(118 + t * 72);
        b = Math.round(126 + t * 52);
      }

      const idx = (y * width + x) * 4;
      data[idx] = Math.min(255, r);
      data[idx + 1] = Math.min(255, g);
      data[idx + 2] = Math.min(255, b);
      data[idx + 3] = 255;
    }
  }
  ctx.putImageData(img, 0, 0);

  // Subtle glowing warm-amber city/server network nodes
  for (let i = 0; i < 65; i++) {
    const px = rand() * width;
    const py = 46 + rand() * (height - 92);
    ctx.fillStyle = `rgba(255,212,140,${(0.35 + rand() * 0.5).toFixed(2)})`;
    ctx.beginPath();
    ctx.arc(px, py, 1.2 + rand() * 1.4, 0, Math.PI * 2);
    ctx.fill();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

/** Bioluminescent obsidian-indigo AI neural gas giant */
function createNeuralWorldTexture(): THREE.CanvasTexture {
  const width = 512;
  const height = 256;
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d')!;
  const rand = mulberry32(707);

  const grad = ctx.createLinearGradient(0, 0, 0, height);
  grad.addColorStop(0, '#0D1126');
  grad.addColorStop(0.3, '#171C3B');
  grad.addColorStop(0.5, '#1B2A4A');
  grad.addColorStop(0.7, '#151A36');
  grad.addColorStop(1, '#0C1022');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, width, height);

  // Glowing auroral synaptic veins
  for (let i = 0; i < 38; i++) {
    ctx.strokeStyle =
      i % 3 === 0 ? 'rgba(232,197,155,0.28)' : 'rgba(125,211,216,0.38)';
    ctx.lineWidth = 1.1 + rand() * 1.6;
    ctx.beginPath();
    let cx = rand() * width;
    let cy = 24 + rand() * (height - 48);
    ctx.moveTo(cx, cy);
    for (let s = 0; s < 5; s++) {
      cx += (rand() - 0.35) * 65;
      cy += (rand() - 0.5) * 38;
      ctx.quadraticCurveTo(cx - 18, cy + (rand() - 0.5) * 24, cx, cy);
    }
    ctx.stroke();
  }

  // Luminous synapse nodes
  for (let i = 0; i < 95; i++) {
    const x = rand() * width;
    const y = 20 + rand() * (height - 40);
    const r = 1.5 + rand() * 3.5;
    const g = ctx.createRadialGradient(x, y, 0, x, y, r);
    g.addColorStop(0, i % 4 === 0 ? 'rgba(255,232,185,0.9)' : 'rgba(180,248,255,0.9)');
    g.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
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
      alpha = 0.05;
    } else if (r >= 0.65 && r < 0.91) {
      alpha = 0.36 + 0.18 * Math.cos(r * 125);
    } else if (r >= 0.95 && r < 0.985) {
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
      new THREE.Color('#CBE2FF'),
      new THREE.Color('#F5F7FF'),
      new THREE.Color('#FFF6E5'),
      new THREE.Color('#FFD9A8'),
      new THREE.Color('#B4C9FF'),
    ];

    for (let i = 0; i < count; i++) {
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

/** Procedural orbital reflection map so metallic spacecraft hull gleams realistically in black space */
function createOrbitalEnvMap(renderer: THREE.WebGLRenderer): THREE.Texture {
  const w = 256;
  const h = 128;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;

  // Base gradient: dark zenith -> cool orbital horizon -> subtle Earthshine nadir
  const bg = ctx.createLinearGradient(0, 0, 0, h);
  bg.addColorStop(0.0, '#182235');
  bg.addColorStop(0.38, '#3B4F6B');
  bg.addColorStop(0.5, '#6B88A8');
  bg.addColorStop(0.68, '#284B63');
  bg.addColorStop(1.0, '#0F172A');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, w, h);

  // Bright warm solar softbox specular highlight
  const sun = ctx.createRadialGradient(w * 0.72, h * 0.26, 2, w * 0.72, h * 0.26, 46);
  sun.addColorStop(0.0, 'rgba(255,250,235,1.0)');
  sun.addColorStop(0.28, 'rgba(255,232,190,0.75)');
  sun.addColorStop(1.0, 'rgba(255,232,190,0.0)');
  ctx.fillStyle = sun;
  ctx.fillRect(0, 0, w, h);

  // Cool cyan nebula/Earthshine rim softbox
  const rim = ctx.createRadialGradient(w * 0.22, h * 0.56, 2, w * 0.22, h * 0.56, 56);
  rim.addColorStop(0.0, 'rgba(180,242,250,0.92)');
  rim.addColorStop(0.35, 'rgba(125,211,216,0.45)');
  rim.addColorStop(1.0, 'rgba(125,211,216,0.0)');
  ctx.fillStyle = rim;
  ctx.fillRect(0, 0, w, h);

  const equirect = new THREE.CanvasTexture(canvas);
  equirect.mapping = THREE.EquirectangularReflectionMapping;
  equirect.colorSpace = THREE.SRGBColorSpace;

  const pmrem = new THREE.PMREMGenerator(renderer);
  pmrem.compileEquirectangularShader();
  const envRT = pmrem.fromEquirectangular(equirect);
  equirect.dispose();
  pmrem.dispose();
  return envRT.texture;
}

/** Crisp aerospace titanium/ceramic hull plating texture with panel seams, stripes & rivets */
function createHullPlatingTexture(): THREE.CanvasTexture {
  const w = 512;
  const h = 512;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;
  const rand = mulberry32(4242);

  // Base bright aerospace titanium-silver (reads clearly against void black!)
  ctx.fillStyle = '#B8C4D4';
  ctx.fillRect(0, 0, w, h);

  // Individual panel tiles with subtle tonal variation
  const cols = 8;
  const rows = 8;
  const cw = w / cols;
  const ch = h / rows;

  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const shade = 168 + Math.round((rand() - 0.5) * 34);
      ctx.fillStyle = `rgb(${shade}, ${shade + 8}, ${shade + 18})`;
      ctx.fillRect(c * cw + 2, r * ch + 2, cw - 4, ch - 4);

      // Subtle bevel edge highlight
      ctx.strokeStyle = 'rgba(255,255,255,0.28)';
      ctx.lineWidth = 1;
      ctx.strokeRect(c * cw + 2.5, r * ch + 2.5, cw - 5, ch - 5);

      // Recessed panel seam line
      ctx.strokeStyle = 'rgba(28,36,52,0.55)';
      ctx.lineWidth = 1.6;
      ctx.strokeRect(c * cw + 0.8, r * ch + 0.8, cw - 1.6, ch - 1.6);

      // Tiny corner rivets
      ctx.fillStyle = 'rgba(30,41,59,0.5)';
      const pad = 6;
      for (const rx of [c * cw + pad, (c + 1) * cw - pad]) {
        for (const ry of [r * ch + pad, (r + 1) * ch - pad]) {
          ctx.beginPath();
          ctx.arc(rx, ry, 1.3, 0, Math.PI * 2);
          ctx.fill();
        }
      }
    }
  }

  // Dark stealth accent & amber aerospace livery stripes
  ctx.fillStyle = 'rgba(32,42,58,0.62)';
  ctx.fillRect(0, h * 0.44, w, h * 0.08);
  ctx.fillStyle = '#D4A574';
  ctx.fillRect(0, h * 0.42, w, h * 0.018);
  ctx.fillStyle = '#7DD3D8';
  ctx.fillRect(0, h * 0.525, w, h * 0.01);

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

/** Matched panel-seam bump map for crisp specular edges across the spacecraft hull */
function createHullBumpTexture(): THREE.CanvasTexture {
  const w = 256;
  const h = 256;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#A8A8A8';
  ctx.fillRect(0, 0, w, h);

  const step = 32;
  ctx.strokeStyle = '#303030';
  ctx.lineWidth = 2;
  for (let i = 0; i <= w; i += step) {
    ctx.beginPath();
    ctx.moveTo(i, 0);
    ctx.lineTo(i, h);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(0, i);
    ctx.lineTo(w, i);
    ctx.stroke();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.needsUpdate = true;
  return tex;
}

/**
 * Bright, photorealistic Avengers Quinjet / Interstellar Ranger-inspired spacecraft.
 * Textured aerospace titanium-silver hull, orbital PBR environment reflections,
 * sculpted lifting-body chines, framed glowing cockpit, swept delta wings,
 * twin VTOL turbine nacelles with glowing repulsor rings, and triple plasma thrusters.
 */
function AvengersSpacecraft({
  probeRef,
  glowTex,
  hullTex,
  hullBumpTex,
  envMap,
  plumeRef,
  plumeCoreRef,
  plumeSpriteRef,
}: {
  probeRef: React.RefObject<THREE.Group | null>;
  glowTex: THREE.CanvasTexture;
  hullTex: THREE.CanvasTexture;
  hullBumpTex: THREE.CanvasTexture;
  envMap: THREE.Texture;
  plumeRef: React.RefObject<THREE.Mesh | null>;
  plumeCoreRef: React.RefObject<THREE.Mesh | null>;
  plumeSpriteRef: React.RefObject<THREE.Sprite | null>;
}) {
  const strobePortRef = useRef<THREE.Sprite>(null);
  const strobeStbdRef = useRef<THREE.Sprite>(null);

  // Sculpted lifting-body main fuselage profile (sleek angular stealth-wedge)
  const fuselageGeo = useMemo(() => {
    const shape = new THREE.Shape();
    shape.moveTo(0, 0.88);
    shape.lineTo(0.18, 0.56);
    shape.lineTo(0.32, 0.14);
    shape.lineTo(0.34, -0.44);
    shape.lineTo(0.24, -0.52);
    shape.lineTo(-0.24, -0.52);
    shape.lineTo(-0.34, -0.44);
    shape.lineTo(-0.32, 0.14);
    shape.lineTo(-0.18, 0.56);
    shape.closePath();

    const geo = new THREE.ExtrudeGeometry(shape, {
      depth: 0.14,
      bevelEnabled: true,
      bevelThickness: 0.055,
      bevelSize: 0.04,
      bevelSegments: 3,
    });
    geo.rotateX(Math.PI / 2);
    geo.translate(0, 0.07, 0);
    return geo;
  }, []);

  // Sculpted angular aerospace delta wing geometry
  const wingGeo = useMemo(() => {
    const shape = new THREE.Shape();
    shape.moveTo(0.22, 0.28);
    shape.lineTo(0.98, -0.08);
    shape.lineTo(0.9, -0.4);
    shape.lineTo(0.2, -0.48);
    shape.closePath();

    const geo = new THREE.ExtrudeGeometry(shape, {
      depth: 0.042,
      bevelEnabled: true,
      bevelThickness: 0.015,
      bevelSize: 0.016,
      bevelSegments: 2,
    });
    geo.rotateX(-Math.PI / 2);
    geo.translate(0, 0.022, 0);
    return geo;
  }, []);

  // Angled twin-tail stabilizer fin geometry
  const tailGeo = useMemo(() => {
    const shape = new THREE.Shape();
    shape.moveTo(0, 0);
    shape.lineTo(0.26, 0.34);
    shape.lineTo(0.4, 0.32);
    shape.lineTo(0.32, -0.02);
    shape.closePath();

    const geo = new THREE.ExtrudeGeometry(shape, {
      depth: 0.022,
      bevelEnabled: true,
      bevelThickness: 0.008,
      bevelSize: 0.008,
      bevelSegments: 2,
    });
    geo.rotateY(Math.PI / 2);
    return geo;
  }, []);

  useEffect(() => {
    return () => {
      fuselageGeo.dispose();
      wingGeo.dispose();
      tailGeo.dispose();
    };
  }, [fuselageGeo, wingGeo, tailGeo]);

  useFrame((state) => {
    const blink = Math.sin(state.clock.elapsedTime * 3.8) > 0.68 ? 0.95 : 0.22;
    if (strobePortRef.current) strobePortRef.current.material.opacity = blink;
    if (strobeStbdRef.current) strobeStbdRef.current.material.opacity = blink;
  });

  return (
    <group ref={probeRef} scale={1.18}>
      {/* Dedicated close-range cinematic key light so hull plating ALWAYS gleams crisply */}
      <pointLight
        position={[1.1, 1.4, 0.8]}
        intensity={4.2}
        distance={5.5}
        decay={2}
        color="#FFF6E8"
      />
      <pointLight
        position={[-1.2, -0.6, 0.4]}
        intensity={2.2}
        distance={4.8}
        decay={2}
        color="#9CE3E7"
      />

      {/* Aft Main Engine Plasma Flare Halo */}
      <sprite ref={plumeSpriteRef} position={[0, 0, -0.92]} scale={[1.3, 1.3, 1]}>
        <spriteMaterial
          map={glowTex}
          color="#7DD3D8"
          transparent
          opacity={0.85}
          blending={THREE.AdditiveBlending}
          depthWrite={false}
        />
      </sprite>

      {/* Outer Main Plasma Exhaust Cone */}
      <mesh
        ref={plumeRef}
        position={[0, 0, -0.94]}
        rotation={[-Math.PI / 2, 0, 0]}
      >
        <coneGeometry args={[0.155, 1.05, 20, 1, true]} />
        <meshBasicMaterial
          color="#7DD3D8"
          transparent
          opacity={0.58}
          blending={THREE.AdditiveBlending}
          depthWrite={false}
          side={THREE.DoubleSide}
        />
      </mesh>

      {/* White-Hot Shock Core */}
      <mesh
        ref={plumeCoreRef}
        position={[0, 0, -0.72]}
        rotation={[-Math.PI / 2, 0, 0]}
      >
        <coneGeometry args={[0.072, 0.56, 14, 1, true]} />
        <meshBasicMaterial
          color="#FFFFFF"
          transparent
          opacity={0.92}
          blending={THREE.AdditiveBlending}
          depthWrite={false}
        />
      </mesh>

      {/* Main Sculpted Titanium-Ceramic Lifting-Body Fuselage */}
      <mesh geometry={fuselageGeo} position={[0, 0, 0]}>
        <meshStandardMaterial
          map={hullTex}
          bumpMap={hullBumpTex}
          bumpScale={0.014}
          envMap={envMap}
          envMapIntensity={1.45}
          color="#DDE5F0"
          metalness={0.52}
          roughness={0.34}
        />
      </mesh>

      {/* Raised Upper Spine Deck */}
      <mesh position={[0, 0.135, -0.04]} scale={[0.92, 0.55, 1]}>
        <boxGeometry args={[0.28, 0.14, 0.72]} />
        <meshStandardMaterial
          map={hullTex}
          bumpMap={hullBumpTex}
          bumpScale={0.01}
          envMap={envMap}
          envMapIntensity={1.35}
          color="#E6ECF4"
          metalness={0.48}
          roughness={0.36}
        />
      </mesh>

      {/* Dark Thermal Nose Tip Cap */}
      <mesh position={[0, 0.0, 0.89]} scale={[1, 0.56, 1]} rotation={[Math.PI / 2, 0, 0]}>
        <coneGeometry args={[0.105, 0.22, 12]} />
        <meshStandardMaterial
          envMap={envMap}
          envMapIntensity={1.2}
          color="#3E4C63"
          metalness={0.7}
          roughness={0.32}
        />
      </mesh>

      {/* Glowing Cockpit Interior + Tinted Canopy Glass */}
      <mesh position={[0, 0.125, 0.42]} scale={[0.78, 0.5, 1.5]}>
        <sphereGeometry args={[0.165, 22, 14]} />
        <meshStandardMaterial
          envMap={envMap}
          envMapIntensity={2.0}
          color="#7DD3D8"
          emissive="#258091"
          emissiveIntensity={0.95}
          metalness={0.85}
          roughness={0.1}
        />
      </mesh>

      {/* Structural Canopy Frame Arch */}
      <mesh position={[0, 0.175, 0.41]} rotation={[0.35, 0, 0]}>
        <torusGeometry args={[0.125, 0.011, 8, 20, Math.PI]} />
        <meshStandardMaterial
          envMap={envMap}
          color="#E2E8F0"
          metalness={0.75}
          roughness={0.28}
        />
      </mesh>
      <mesh position={[0, 0.155, 0.54]} rotation={[Math.PI / 2.2, 0, 0]}>
        <boxGeometry args={[0.016, 0.22, 0.016]} />
        <meshStandardMaterial
          envMap={envMap}
          color="#E2E8F0"
          metalness={0.75}
          roughness={0.28}
        />
      </mesh>

      {/* Recessed Dorsal Arc-Reactor Power Spine */}
      <mesh position={[0, 0.178, -0.14]} rotation={[Math.PI / 2, 0, 0]}>
        <boxGeometry args={[0.048, 0.42, 0.018]} />
        <meshStandardMaterial
          color="#F0FDFF"
          emissive="#7DD3D8"
          emissiveIntensity={1.65}
        />
      </mesh>

      {/* Twin Side Air-Intake / Avionics Chines with Amber Livery Accent */}
      {[-1, 1].map((side) => (
        <group key={`chine-${side}`}>
          <mesh position={[side * 0.29, 0.05, 0.22]} rotation={[0, side * -0.16, 0]}>
            <boxGeometry args={[0.12, 0.09, 0.44]} />
            <meshStandardMaterial
              envMap={envMap}
              envMapIntensity={1.3}
              color="#CBD5E1"
              metalness={0.55}
              roughness={0.32}
            />
          </mesh>
          <mesh position={[side * 0.31, 0.096, 0.18]} rotation={[0, side * -0.16, 0]}>
            <boxGeometry args={[0.025, 0.012, 0.38]} />
            <meshStandardMaterial
              color="#E8C59B"
              emissive="#D4A574"
              emissiveIntensity={0.75}
            />
          </mesh>
        </group>
      ))}

      {/* Twin Aerospace Delta Wings (Bright Brushed Titanium-Silver) */}
      <mesh geometry={wingGeo} position={[0, 0, 0]}>
        <meshStandardMaterial
          map={hullTex}
          bumpMap={hullBumpTex}
          bumpScale={0.012}
          envMap={envMap}
          envMapIntensity={1.45}
          color="#D6E0EC"
          metalness={0.54}
          roughness={0.32}
        />
      </mesh>
      <mesh geometry={wingGeo} position={[0, 0, 0]} scale={[-1, 1, 1]}>
        <meshStandardMaterial
          map={hullTex}
          bumpMap={hullBumpTex}
          bumpScale={0.012}
          envMap={envMap}
          envMapIntensity={1.45}
          color="#D6E0EC"
          metalness={0.54}
          roughness={0.32}
        />
      </mesh>

      {/* Leading-Edge Cyan Energy Trim Strips */}
      {[-1, 1].map((side) => (
        <mesh
          key={`edge-${side}`}
          position={[side * 0.62, 0.048, 0.08]}
          rotation={[0, side * 0.44, 0]}
        >
          <boxGeometry args={[0.56, 0.012, 0.018]} />
          <meshStandardMaterial
            color="#E0F7FA"
            emissive="#7DD3D8"
            emissiveIntensity={1.15}
          />
        </mesh>
      ))}

      {/* Wingtip VTOL Ducted Turbine / Repulsor Nacelles */}
      {[-1, 1].map((side) => (
        <group key={`nacelle-${side}`} position={[side * 0.94, 0.01, -0.22]}>
          {/* Bright Titanium Outer Duct Ring */}
          <mesh rotation={[Math.PI / 2, 0, 0]}>
            <cylinderGeometry args={[0.16, 0.172, 0.15, 24, 1, true]} />
            <meshStandardMaterial
              envMap={envMap}
              envMapIntensity={1.6}
              color="#CBD5E1"
              metalness={0.72}
              roughness={0.26}
              side={THREE.DoubleSide}
            />
          </mesh>
          <mesh position={[0, 0, 0.072]}>
            <torusGeometry args={[0.16, 0.016, 8, 24]} />
            <meshStandardMaterial
              envMap={envMap}
              color="#E2E8F0"
              metalness={0.78}
              roughness={0.22}
            />
          </mesh>
          {/* Glowing Blue-White Repulsor Core Ring */}
          <mesh position={[0, 0, -0.02]}>
            <torusGeometry args={[0.125, 0.018, 8, 24]} />
            <meshStandardMaterial
              color="#FFFFFF"
              emissive="#7DD3D8"
              emissiveIntensity={1.75}
            />
          </mesh>
          <sprite position={[0, 0, -0.07]} scale={[0.52, 0.52, 1]}>
            <spriteMaterial
              map={glowTex}
              color="#7DD3D8"
              transparent
              opacity={0.72}
              blending={THREE.AdditiveBlending}
              depthWrite={false}
            />
          </sprite>
          {/* Nav Strobe */}
          <sprite
            ref={side < 0 ? strobePortRef : strobeStbdRef}
            position={[side * 0.18, 0.04, 0]}
            scale={[0.2, 0.2, 1]}
          >
            <spriteMaterial
              map={glowTex}
              color={side < 0 ? '#F59E0B' : '#7DD3D8'}
              transparent
              opacity={0.85}
              blending={THREE.AdditiveBlending}
              depthWrite={false}
            />
          </sprite>
        </group>
      ))}

      {/* Angled Twin-Tail Vertical Stabilizers */}
      {[-1, 1].map((side) => (
        <mesh
          key={`tail-${side}`}
          geometry={tailGeo}
          position={[side * 0.24, 0.08, -0.26]}
          rotation={[0, 0, side * -0.4]}
        >
          <meshStandardMaterial
            map={hullTex}
            envMap={envMap}
            envMapIntensity={1.4}
            color="#CBD5E1"
            metalness={0.58}
            roughness={0.3}
          />
        </mesh>
      ))}

      {/* Triple Machined-Steel Rear Vectoring Thruster Nozzles */}
      {[
        { x: 0, r: 0.125 },
        { x: -0.24, r: 0.078 },
        { x: 0.24, r: 0.078 },
      ].map((eng, i) => (
        <group key={i} position={[eng.x, 0, -0.5]}>
          <mesh rotation={[Math.PI / 2, 0, 0]}>
            <cylinderGeometry args={[eng.r * 0.8, eng.r, 0.16, 20]} />
            <meshStandardMaterial
              envMap={envMap}
              envMapIntensity={1.7}
              color="#94A3B8"
              metalness={0.88}
              roughness={0.22}
            />
          </mesh>
          <mesh position={[0, 0, -0.075]}>
            <torusGeometry args={[eng.r * 0.84, 0.013, 8, 22]} />
            <meshStandardMaterial
              color="#FFFFFF"
              emissive="#7DD3D8"
              emissiveIntensity={1.7}
            />
          </mesh>
        </group>
      ))}
    </group>
  );
}

/** 1. Earth — NIT Patna (B.Tech CSE) */
function EarthWaypoint({
  earthTex,
  cloudsTex,
  glowTex,
  isActive,
}: {
  earthTex: THREE.CanvasTexture;
  cloudsTex: THREE.CanvasTexture;
  glowTex: THREE.CanvasTexture;
  isActive: boolean;
}) {
  const earthRef = useRef<THREE.Mesh>(null);
  const cloudsRef = useRef<THREE.Mesh>(null);
  const moonPivotRef = useRef<THREE.Group>(null);
  const rimUniforms = useMemo(
    () => ({
      uColor: { value: new THREE.Color('#66B5FF') },
      uIntensity: { value: 0.92 },
      uPower: { value: 2.35 },
    }),
    [],
  );

  useFrame((_, delta) => {
    const dt = Math.min(delta, 0.05);
    if (earthRef.current) earthRef.current.rotation.y += dt * (isActive ? 0.18 : 0.09);
    if (cloudsRef.current) cloudsRef.current.rotation.y += dt * (isActive ? 0.24 : 0.13);
    if (moonPivotRef.current) moonPivotRef.current.rotation.y += dt * 0.45;
  });

  return (
    <group>
      <sprite scale={isActive ? [3.3, 3.3, 1] : [2.4, 2.4, 1]}>
        <spriteMaterial
          map={glowTex}
          color="#4EA3FF"
          transparent
          opacity={isActive ? 0.42 : 0.24}
          blending={THREE.AdditiveBlending}
          depthWrite={false}
        />
      </sprite>

      <group rotation={[0.41, 0, -0.15]}>
        <mesh ref={earthRef}>
          <sphereGeometry args={[0.56, 44, 30]} />
          <meshStandardMaterial
            map={earthTex}
            roughness={0.58}
            metalness={0.14}
            emissive="#0C1C34"
            emissiveIntensity={0.28}
          />
        </mesh>

        {/* Swirling translucent cloud layer */}
        <mesh ref={cloudsRef} scale={1.018}>
          <sphereGeometry args={[0.56, 36, 24]} />
          <meshStandardMaterial
            map={cloudsTex}
            transparent
            opacity={0.78}
            depthWrite={false}
            roughness={0.9}
          />
        </mesh>

        {/* Rayleigh blue atmosphere rim */}
        <mesh scale={1.055}>
          <sphereGeometry args={[0.56, 36, 22]} />
          <shaderMaterial
            vertexShader={ATMOSPHERE_RIM_VERTEX_SHADER}
            fragmentShader={ATMOSPHERE_RIM_FRAGMENT_SHADER}
            uniforms={rimUniforms}
            transparent
            blending={THREE.AdditiveBlending}
            depthWrite={false}
          />
        </mesh>

        {/* Orbiting Moon */}
        <group ref={moonPivotRef} rotation={[0.12, 0.9, 0]}>
          <mesh position={[1.15, 0.08, 0]}>
            <sphereGeometry args={[0.12, 20, 16]} />
            <meshStandardMaterial color="#CBD2DC" roughness={0.85} metalness={0.05} />
          </mesh>
        </group>
      </group>
    </group>
  );
}

/** 2. Ringed Gas Giant — DSA & Programming Fundamentals */
function RingedGiantWaypoint({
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

        <mesh geometry={ringGeo}>
          <meshBasicMaterial
            map={ringTex}
            transparent
            opacity={isActive ? 0.96 : 0.74}
            side={THREE.DoubleSide}
            depthWrite={false}
          />
        </mesh>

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

/** 3. Oceanic Exoplanet with Connected Satellite Mesh — Full-Stack Web Engineering */
function OceanWebPlanetWaypoint({
  oceanTex,
  glowTex,
  isActive,
}: {
  oceanTex: THREE.CanvasTexture;
  glowTex: THREE.CanvasTexture;
  isActive: boolean;
}) {
  const spinRef = useRef<THREE.Mesh>(null);
  const satRingRef = useRef<THREE.Group>(null);
  const rimUniforms = useMemo(
    () => ({
      uColor: { value: new THREE.Color('#7DD3D8') },
      uIntensity: { value: 0.85 },
      uPower: { value: 2.4 },
    }),
    [],
  );

  useFrame((_, delta) => {
    const dt = Math.min(delta, 0.05);
    if (spinRef.current) spinRef.current.rotation.y += dt * (isActive ? 0.2 : 0.1);
    if (satRingRef.current) satRingRef.current.rotation.y -= dt * 0.42;
  });

  return (
    <group>
      <sprite scale={isActive ? [3.0, 3.0, 1] : [2.15, 2.15, 1]}>
        <spriteMaterial
          map={glowTex}
          color="#7DD3D8"
          transparent
          opacity={isActive ? 0.4 : 0.22}
          blending={THREE.AdditiveBlending}
          depthWrite={false}
        />
      </sprite>

      <mesh ref={spinRef}>
        <sphereGeometry args={[0.5, 40, 28]} />
        <meshStandardMaterial
          map={oceanTex}
          roughness={0.44}
          metalness={0.22}
          emissive="#103642"
          emissiveIntensity={isActive ? 0.5 : 0.26}
        />
      </mesh>

      <mesh scale={1.045}>
        <sphereGeometry args={[0.5, 32, 20]} />
        <shaderMaterial
          vertexShader={ATMOSPHERE_RIM_VERTEX_SHADER}
          fragmentShader={ATMOSPHERE_RIM_FRAGMENT_SHADER}
          uniforms={rimUniforms}
          transparent
          blending={THREE.AdditiveBlending}
          depthWrite={false}
        />
      </mesh>

      {/* Orbital satellite relay ring representing connected web infrastructure */}
      <group ref={satRingRef} rotation={[0.48, 0.2, 0.32]}>
        <mesh rotation={[Math.PI / 2, 0, 0]}>
          <torusGeometry args={[0.82, 0.008, 6, 56]} />
          <meshBasicMaterial color="#9CE3E7" transparent opacity={isActive ? 0.55 : 0.28} />
        </mesh>
        {[0, 1, 2, 3].map((i) => {
          const ang = (i * Math.PI) / 2;
          return (
            <mesh
              key={i}
              position={[Math.cos(ang) * 0.82, 0, Math.sin(ang) * 0.82]}
            >
              <boxGeometry args={[0.06, 0.03, 0.06]} />
              <meshStandardMaterial
                color="#F0EEE9"
                emissive="#7DD3D8"
                emissiveIntensity={0.85}
              />
            </mesh>
          );
        })}
      </group>
    </group>
  );
}

/** 4. Bioluminescent Neural Gas World — Machine Learning & Generative AI */
function NeuralWorldWaypoint({
  neuralTex,
  glowTex,
  isActive,
}: {
  neuralTex: THREE.CanvasTexture;
  glowTex: THREE.CanvasTexture;
  isActive: boolean;
}) {
  const spinRef = useRef<THREE.Mesh>(null);
  const netRef = useRef<THREE.Group>(null);
  const rimUniforms = useMemo(
    () => ({
      uColor: { value: new THREE.Color('#9CE3E7') },
      uIntensity: { value: 0.92 },
      uPower: { value: 2.2 },
    }),
    [],
  );

  // Delicate orbiting neural constellation nodes
  const { nodePositions, linesObj } = useMemo(() => {
    const pts: THREE.Vector3[] = [];
    const rand = mulberry32(551);
    for (let i = 0; i < 8; i++) {
      const phi = Math.acos(1 - 2 * ((i + 0.5) / 8));
      const theta = rand() * Math.PI * 2;
      const r = 0.78 + rand() * 0.14;
      pts.push(
        new THREE.Vector3(
          r * Math.sin(phi) * Math.cos(theta),
          r * Math.cos(phi),
          r * Math.sin(phi) * Math.sin(theta),
        ),
      );
    }
    const segs: THREE.Vector3[] = [];
    for (let i = 0; i < pts.length; i++) {
      const next = pts[(i + 1) % pts.length];
      segs.push(pts[i], next);
      if (i % 2 === 0) segs.push(pts[i], pts[(i + 3) % pts.length]);
    }
    const geo = new THREE.BufferGeometry().setFromPoints(segs);
    const mat = new THREE.LineBasicMaterial({
      color: '#7DD3D8',
      transparent: true,
      opacity: 0.36,
    });
    return { nodePositions: pts, linesObj: new THREE.LineSegments(geo, mat) };
  }, []);

  useEffect(() => {
    return () => {
      linesObj.geometry.dispose();
      (linesObj.material as THREE.Material).dispose();
    };
  }, [linesObj]);

  useFrame((_, delta) => {
    const dt = Math.min(delta, 0.05);
    if (spinRef.current) spinRef.current.rotation.y += dt * (isActive ? 0.24 : 0.12);
    if (netRef.current) netRef.current.rotation.y -= dt * 0.28;
  });

  return (
    <group>
      <sprite scale={isActive ? [3.2, 3.2, 1] : [2.3, 2.3, 1]}>
        <spriteMaterial
          map={glowTex}
          color="#7DD3D8"
          transparent
          opacity={isActive ? 0.44 : 0.24}
          blending={THREE.AdditiveBlending}
          depthWrite={false}
        />
      </sprite>

      <mesh ref={spinRef}>
        <sphereGeometry args={[0.48, 40, 28]} />
        <meshStandardMaterial
          map={neuralTex}
          roughness={0.5}
          metalness={0.18}
          emissive="#194B57"
          emissiveIntensity={isActive ? 0.85 : 0.48}
        />
      </mesh>

      <mesh scale={1.045}>
        <sphereGeometry args={[0.48, 32, 20]} />
        <shaderMaterial
          vertexShader={ATMOSPHERE_RIM_VERTEX_SHADER}
          fragmentShader={ATMOSPHERE_RIM_FRAGMENT_SHADER}
          uniforms={rimUniforms}
          transparent
          blending={THREE.AdditiveBlending}
          depthWrite={false}
        />
      </mesh>

      {/* Orbiting neural graph nodes & synaptic filament lines */}
      <group ref={netRef}>
        <primitive object={linesObj} />
        {nodePositions.map((p, i) => (
          <mesh key={i} position={p}>
            <sphereGeometry args={[0.042, 10, 10]} />
            <meshBasicMaterial color={i % 3 === 0 ? '#E8C59B' : '#9CE3E7'} />
          </mesh>
        ))}
      </group>
    </group>
  );
}

/** 5. Modular Orbital Space Station — Blockchain Technology & Architecture */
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
      <sprite scale={isActive ? [2.9, 2.9, 1] : [2.1, 2.1, 1]}>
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
        <mesh rotation={[0, 0, Math.PI / 2]}>
          <boxGeometry args={[0.055, 1.88, 0.055]} />
          <meshStandardMaterial color="#94A3B8" metalness={0.86} roughness={0.32} />
        </mesh>

        <mesh rotation={[Math.PI / 2, 0, 0]}>
          <cylinderGeometry args={[0.115, 0.115, 0.82, 18]} />
          <meshStandardMaterial color="#D8DCE3" metalness={0.65} roughness={0.32} />
        </mesh>

        <mesh>
          <sphereGeometry args={[0.145, 18, 18]} />
          <meshStandardMaterial
            color="#E8C59B"
            metalness={0.75}
            roughness={0.26}
            emissive="#6A4520"
            emissiveIntensity={isActive ? 0.52 : 0.24}
          />
        </mesh>

        {[-0.43, 0.43].map((z) => (
          <mesh key={z} position={[0, 0, z]} rotation={[Math.PI / 2, 0, 0]}>
            <cylinderGeometry args={[0.078, 0.095, 0.08, 14]} />
            <meshStandardMaterial color="#475569" metalness={0.84} roughness={0.3} />
          </mesh>
        ))}

        {[-0.7, 0.7].map((x) => (
          <group key={x} position={[x, 0, 0]}>
            <mesh position={[0, 0.37, 0]}>
              <boxGeometry args={[0.26, 0.62, 0.012]} />
              <meshStandardMaterial
                map={solarTex}
                metalness={0.7}
                roughness={0.26}
                emissive="#4A2E10"
                emissiveIntensity={isActive ? 0.44 : 0.22}
              />
            </mesh>
            <mesh position={[0, -0.37, 0]}>
              <boxGeometry args={[0.26, 0.62, 0.012]} />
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

        {[-0.25, 0.25].map((x) => (
          <mesh key={x} position={[x, 0, -0.28]} rotation={[0.3, 0, 0]}>
            <boxGeometry args={[0.11, 0.012, 0.3]} />
            <meshStandardMaterial color="#E2E8F0" metalness={0.35} roughness={0.48} />
          </mesh>
        ))}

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

/** 6. Interstellar Swirling Wormhole / Portal — Winner, CIL-iMIN Hackathon (1st Prize) */
function WormholePortalWaypoint({
  glowTex,
  isActive,
}: {
  glowTex: THREE.CanvasTexture;
  isActive: boolean;
}) {
  const ringOuterRef = useRef<THREE.Mesh>(null);
  const ringInnerRef = useRef<THREE.Mesh>(null);
  const uniforms = useMemo(
    () => ({
      uTime: { value: 0 },
      uActive: { value: isActive ? 1.0 : 0.25 },
    }),
    [],
  );

  useFrame((state, delta) => {
    const dt = Math.min(delta, 0.05);
    uniforms.uTime.value = state.clock.elapsedTime;
    uniforms.uActive.value += ((isActive ? 1.0 : 0.25) - uniforms.uActive.value) * Math.min(1, dt * 4);
    if (ringOuterRef.current) ringOuterRef.current.rotation.z += dt * 0.24;
    if (ringInnerRef.current) ringInnerRef.current.rotation.y -= dt * 0.38;
  });

  return (
    <group>
      {/* Ambient golden-cyan lensing aura */}
      <sprite scale={isActive ? [4.1, 4.1, 1] : [2.8, 2.8, 1]}>
        <spriteMaterial
          map={glowTex}
          color="#E8C96D"
          transparent
          opacity={isActive ? 0.38 : 0.22}
          blending={THREE.AdditiveBlending}
          depthWrite={false}
        />
      </sprite>

      {/* Main swirling accretion vortex plane */}
      <mesh>
        <planeGeometry args={[2.55, 2.55]} />
        <shaderMaterial
          vertexShader={WORMHOLE_VERTEX_SHADER}
          fragmentShader={WORMHOLE_FRAGMENT_SHADER}
          uniforms={uniforms}
          transparent
          blending={THREE.AdditiveBlending}
          depthWrite={false}
          side={THREE.DoubleSide}
        />
      </mesh>

      {/* Dark gravitational throat / event horizon */}
      <mesh position={[0, 0, -0.02]}>
        <sphereGeometry args={[0.31, 32, 24]} />
        <meshBasicMaterial color="#020308" />
      </mesh>

      {/* Tilted Einstein-Rosen astrolabe gimbal rings */}
      <mesh ref={ringOuterRef} rotation={[1.15, 0.25, 0]}>
        <torusGeometry args={[0.88, 0.012, 8, 64]} />
        <meshBasicMaterial
          color="#E8C96D"
          transparent
          opacity={isActive ? 0.72 : 0.34}
        />
      </mesh>
      <mesh ref={ringInnerRef} rotation={[0.45, 0.9, 0]}>
        <torusGeometry args={[0.66, 0.01, 8, 56]} />
        <meshBasicMaterial
          color="#7DD3D8"
          transparent
          opacity={isActive ? 0.62 : 0.28}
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
  const { camera, gl } = useThree();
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

  const textures = useMemo(() => {
    return {
      glow: createSoftGlowTexture(),
      hullTex: createHullPlatingTexture(),
      hullBumpTex: createHullBumpTexture(),
      envMap: createOrbitalEnvMap(gl),
      earth: createEarthTexture(),
      clouds: createEarthCloudsTexture(),
      ocean: createOceanExoplanetTexture(),
      neural: createNeuralWorldTexture(),
      planet: createRingedPlanetTexture(),
      ring: createSaturnRingTexture(),
      solar: createSolarPanelTexture(),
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

    const thrustBoost = Math.min(1.5, 0.8 + vel * 2.4);
    if (plumeRef.current) {
      plumeRef.current.scale.set(
        0.95 + Math.sin(elapsed * 19) * 0.05,
        thrustBoost + Math.cos(elapsed * 23) * 0.08,
        0.95 + Math.sin(elapsed * 19) * 0.05,
      );
    }
    if (plumeCoreRef.current) {
      plumeCoreRef.current.scale.set(1, thrustBoost * 0.94, 1);
    }
    if (plumeSpriteRef.current) {
      const sp = 0.98 * thrustBoost;
      plumeSpriteRef.current.scale.set(sp, sp, 1);
      plumeSpriteRef.current.material.opacity = Math.min(0.95, 0.52 + vel * 1.5);
    }

    if (nextBeaconRef.current) {
      nextBeaconRef.current.rotation.y += dt * 0.42;
      nextBeaconRef.current.rotation.x = Math.sin(elapsed * 0.6) * 0.25;
    }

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

      <ambientLight intensity={0.46} color="#C7D2FE" />
      <directionalLight position={[12, 14, 14]} intensity={2.1} color="#FFF4E0" />
      <directionalLight position={[-12, -8, -6]} intensity={0.72} color="#7DD3D8" />

      <DeepSpaceBackdrop
        isMobile={isMobile}
        galaxyTexA={textures.galaxyA}
        galaxyTexB={textures.galaxyB}
        galaxyTexC={textures.galaxyC}
      />

      <primitive object={axisLineObj} />
      <primitive object={tetherLineObj} />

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

      <primitive object={futureLineObj} />

      {/* Next destination beacon beyond the wormhole */}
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

      {/* Every milestone is now a distinctly unique world/structure */}
      {entries.map((entry, idx) => {
        const pos = waypointPositions[idx];
        const meta = WAYPOINT_META[entry.type];
        const isActive = idx === activeIndex;
        const scale = isActive ? 1.16 : 0.94;

        let visual: React.ReactNode;
        if (idx === 0) {
          visual = (
            <EarthWaypoint
              earthTex={textures.earth}
              cloudsTex={textures.clouds}
              glowTex={textures.glow}
              isActive={isActive}
            />
          );
        } else if (idx === 1) {
          visual = (
            <RingedGiantWaypoint
              planetTex={textures.planet}
              ringTex={textures.ring}
              glowTex={textures.glow}
              isActive={isActive}
            />
          );
        } else if (idx === 2) {
          visual = (
            <OceanWebPlanetWaypoint
              oceanTex={textures.ocean}
              glowTex={textures.glow}
              isActive={isActive}
            />
          );
        } else if (idx === 3) {
          visual = (
            <NeuralWorldWaypoint
              neuralTex={textures.neural}
              glowTex={textures.glow}
              isActive={isActive}
            />
          );
        } else if (idx === 4) {
          visual = (
            <WorkStationWaypoint
              solarTex={textures.solar}
              glowTex={textures.glow}
              isActive={isActive}
            />
          );
        } else {
          visual = (
            <WormholePortalWaypoint
              glowTex={textures.glow}
              isActive={isActive}
            />
          );
        }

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
              <torusGeometry args={[0.98, 0.008, 6, 52]} />
              <meshBasicMaterial
                color={meta.accentHex}
                transparent
                opacity={isActive ? 0.48 : 0.14}
              />
            </mesh>
            {visual}
          </group>
        );
      })}

      {/* Avengers / Quinjet-inspired bright titanium stealth spacecraft */}
      <AvengersSpacecraft
        probeRef={probeRef}
        glowTex={textures.glow}
        hullTex={textures.hullTex}
        hullBumpTex={textures.hullBumpTex}
        envMap={textures.envMap}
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
