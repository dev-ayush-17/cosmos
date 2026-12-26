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
} from './shaders/flightLog';
import { SceneErrorBoundary } from './SceneErrorBoundary';

export interface FlightLogSceneProps {
  entries: FlightLogEntry[];
  /** Mutable scroll progress ref in [0, 1] (0 = launch, ~0.86 = current position, 1 = next destination) */
  progressRef: React.MutableRefObject<number>;
  activeIndex: number;
  isMobile: boolean;
  onSelectEntry: (index: number) => void;
  onUnavailable?: (unavailable: boolean) => void;
}

const HELIX_HEIGHT = 18;
const WAYPOINT_MAX_T = 0.86;

/** Deterministic pseudo-random generator for textures & dust */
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
  grad.addColorStop(0.18, 'rgba(255,255,255,0.75)');
  grad.addColorStop(0.45, 'rgba(255,255,255,0.22)');
  grad.addColorStop(0.75, 'rgba(255,255,255,0.05)');
  grad.addColorStop(1.0, 'rgba(255,255,255,0.0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);
  const tex = new THREE.CanvasTexture(canvas);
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

  // Soft core halo
  const core = ctx.createRadialGradient(c, c, 0, c, c, c * 0.45);
  core.addColorStop(0, 'rgba(255,252,238,1)');
  core.addColorStop(0.2, 'rgba(255,232,168,0.65)');
  core.addColorStop(0.55, 'rgba(232,201,109,0.14)');
  core.addColorStop(1, 'rgba(232,201,109,0)');
  ctx.fillStyle = core;
  ctx.fillRect(0, 0, size, size);

  // 6-point JWST-style razor spikes
  ctx.save();
  ctx.translate(c, c);
  for (let i = 0; i < 3; i++) {
    ctx.save();
    ctx.rotate((i * Math.PI) / 3);
    const len = i === 0 ? c * 0.96 : c * 0.78;
    const g = ctx.createLinearGradient(-len, 0, len, 0);
    g.addColorStop(0, 'rgba(255,244,210,0)');
    g.addColorStop(0.35, 'rgba(255,244,210,0.28)');
    g.addColorStop(0.5, 'rgba(255,255,255,0.95)');
    g.addColorStop(0.65, 'rgba(255,244,210,0.28)');
    g.addColorStop(1, 'rgba(255,244,210,0)');
    ctx.fillStyle = g;
    ctx.fillRect(-len, -1.6, len * 2, 3.2);
    ctx.restore();
  }
  ctx.restore();

  const tex = new THREE.CanvasTexture(canvas);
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
    const polar = Math.pow(Math.abs(Math.sin(lat)), 2.8);

    for (let x = 0; x < width; x++) {
      const u = (x / width) * Math.PI * 2;
      const swirl =
        0.045 * Math.sin(u * 3 + v * 16) +
        0.025 * Math.cos(u * 5 - v * 28);
      const band =
        0.5 +
        0.3 * Math.sin((v + swirl) * 26) +
        0.16 * Math.cos((v - swirl * 0.6) * 52) +
        0.08 * Math.sin(u * 2 + v * 12);

      const t = Math.max(0, Math.min(1, band * (1 - polar * 0.25)));
      // Deep obsidian-violet -> muted amethyst -> pale lavender mist
      const r = Math.round(46 + t * 128 + polar * 18);
      const g = Math.round(38 + t * 108 + polar * 14);
      const b = Math.round(78 + t * 132 + polar * 22);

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

function createSaturnRingTexture(): THREE.CanvasTexture {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = 1;
  const ctx = canvas.getContext('2d')!;
  const img = ctx.createImageData(size, 1);

  for (let x = 0; x < size; x++) {
    const r = x / (size - 1);
    // Inner C ring -> bright B ring -> Cassini gap -> outer A ring -> fade
    let alpha = 0;
    if (r > 0.08 && r < 0.24) {
      alpha = ((r - 0.08) / 0.16) * 0.28;
    } else if (r >= 0.24 && r < 0.58) {
      alpha = 0.52 + 0.25 * Math.sin(r * 95);
    } else if (r >= 0.58 && r < 0.66) {
      // Cassini-style division
      alpha = 0.06;
    } else if (r >= 0.66 && r < 0.92) {
      alpha = 0.34 + 0.18 * Math.cos(r * 115);
    } else if (r >= 0.92 && r < 0.99) {
      alpha = (1 - (r - 0.92) / 0.07) * 0.24;
    }

    const shimmer = 0.85 + 0.15 * Math.sin(r * 180);
    const idx = x * 4;
    img.data[idx] = Math.round(188 * shimmer);
    img.data[idx + 1] = Math.round(174 * shimmer);
    img.data[idx + 2] = Math.round(224 * shimmer);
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

  // Subtle metallic gold-amber photovoltaic cells
  const cols = 8;
  const rows = 4;
  const cw = w / cols;
  const ch = h / rows;

  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      ctx.fillStyle = (r + c) % 2 === 0 ? '#7E5A32' : '#6A4A28';
      ctx.fillRect(c * cw + 1.5, r * ch + 1.5, cw - 3, ch - 3);
      ctx.strokeStyle = 'rgba(232, 197, 155, 0.35)';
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

/** Realistic Voyager / Cassini-inspired deep-space probe */
function SpaceProbe({
  probeRef,
  glowTex,
  plumeRef,
  plumeSpriteRef,
}: {
  probeRef: React.RefObject<THREE.Group | null>;
  glowTex: THREE.CanvasTexture;
  plumeRef: React.RefObject<THREE.Mesh | null>;
  plumeSpriteRef: React.RefObject<THREE.Sprite | null>;
}) {
  const dishGeometry = useMemo(() => {
    const pts: THREE.Vector2[] = [];
    for (let i = 0; i <= 14; i++) {
      const t = i / 14;
      const r = t * 0.42;
      const y = r * r * 0.95;
      pts.push(new THREE.Vector2(r, y));
    }
    const geo = new THREE.LatheGeometry(pts, 32);
    geo.rotateX(Math.PI / 2);
    return geo;
  }, []);

  useEffect(() => {
    return () => {
      dishGeometry.dispose();
    };
  }, [dishGeometry]);

  return (
    <group ref={probeRef}>
      {/* Aft Ion Thruster Glow Halo */}
      <sprite ref={plumeSpriteRef} position={[0, 0, -0.68]} scale={[0.95, 0.95, 1]}>
        <spriteMaterial
          map={glowTex}
          color="#7DD3D8"
          transparent
          opacity={0.78}
          blending={THREE.AdditiveBlending}
          depthWrite={false}
        />
      </sprite>

      {/* Ion Thruster Plasma Cone */}
      <mesh
        ref={plumeRef}
        position={[0, 0, -0.62]}
        rotation={[-Math.PI / 2, 0, 0]}
      >
        <coneGeometry args={[0.11, 0.72, 16, 1, true]} />
        <meshBasicMaterial
          color="#9CE3E7"
          transparent
          opacity={0.62}
          blending={THREE.AdditiveBlending}
          depthWrite={false}
          side={THREE.DoubleSide}
        />
      </mesh>

      {/* Thruster nozzle bell */}
      <mesh position={[0, 0, -0.24]} rotation={[Math.PI / 2, 0, 0]}>
        <cylinderGeometry args={[0.06, 0.1, 0.12, 14]} />
        <meshStandardMaterial color="#374151" metalness={0.85} roughness={0.32} />
      </mesh>

      {/* Octagonal Gold-Foil MLI Thermal Bus */}
      <mesh position={[0, 0, -0.04]} rotation={[Math.PI / 2, 0, 0]}>
        <cylinderGeometry args={[0.17, 0.18, 0.28, 8]} />
        <meshStandardMaterial
          color="#C99A5B"
          metalness={0.88}
          roughness={0.36}
          emissive="#3A240C"
          emissiveIntensity={0.35}
        />
      </mesh>

      {/* Forward Avionics Collar */}
      <mesh position={[0, 0, 0.13]} rotation={[Math.PI / 2, 0, 0]}>
        <cylinderGeometry args={[0.13, 0.15, 0.08, 16]} />
        <meshStandardMaterial color="#1F2937" metalness={0.7} roughness={0.35} />
      </mesh>

      {/* Parabolic High-Gain Dish Antenna */}
      <mesh geometry={dishGeometry} position={[0, 0, 0.16]}>
        <meshStandardMaterial
          color="#E8E6E0"
          metalness={0.28}
          roughness={0.42}
          side={THREE.DoubleSide}
        />
      </mesh>

      {/* Feed-horn tripod receiver cap */}
      <mesh position={[0, 0, 0.34]}>
        <sphereGeometry args={[0.032, 12, 12]} />
        <meshStandardMaterial
          color="#F0EEE9"
          emissive="#7DD3D8"
          emissiveIntensity={0.85}
          metalness={0.6}
          roughness={0.25}
        />
      </mesh>

      {/* Tripod struts */}
      {[0, 1, 2].map((i) => {
        const ang = (i * Math.PI * 2) / 3;
        return (
          <mesh
            key={i}
            position={[Math.cos(ang) * 0.12, Math.sin(ang) * 0.12, 0.26]}
            rotation={[Math.sin(ang) * 0.65, -Math.cos(ang) * 0.65, 0]}
          >
            <cylinderGeometry args={[0.008, 0.008, 0.26, 6]} />
            <meshStandardMaterial color="#9CA3AF" metalness={0.8} roughness={0.3} />
          </mesh>
        );
      })}

      {/* Magnetometer Boom */}
      <mesh position={[0.42, 0.02, -0.04]} rotation={[0, 0, Math.PI / 2]}>
        <cylinderGeometry args={[0.008, 0.011, 0.56, 6]} />
        <meshStandardMaterial color="#B5BAC4" metalness={0.85} roughness={0.3} />
      </mesh>
      <mesh position={[0.7, 0.02, -0.04]}>
        <sphereGeometry args={[0.026, 10, 10]} />
        <meshStandardMaterial color="#E5E7EB" metalness={0.75} roughness={0.25} />
      </mesh>

      {/* RTG Power Boom */}
      <mesh position={[-0.28, -0.02, -0.08]} rotation={[0, 0, Math.PI / 2]}>
        <cylinderGeometry args={[0.028, 0.032, 0.26, 8]} />
        <meshStandardMaterial color="#374151" metalness={0.8} roughness={0.4} />
      </mesh>
    </group>
  );
}

/** Realistic Ringed Planet for Education waypoints */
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
  const rimUniforms = useMemo(
    () => ({
      uColor: { value: new THREE.Color('#C1B5E3') },
      uIntensity: { value: 0.78 },
      uPower: { value: 2.6 },
    }),
    [],
  );

  const ringGeo = useMemo(() => {
    const geo = new THREE.RingGeometry(0.62, 1.16, 64);
    const pos = geo.attributes.position;
    const uv = geo.attributes.uv;
    const v3 = new THREE.Vector3();
    for (let i = 0; i < pos.count; i++) {
      v3.fromBufferAttribute(pos, i);
      const radius = v3.length();
      uv.setXY(i, (radius - 0.62) / (1.16 - 0.62), 0.5);
    }
    geo.rotateX(-Math.PI / 2);
    return geo;
  }, []);

  useEffect(() => () => ringGeo.dispose(), [ringGeo]);

  useFrame((_, delta) => {
    const dt = Math.min(delta, 0.05);
    if (spinRef.current) spinRef.current.rotation.y += dt * (isActive ? 0.28 : 0.14);
  });

  return (
    <group>
      {/* Ambient soft violet halo */}
      <sprite scale={isActive ? [2.9, 2.9, 1] : [2.1, 2.1, 1]}>
        <spriteMaterial
          map={glowTex}
          color="#9E8EC9"
          transparent
          opacity={isActive ? 0.42 : 0.22}
          blending={THREE.AdditiveBlending}
          depthWrite={false}
        />
      </sprite>

      <group rotation={[0.38, 0.2, -0.26]}>
        {/* Gas giant body */}
        <mesh ref={spinRef}>
          <sphereGeometry args={[0.46, 36, 24]} />
          <meshStandardMaterial
            map={planetTex}
            roughness={0.78}
            metalness={0.08}
            emissive="#251D3D"
            emissiveIntensity={isActive ? 0.55 : 0.28}
          />
        </mesh>

        {/* Atmospheric Fresnel limb glow */}
        <mesh scale={1.045}>
          <sphereGeometry args={[0.46, 32, 20]} />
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
            opacity={isActive ? 0.94 : 0.72}
            side={THREE.DoubleSide}
            depthWrite={false}
          />
        </mesh>
      </group>
    </group>
  );
}

/** Realistic Modular Orbital Station for Work / Internship waypoints */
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
      stationRef.current.rotation.y += dt * (isActive ? 0.26 : 0.14);
    }
    if (beaconRef.current) {
      const pulse = 0.5 + 0.5 * Math.sin(state.clock.elapsedTime * 3.1);
      beaconRef.current.material.opacity = (isActive ? 0.45 : 0.2) + pulse * 0.45;
    }
  });

  return (
    <group>
      <sprite scale={isActive ? [2.6, 2.6, 1] : [1.85, 1.85, 1]}>
        <spriteMaterial
          map={glowTex}
          color="#D4A574"
          transparent
          opacity={isActive ? 0.34 : 0.18}
          blending={THREE.AdditiveBlending}
          depthWrite={false}
        />
      </sprite>

      <group ref={stationRef} rotation={[0.24, 0.4, 0.12]}>
        {/* Main horizontal truss spine */}
        <mesh rotation={[0, 0, Math.PI / 2]}>
          <boxGeometry args={[0.05, 1.68, 0.05]} />
          <meshStandardMaterial color="#8A919E" metalness={0.85} roughness={0.35} />
        </mesh>

        {/* Pressurized central habitat module */}
        <mesh rotation={[Math.PI / 2, 0, 0]}>
          <cylinderGeometry args={[0.11, 0.11, 0.72, 16]} />
          <meshStandardMaterial
            color="#D4D7DD"
            metalness={0.62}
            roughness={0.34}
          />
        </mesh>

        {/* Cross lab node */}
        <mesh>
          <sphereGeometry args={[0.135, 16, 16]} />
          <meshStandardMaterial
            color="#E8C59B"
            metalness={0.72}
            roughness={0.28}
            emissive="#6A4520"
            emissiveIntensity={isActive ? 0.5 : 0.22}
          />
        </mesh>

        {/* Forward & aft docking collars */}
        {[-0.38, 0.38].map((z) => (
          <mesh key={z} position={[0, 0, z]} rotation={[Math.PI / 2, 0, 0]}>
            <cylinderGeometry args={[0.075, 0.09, 0.08, 12]} />
            <meshStandardMaterial color="#4B5563" metalness={0.82} roughness={0.3} />
          </mesh>
        ))}

        {/* Twin Photovoltaic Solar Array Wing Pairs */}
        {[-0.64, 0.64].map((x) => (
          <group key={x} position={[x, 0, 0]}>
            <mesh position={[0, 0.34, 0]}>
              <boxGeometry args={[0.24, 0.56, 0.012]} />
              <meshStandardMaterial
                map={solarTex}
                metalness={0.68}
                roughness={0.28}
                emissive="#4A2E10"
                emissiveIntensity={isActive ? 0.42 : 0.2}
              />
            </mesh>
            <mesh position={[0, -0.34, 0]}>
              <boxGeometry args={[0.24, 0.56, 0.012]} />
              <meshStandardMaterial
                map={solarTex}
                metalness={0.68}
                roughness={0.28}
                emissive="#4A2E10"
                emissiveIntensity={isActive ? 0.42 : 0.2}
              />
            </mesh>
          </group>
        ))}

        {/* Thermal Radiator fins */}
        {[-0.22, 0.22].map((x) => (
          <mesh key={x} position={[x, 0, -0.26]} rotation={[0.3, 0, 0]}>
            <boxGeometry args={[0.1, 0.012, 0.28]} />
            <meshStandardMaterial color="#CBD5E1" metalness={0.35} roughness={0.5} />
          </mesh>
        ))}

        {/* Navigation beacon light */}
        <sprite ref={beaconRef} position={[0, 0.2, 0]} scale={[0.38, 0.38, 1]}>
          <spriteMaterial
            map={glowTex}
            color="#FDE68A"
            transparent
            opacity={0.75}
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
      const s = (isActive ? 1.95 : 1.25) * flicker;
      flareRef.current.scale.set(s, s, 1);
      flareRef.current.material.opacity = (isActive ? 0.72 : 0.42) * flicker;
    }
    if (plumeRef.current) {
      plumeRef.current.scale.set(1, flicker, 1);
    }
  });

  return (
    <group rotation={[0.25, -0.35, -0.45]}>
      {/* Launch Flare Sprite */}
      <sprite ref={flareRef} position={[0, -0.48, 0]} scale={[1.6, 1.6, 1]}>
        <spriteMaterial
          map={glowTex}
          color="#7DD3D8"
          transparent
          opacity={0.55}
          blending={THREE.AdditiveBlending}
          depthWrite={false}
        />
      </sprite>

      {/* Plasma Exhaust Plume */}
      <mesh ref={plumeRef} position={[0, -0.62, 0]} rotation={[Math.PI, 0, 0]}>
        <coneGeometry args={[0.13, 0.78, 16, 1, true]} />
        <meshBasicMaterial
          color="#9CE3E7"
          transparent
          opacity={isActive ? 0.72 : 0.42}
          blending={THREE.AdditiveBlending}
          depthWrite={false}
          side={THREE.DoubleSide}
        />
      </mesh>

      {/* Inner white-hot shock diamond core */}
      <mesh position={[0, -0.36, 0]} rotation={[Math.PI, 0, 0]}>
        <coneGeometry args={[0.06, 0.34, 12, 1, true]} />
        <meshBasicMaterial
          color="#FFFFFF"
          transparent
          opacity={0.78}
          blending={THREE.AdditiveBlending}
          depthWrite={false}
        />
      </mesh>

      {/* Ogive Payload Fairing */}
      <mesh position={[0, 0.42, 0]}>
        <coneGeometry args={[0.125, 0.34, 20]} />
        <meshStandardMaterial color="#E5E7EB" metalness={0.35} roughness={0.32} />
      </mesh>

      {/* Interstage ring */}
      <mesh position={[0, 0.21, 0]}>
        <cylinderGeometry args={[0.125, 0.125, 0.08, 20]} />
        <meshStandardMaterial color="#1F2937" metalness={0.8} roughness={0.35} />
      </mesh>

      {/* Cryogenic Fuselage */}
      <mesh position={[0, -0.04, 0]}>
        <cylinderGeometry args={[0.125, 0.115, 0.42, 20]} />
        <meshStandardMaterial
          color="#CFD6DF"
          metalness={0.62}
          roughness={0.3}
          emissive="#163F47"
          emissiveIntensity={isActive ? 0.48 : 0.2}
        />
      </mesh>

      {/* Stabilizing Fins */}
      {[0, 1, 2, 3].map((i) => {
        const ang = (i * Math.PI) / 2;
        return (
          <mesh
            key={i}
            position={[Math.cos(ang) * 0.145, -0.17, Math.sin(ang) * 0.145]}
            rotation={[0, -ang, 0]}
          >
            <boxGeometry args={[0.1, 0.18, 0.016]} />
            <meshStandardMaterial color="#374151" metalness={0.75} roughness={0.35} />
          </mesh>
        );
      })}
    </group>
  );
}

/** Pulsing JWST-style Diffraction Star for Achievement waypoints */
function AchievementStarWaypoint({
  glowTex,
  diffractionTex,
  isActive,
}: {
  glowTex: THREE.CanvasTexture;
  diffractionTex: THREE.CanvasTexture;
  isActive: boolean;
}) {
  const spikeRef = useRef<THREE.Sprite>(null);
  const haloRef = useRef<THREE.Sprite>(null);
  const ringRef = useRef<THREE.Mesh>(null);

  useFrame((state, delta) => {
    const dt = Math.min(delta, 0.05);
    const pulse = 0.88 + 0.12 * Math.sin(state.clock.elapsedTime * 2.4);
    if (spikeRef.current) {
      const s = (isActive ? 3.1 : 2.15) * pulse;
      spikeRef.current.scale.set(s, s, 1);
      spikeRef.current.material.opacity = (isActive ? 0.95 : 0.72) * pulse;
    }
    if (haloRef.current) {
      const h = (isActive ? 2.4 : 1.7) * pulse;
      haloRef.current.scale.set(h, h, 1);
    }
    if (ringRef.current) {
      ringRef.current.rotation.z += dt * 0.24;
    }
  });

  return (
    <group>
      <sprite ref={haloRef} scale={[2.0, 2.0, 1]}>
        <spriteMaterial
          map={glowTex}
          color="#E8C96D"
          transparent
          opacity={isActive ? 0.56 : 0.34}
          blending={THREE.AdditiveBlending}
          depthWrite={false}
        />
      </sprite>

      <sprite ref={spikeRef} scale={[2.5, 2.5, 1]}>
        <spriteMaterial
          map={diffractionTex}
          color="#F7E39E"
          transparent
          opacity={0.85}
          blending={THREE.AdditiveBlending}
          depthWrite={false}
        />
      </sprite>

      {/* Incandescent core */}
      <mesh>
        <sphereGeometry args={[0.22, 24, 24]} />
        <meshBasicMaterial color="#FFF9E6" />
      </mesh>

      {/* Astrolabe halo ring */}
      <mesh ref={ringRef} rotation={[1.15, 0.35, 0]}>
        <torusGeometry args={[0.56, 0.011, 8, 64]} />
        <meshBasicMaterial
          color="#E8C96D"
          transparent
          opacity={isActive ? 0.65 : 0.32}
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
  const radius = isMobile ? 2.15 : 3.25;
  const turns = useMemo(() => Math.max(1.25, entries.length / 3), [entries.length]);

  // Pre-allocated scratch math objects (zero GC allocations per frame)
  const smoothProgressRef = useRef(progressRef.current);
  const lastSmoothRef = useRef(progressRef.current);
  const probePos = useMemo(() => new THREE.Vector3(), []);
  const probeTan = useMemo(() => new THREE.Vector3(), []);
  const targetPos = useMemo(() => new THREE.Vector3(), []);
  const lookAtTarget = useMemo(() => new THREE.Vector3(), []);
  const desiredCamPos = useMemo(() => new THREE.Vector3(), []);
  const desiredLookAt = useMemo(() => new THREE.Vector3(), []);
  const smoothLookAt = useMemo(() => new THREE.Vector3(0, 1.5, 0), []);
  const probeRef = useRef<THREE.Group>(null);
  const plumeRef = useRef<THREE.Mesh>(null);
  const plumeSpriteRef = useRef<THREE.Sprite>(null);
  const nextBeaconRef = useRef<THREE.Group>(null);

  // Build procedural textures once and clean up on unmount
  const textures = useMemo(() => {
    return {
      glow: createSoftGlowTexture(),
      diffraction: createDiffractionTexture(),
      planet: createRingedPlanetTexture(),
      ring: createSaturnRingTexture(),
      solar: createSolarPanelTexture(),
    };
  }, []);

  useEffect(() => {
    return () => {
      textures.glow.dispose();
      textures.diffraction.dispose();
      textures.planet.dispose();
      textures.ring.dispose();
      textures.solar.dispose();
    };
  }, [textures]);

  // Build continuous helical CatmullRomCurve3 trajectory
  const {
    curve,
    tubeGeo,
    waypointPositions,
    futureLineObj,
    nextDestPos,
    dustGeo,
    axisLineObj,
    tetherLineObj,
  } = useMemo(() => {
    const sampleCount = 72;
    const pts: THREE.Vector3[] = [];
    for (let i = 0; i <= sampleCount; i++) {
      const t = i / sampleCount;
      const angle = t * Math.PI * 2 * turns - Math.PI * 0.65;
      const y = t * HELIX_HEIGHT;
      // Gently widen and drift forward past the last waypoint into the future
      const futureT = Math.max(0, (t - WAYPOINT_MAX_T) / (1 - WAYPOINT_MAX_T));
      const r = radius * (1 - futureT * 0.35);
      pts.push(new THREE.Vector3(Math.cos(angle) * r, y, Math.sin(angle) * r));
    }

    const helixCurve = new THREE.CatmullRomCurve3(pts, false, 'centripetal');
    const helixTube = new THREE.TubeGeometry(helixCurve, 280, 0.075, 12, false);

    // Waypoint positions along [0, WAYPOINT_MAX_T]
    const wpPos = entries.map((_, idx) => {
      const frac = entries.length > 1 ? idx / (entries.length - 1) : 0;
      const t = frac * WAYPOINT_MAX_T;
      return helixCurve.getPointAt(t);
    });

    // Future dashed extension line beyond the final waypoint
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
      opacity: 0.52,
    });
    const fLine = new THREE.Line(fGeo, fMat);
    fLine.computeLineDistances();

    const dest = helixCurve.getPointAt(1);

    // Central ephemeris axis line
    const axisGeo = new THREE.BufferGeometry().setFromPoints([
      new THREE.Vector3(0, -1.2, 0),
      new THREE.Vector3(0, HELIX_HEIGHT + 1.2, 0),
    ]);
    const axisMat = new THREE.LineBasicMaterial({
      color: '#F0EEE9',
      transparent: true,
      opacity: 0.08,
    });
    const aLine = new THREE.Line(axisGeo, axisMat);

    // Radial ephemeris tethers from central axis to each waypoint
    const tetherPts: THREE.Vector3[] = [];
    wpPos.forEach((p) => {
      tetherPts.push(new THREE.Vector3(0, p.y, 0), p.clone());
    });
    const tGeo = new THREE.BufferGeometry().setFromPoints(tetherPts);
    const tMat = new THREE.LineBasicMaterial({
      color: '#7DD3D8',
      transparent: true,
      opacity: 0.14,
    });
    const tLine = new THREE.LineSegments(tGeo, tMat);

    // Ambient cosmic dust field
    const rand = mulberry32(4217);
    const dustCount = isMobile ? 220 : 420;
    const dustArr = new Float32Array(dustCount * 3);
    for (let i = 0; i < dustCount; i++) {
      dustArr[i * 3] = (rand() - 0.5) * 34;
      dustArr[i * 3 + 1] = -4 + rand() * (HELIX_HEIGHT + 10);
      dustArr[i * 3 + 2] = -14 + rand() * 24;
    }
    const dGeo = new THREE.BufferGeometry();
    dGeo.setAttribute('position', new THREE.BufferAttribute(dustArr, 3));

    return {
      curve: helixCurve,
      tubeGeo: helixTube,
      waypointPositions: wpPos,
      futureLineObj: fLine,
      nextDestPos: dest,
      dustGeo: dGeo,
      axisLineObj: aLine,
      tetherLineObj: tLine,
    };
  }, [entries, radius, turns, isMobile]);

  useEffect(() => {
    return () => {
      tubeGeo.dispose();
      futureLineObj.geometry.dispose();
      (futureLineObj.material as THREE.Material).dispose();
      axisLineObj.geometry.dispose();
      (axisLineObj.material as THREE.Material).dispose();
      tetherLineObj.geometry.dispose();
      (tetherLineObj.material as THREE.Material).dispose();
      dustGeo.dispose();
    };
  }, [tubeGeo, futureLineObj, axisLineObj, tetherLineObj, dustGeo]);

  const tubeUniforms = useMemo(
    () => ({
      uProgress: { value: 0 },
      uTime: { value: 0 },
      uColorTrail: { value: new THREE.Color('#7DD3D8') },
      uColorHead: { value: new THREE.Color('#FFFFFF') },
      uColorAhead: { value: new THREE.Color('#64748B') },
    }),
    [],
  );

  useFrame((state, delta) => {
    const dt = Math.min(delta, 0.05);
    const elapsed = state.clock.elapsedTime;

    // Smoothly damp scroll progress toward actual DOM scroll progress
    const targetP = Math.max(0, Math.min(1, progressRef.current));
    const lerpFactor = 1 - Math.exp(-dt * 8.5);
    smoothProgressRef.current += (targetP - smoothProgressRef.current) * lerpFactor;
    const p = smoothProgressRef.current;

    const vel = Math.abs(p - lastSmoothRef.current) / Math.max(dt, 0.001);
    lastSmoothRef.current = p;

    // Update helix tube shader directly (no allocations, no setState)
    tubeUniforms.uProgress.value = Math.min(p, WAYPOINT_MAX_T + 0.01);
    tubeUniforms.uTime.value = elapsed;

    // Probe follows curve up to "Current position" then gently hovers near launch heading
    const probeT = Math.min(p, WAYPOINT_MAX_T + 0.03);
    curve.getPointAt(probeT, probePos);
    curve.getTangentAt(probeT, probeTan);

    if (probeRef.current) {
      probeRef.current.position.copy(probePos);
      targetPos.copy(probePos).add(probeTan);
      probeRef.current.lookAt(targetPos);
      // Slight gentle bank/roll for living motion
      probeRef.current.rotateZ(Math.sin(elapsed * 1.1) * 0.12);
    }

    // Dynamic ion thruster flare tied to scroll velocity
    const thrustBoost = Math.min(1.4, 0.72 + vel * 2.2);
    if (plumeRef.current) {
      plumeRef.current.scale.set(
        0.95 + Math.sin(elapsed * 19) * 0.06,
        thrustBoost + Math.cos(elapsed * 23) * 0.08,
        0.95 + Math.sin(elapsed * 19) * 0.06,
      );
    }
    if (plumeSpriteRef.current) {
      const sp = 0.85 * thrustBoost;
      plumeSpriteRef.current.scale.set(sp, sp, 1);
      plumeSpriteRef.current.material.opacity = Math.min(0.95, 0.45 + vel * 1.6);
    }

    // Subtle rotation for Next Destination beacon
    if (nextBeaconRef.current) {
      nextBeaconRef.current.rotation.y += dt * 0.42;
      nextBeaconRef.current.rotation.x = Math.sin(elapsed * 0.6) * 0.25;
    }

    // Smooth camera glides vertically beside the probe
    // Offset slightly left on desktop so the HTML log card breathes cleanly on the right
    const camXOffset = isMobile ? 0 : 1.7;
    const camZDist = isMobile ? 12.2 : 11.4;
    const focusY = p * HELIX_HEIGHT;

    desiredCamPos.set(
      camXOffset + Math.sin(elapsed * 0.16) * 0.28,
      focusY + (isMobile ? 0.5 : 0.9),
      camZDist,
    );
    camera.position.lerp(desiredCamPos, 1 - Math.exp(-dt * 4.2));

    desiredLookAt.set(
      isMobile ? 0 : 1.25,
      focusY + (isMobile ? -0.8 : 0.15),
      0,
    );
    smoothLookAt.lerp(desiredLookAt, 1 - Math.exp(-dt * 5.0));
    lookAtTarget.copy(smoothLookAt);
    camera.lookAt(lookAtTarget);
  });

  return (
    <>
      <color attach="background" args={['#000000']} />

      {/* Restrained directional + rim lighting matching the portfolio's crisp space mood */}
      <ambientLight intensity={0.38} color="#C7D2FE" />
      <directionalLight position={[10, 18, 12]} intensity={1.85} color="#FFF4E0" />
      <directionalLight position={[-12, -4, -6]} intensity={0.62} color="#7DD3D8" />

      {/* Subtle ambient deep-space dust */}
      <points geometry={dustGeo}>
        <pointsMaterial
          color="#E2E8F0"
          size={isMobile ? 0.09 : 0.075}
          transparent
          opacity={0.42}
          sizeAttenuation
          depthWrite={false}
        />
      </points>

      {/* Central ephemeris axis and radial waypoint tethers */}
      <primitive object={axisLineObj} />
      <primitive object={tetherLineObj} />

      {/* Continuous glowing helical trajectory tube */}
      <mesh geometry={tubeGeo}>
        <shaderMaterial
          vertexShader={HELIX_TUBE_VERTEX_SHADER}
          fragmentShader={HELIX_TUBE_FRAGMENT_SHADER}
          uniforms={tubeUniforms}
          transparent
          depthWrite={false}
          side={THREE.DoubleSide}
        />
      </mesh>

      {/* Future dashed trajectory extension */}
      <primitive object={futureLineObj} />

      {/* Next destination beacon at the end of the dashed path */}
      <group ref={nextBeaconRef} position={nextDestPos}>
        <mesh>
          <torusGeometry args={[0.52, 0.016, 10, 48]} />
          <meshBasicMaterial color="#7DD3D8" transparent opacity={0.55} />
        </mesh>
        <mesh rotation={[Math.PI / 2.2, 0.3, 0]}>
          <torusGeometry args={[0.38, 0.012, 8, 40]} />
          <meshBasicMaterial color="#F0EEE9" transparent opacity={0.38} />
        </mesh>
        <sprite scale={[1.45, 1.45, 1]}>
          <spriteMaterial
            map={textures.glow}
            color="#7DD3D8"
            transparent
            opacity={0.38}
            blending={THREE.AdditiveBlending}
            depthWrite={false}
          />
        </sprite>
        <mesh>
          <sphereGeometry args={[0.09, 16, 16]} />
          <meshBasicMaterial color="#F0EEE9" />
        </mesh>
      </group>

      {/* Waypoints along the helix */}
      {entries.map((entry, idx) => {
        const pos = waypointPositions[idx];
        const meta = WAYPOINT_META[entry.type];
        const isActive = idx === activeIndex;
        const scale = isActive ? 1.12 : 0.9;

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
            {/* Subtle orbital plane anchor ring around every waypoint */}
            <mesh rotation={[Math.PI / 2, 0, 0]}>
              <torusGeometry args={[0.92, 0.008, 6, 48]} />
              <meshBasicMaterial
                color={meta.accentHex}
                transparent
                opacity={isActive ? 0.42 : 0.12}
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
                isActive={isActive}
              />
            )}
          </group>
        );
      })}

      {/* Voyager/Cassini-style deep-space probe */}
      <SpaceProbe
        probeRef={probeRef}
        glowTex={textures.glow}
        plumeRef={plumeRef}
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

  // Pause rendering when section scrolls off screen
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

  // Ensure cursor is restored on unmount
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
          camera={{ position: [1.7, 1, 11.4], fov: 40, near: 0.1, far: 120 }}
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
