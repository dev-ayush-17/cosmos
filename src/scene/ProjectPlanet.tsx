import { useEffect, useMemo, useRef, useState } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import type { PlanetVariant, Project } from '../data/portfolio';
import {
  ATMOSPHERE_FRAGMENT_SHADER,
  ATMOSPHERE_VERTEX_SHADER,
  PLANET_FRAGMENT_SHADER,
  PLANET_VERTEX_SHADER,
  RING_FRAGMENT_SHADER,
  RING_VERTEX_SHADER,
  WAVE_RING_FRAGMENT_SHADER,
} from './shaders/planet';

const VARIANT_ID: Record<PlanetVariant, number> = {
  agentdesk: 0,
  chainsight: 1,
  talentmatch: 2,
  sonoscribe: 3,
  mechupp: 4,
};

// Module-level hover counter prevents cursor flicker when moving directly between planets
let activePlanetHoverCount = 0;
// Scratch objects reused across all planets (zero GC allocations inside useFrame)
const dummy = new THREE.Object3D();
const lightVec = new THREE.Vector3();
const coreDirVec = new THREE.Vector3();
const upAxis = new THREE.Vector3(0, 1, 0);
const radAxis = new THREE.Vector3();
const sideAxis = new THREE.Vector3();

function seeded(index: number, salt: number): number {
  const x = Math.sin(index * 127.1 + salt * 311.7) * 43758.5453;
  return x - Math.floor(x);
}

interface AgentDeskMoonsProps {
  radius: number;
  accentHex: string;
  rimHex: string;
  reducedMotion: boolean;
  dimRef: React.MutableRefObject<number>;
}

const MOON_ORBITS = [
  { orbitR: 1.44, moonR: 0.068, speed: 0.56, tiltX: 0.26, tiltZ: 0.14, phase: 0.3 },
  { orbitR: 1.70, moonR: 0.056, speed: 0.42, tiltX: -0.34, tiltZ: 0.28, phase: 1.9 },
  { orbitR: 1.96, moonR: 0.052, speed: 0.31, tiltX: 0.18, tiltZ: -0.36, phase: 3.4 },
  { orbitR: 2.20, moonR: 0.048, speed: 0.24, tiltX: -0.22, tiltZ: -0.18, phase: 5.0 },
];

function AgentDeskMoons({
  radius,
  accentHex,
  rimHex,
  reducedMotion,
  dimRef,
}: AgentDeskMoonsProps) {
  const moonRefs = useRef<Array<THREE.Mesh | null>>([]);
  const moonGeo = useMemo(() => new THREE.SphereGeometry(1, 16, 16), []);
  const moonMat = useMemo(
    () =>
      new THREE.MeshStandardMaterial({
        color: new THREE.Color(rimHex),
        emissive: new THREE.Color(accentHex),
        emissiveIntensity: 0.08,
        roughness: 0.72,
        metalness: 0.08,
        transparent: true,
        opacity: 1,
      }),
    [accentHex, rimHex],
  );
  const ringGeos = useMemo(
    () =>
      MOON_ORBITS.map(
        (m) => new THREE.RingGeometry(radius * m.orbitR - 0.008, radius * m.orbitR + 0.008, 72),
      ),
    [radius],
  );
  const ringMat = useMemo(
    () =>
      new THREE.MeshBasicMaterial({
        color: new THREE.Color(accentHex),
        transparent: true,
        opacity: 0.24,
        side: THREE.DoubleSide,
        depthWrite: false,
      }),
    [accentHex],
  );

  useEffect(() => {
    return () => {
      moonGeo.dispose();
      moonMat.dispose();
      ringMat.dispose();
      for (const g of ringGeos) g.dispose();
    };
  }, [moonGeo, moonMat, ringGeos, ringMat]);

  useFrame((state) => {
    const t = reducedMotion ? 0 : state.clock.elapsedTime;
    const dim = dimRef.current;
    moonMat.opacity = 1.0 - dim * 0.72;
    ringMat.opacity = 0.24 * (1.0 - dim * 0.75);

    for (let i = 0; i < MOON_ORBITS.length; i++) {
      const m = MOON_ORBITS[i];
      const mesh = moonRefs.current[i];
      if (!mesh) continue;
      const a = m.phase + t * m.speed;
      const r = radius * m.orbitR;
      mesh.position.set(Math.cos(a) * r, Math.sin(a) * r, 0);
      mesh.scale.setScalar(radius * m.moonR);
    }
  });

  return (
    <group>
      {MOON_ORBITS.map((m, i) => (
        <group key={m.orbitR} rotation={[Math.PI / 2 + m.tiltX, 0, m.tiltZ]}>
          <mesh geometry={ringGeos[i]} material={ringMat} />
          <mesh
            ref={(el) => {
              moonRefs.current[i] = el;
            }}
            geometry={moonGeo}
            material={moonMat}
          />
        </group>
      ))}
    </group>
  );
}

interface ChainSightGraphProps {
  radius: number;
  accentHex: string;
  rimHex: string;
  reducedMotion: boolean;
  dimRef: React.MutableRefObject<number>;
}

function ChainSightGraph({
  radius,
  accentHex,
  rimHex,
  reducedMotion,
  dimRef,
}: ChainSightGraphProps) {
  const groupRef = useRef<THREE.Group>(null);
  const instancedRef = useRef<THREE.InstancedMesh>(null);
  const nodeCount = 26;

  const { nodePositions, lineGeo, nodeGeo } = useMemo(() => {
    const pts: THREE.Vector3[] = [];
    const golden = Math.PI * (3 - Math.sqrt(5));
    for (let i = 0; i < nodeCount; i++) {
      const y = 1 - (i / (nodeCount - 1)) * 2;
      const ringR = Math.sqrt(Math.max(1 - y * y, 0));
      const theta = golden * i;
      const shellR = radius * (1.28 + seeded(i, 4.1) * 0.16);
      pts.push(
        new THREE.Vector3(Math.cos(theta) * ringR * shellR, y * shellR, Math.sin(theta) * ringR * shellR),
      );
    }

    const edgeVerts: number[] = [];
    for (let i = 0; i < nodeCount; i++) {
      for (let j = i + 1; j < nodeCount; j++) {
        if (pts[i].distanceTo(pts[j]) < radius * 1.18) {
          edgeVerts.push(pts[i].x, pts[i].y, pts[i].z, pts[j].x, pts[j].y, pts[j].z);
        }
      }
    }

    const lGeo = new THREE.BufferGeometry();
    lGeo.setAttribute('position', new THREE.Float32BufferAttribute(edgeVerts, 3));
    const nGeo = new THREE.SphereGeometry(radius * 0.028, 12, 12);
    return { nodePositions: pts, lineGeo: lGeo, nodeGeo: nGeo };
  }, [radius]);

  const lineMat = useMemo(
    () =>
      new THREE.LineBasicMaterial({
        color: new THREE.Color(accentHex),
        transparent: true,
        opacity: 0.44,
        depthWrite: false,
      }),
    [accentHex],
  );

  const nodeMat = useMemo(
    () =>
      new THREE.MeshBasicMaterial({
        color: new THREE.Color(rimHex),
        transparent: true,
        opacity: 0.92,
      }),
    [rimHex],
  );

  useEffect(() => {
    const inst = instancedRef.current;
    if (inst) {
      for (let i = 0; i < nodePositions.length; i++) {
        dummy.position.copy(nodePositions[i]);
        dummy.scale.setScalar(0.85 + seeded(i, 8.3) * 0.6);
        dummy.rotation.set(0, 0, 0);
        dummy.updateMatrix();
        inst.setMatrixAt(i, dummy.matrix);
      }
      inst.instanceMatrix.needsUpdate = true;
    }
    return () => {
      lineGeo.dispose();
      nodeGeo.dispose();
      lineMat.dispose();
      nodeMat.dispose();
      inst?.dispose();
    };
  }, [lineGeo, lineMat, nodeGeo, nodeMat, nodePositions]);

  useFrame((_, delta) => {
    const dt = Math.min(delta, 0.05);
    const dim = dimRef.current;
    lineMat.opacity = 0.44 * (1.0 - dim * 0.78);
    nodeMat.opacity = 0.92 * (1.0 - dim * 0.76);
    if (!reducedMotion && groupRef.current) {
      groupRef.current.rotation.y -= dt * 0.14;
      groupRef.current.rotation.x += dt * 0.03;
    }
  });

  return (
    <group ref={groupRef}>
      <lineSegments geometry={lineGeo} material={lineMat} />
      <instancedMesh ref={instancedRef} args={[nodeGeo, nodeMat, nodeCount]} />
    </group>
  );
}

interface TwinRingsProps {
  radius: number;
  accentHex: string;
  rimHex: string;
  reducedMotion: boolean;
  dimRef: React.MutableRefObject<number>;
}

function TwinRings({ radius, accentHex, rimHex, reducedMotion, dimRef }: TwinRingsProps) {
  const ring1Ref = useRef<THREE.Mesh>(null);
  const ring2Ref = useRef<THREE.Mesh>(null);
  const planeGeo = useMemo(() => new THREE.PlaneGeometry(radius * 4.4, radius * 4.4), [radius]);

  const mat1 = useMemo(
    () =>
      new THREE.ShaderMaterial({
        vertexShader: RING_VERTEX_SHADER,
        fragmentShader: RING_FRAGMENT_SHADER,
        transparent: true,
        depthWrite: false,
        side: THREE.DoubleSide,
        blending: THREE.AdditiveBlending,
        uniforms: {
          uColor: { value: new THREE.Color(accentHex) },
          uInner: { value: 0.60 },
          uOuter: { value: 0.80 },
          uOpacity: { value: 0.56 },
          uDim: { value: 0 },
          uSeed: { value: 0.25 },
        },
      }),
    [accentHex],
  );

  const mat2 = useMemo(
    () =>
      new THREE.ShaderMaterial({
        vertexShader: RING_VERTEX_SHADER,
        fragmentShader: RING_FRAGMENT_SHADER,
        transparent: true,
        depthWrite: false,
        side: THREE.DoubleSide,
        blending: THREE.AdditiveBlending,
        uniforms: {
          uColor: { value: new THREE.Color(rimHex) },
          uInner: { value: 0.82 },
          uOuter: { value: 0.98 },
          uOpacity: { value: 0.42 },
          uDim: { value: 0 },
          uSeed: { value: 0.72 },
        },
      }),
    [rimHex],
  );

  useEffect(() => {
    return () => {
      planeGeo.dispose();
      mat1.dispose();
      mat2.dispose();
    };
  }, [mat1, mat2, planeGeo]);

  useFrame((_, delta) => {
    const dt = Math.min(delta, 0.05);
    mat1.uniforms.uDim.value = dimRef.current;
    mat2.uniforms.uDim.value = dimRef.current;
    if (!reducedMotion) {
      if (ring1Ref.current) ring1Ref.current.rotation.z += dt * 0.06;
      if (ring2Ref.current) ring2Ref.current.rotation.z -= dt * 0.04;
    }
  });

  return (
    <group>
      <mesh ref={ring1Ref} geometry={planeGeo} material={mat1} rotation={[Math.PI * 0.44, 0.28, 0]} />
      <mesh ref={ring2Ref} geometry={planeGeo} material={mat2} rotation={[Math.PI * 0.56, -0.34, 0]} />
    </group>
  );
}

interface AcousticWavesProps {
  radius: number;
  accentHex: string;
  reducedMotion: boolean;
  dimRef: React.MutableRefObject<number>;
}

function AcousticWaves({ radius, accentHex, reducedMotion, dimRef }: AcousticWavesProps) {
  const planeGeo = useMemo(() => new THREE.PlaneGeometry(radius * 4.8, radius * 4.8), [radius]);

  const mats = useMemo(
    () =>
      [0, 1, 2].map(
        () =>
          new THREE.ShaderMaterial({
            vertexShader: RING_VERTEX_SHADER,
            fragmentShader: WAVE_RING_FRAGMENT_SHADER,
            transparent: true,
            depthWrite: false,
            side: THREE.DoubleSide,
            blending: THREE.AdditiveBlending,
            uniforms: {
              uColor: { value: new THREE.Color(accentHex) },
              uRadius: { value: 0.55 },
              uThickness: { value: 0.032 },
              uOpacity: { value: 0.4 },
              uDim: { value: 0 },
            },
          }),
      ),
    [accentHex],
  );

  useEffect(() => {
    return () => {
      planeGeo.dispose();
      for (const m of mats) m.dispose();
    };
  }, [mats, planeGeo]);

  useFrame((state) => {
    const dim = dimRef.current;
    const t = reducedMotion ? 0 : state.clock.elapsedTime * 0.28;
    for (let i = 0; i < mats.length; i++) {
      const cycle = reducedMotion ? 0.2 + i * 0.26 : (t + i / mats.length) % 1.0;
      mats[i].uniforms.uRadius.value = 0.46 + cycle * 0.50;
      mats[i].uniforms.uOpacity.value = Math.sin(cycle * Math.PI) * 0.56;
      mats[i].uniforms.uDim.value = dim;
    }
  });

  return (
    <group rotation={[Math.PI * 0.46, 0.14, 0]}>
      {mats.map((m, i) => (
        <mesh key={i} geometry={planeGeo} material={m} />
      ))}
    </group>
  );
}

interface SatelliteClusterProps {
  radius: number;
  accentHex: string;
  rimHex: string;
  reducedMotion: boolean;
  dimRef: React.MutableRefObject<number>;
}

const SAT_COUNT = 6;

function SatelliteCluster({
  radius,
  accentHex,
  rimHex,
  reducedMotion,
  dimRef,
}: SatelliteClusterProps) {
  const instRef = useRef<THREE.InstancedMesh>(null);
  const satGeo = useMemo(() => new THREE.OctahedronGeometry(radius * 0.068, 0), [radius]);
  const satMat = useMemo(
    () =>
      new THREE.MeshStandardMaterial({
        color: new THREE.Color(rimHex),
        emissive: new THREE.Color(accentHex),
        emissiveIntensity: 0.22,
        roughness: 0.36,
        metalness: 0.58,
        transparent: true,
        opacity: 0.96,
      }),
    [accentHex, rimHex],
  );

  const orbits = useMemo(
    () =>
      Array.from({ length: SAT_COUNT }, (_, i) => ({
        r: radius * (1.38 + (i % 3) * 0.22),
        speed: 0.36 + seeded(i, 5.2) * 0.34,
        phase: (i / SAT_COUNT) * Math.PI * 2,
        tilt: (seeded(i, 7.8) - 0.5) * 1.15,
      })),
    [radius],
  );

  useEffect(() => {
    const inst = instRef.current;
    return () => {
      satGeo.dispose();
      satMat.dispose();
      inst?.dispose();
    };
  }, [satGeo, satMat]);

  useFrame((state) => {
    const inst = instRef.current;
    if (!inst) return;
    const t = reducedMotion ? 0 : state.clock.elapsedTime;
    satMat.opacity = 0.96 * (1.0 - dimRef.current * 0.74);

    for (let i = 0; i < SAT_COUNT; i++) {
      const o = orbits[i];
      const a = o.phase + t * o.speed;
      const x = Math.cos(a) * o.r;
      const z = Math.sin(a) * o.r;
      const y = Math.sin(a * 1.2 + o.tilt) * o.r * Math.sin(o.tilt) * 0.58;
      dummy.position.set(x, y, z);
      dummy.rotation.set(t * 0.4 + i, t * 0.6, 0);
      dummy.scale.set(1.25, 0.72, 0.92);
      dummy.updateMatrix();
      inst.setMatrixAt(i, dummy.matrix);
    }
    inst.instanceMatrix.needsUpdate = true;
  });

  return <instancedMesh ref={instRef} args={[satGeo, satMat, SAT_COUNT]} />;
}

export interface ProjectPlanetProps {
  project: Project;
  position: THREE.Vector3;
  radius: number;
  isSelected: boolean;
  hasSelection: boolean;
  reducedMotion: boolean;
  focusDimRef: React.MutableRefObject<number>;
  onSelect: (project: Project) => void;
}

export function ProjectPlanet({
  project,
  position,
  radius,
  isSelected,
  hasSelection,
  reducedMotion,
  focusDimRef,
  onSelect,
}: ProjectPlanetProps) {
  const sphereRef = useRef<THREE.Mesh>(null);
  const [hovered, setHovered] = useState(false);
  const hoverValueRef = useRef(0);
  const localDimRef = useRef(0);

  const sphereGeo = useMemo(() => new THREE.SphereGeometry(radius, 48, 48), [radius]);
  const atmoGeo = useMemo(() => new THREE.SphereGeometry(radius * 1.18, 40, 40), [radius]);
  const hitGeo = useMemo(() => new THREE.SphereGeometry(radius * 1.72, 16, 16), [radius]);

  const planetMat = useMemo(
    () =>
      new THREE.ShaderMaterial({
        vertexShader: PLANET_VERTEX_SHADER,
        fragmentShader: PLANET_FRAGMENT_SHADER,
        uniforms: {
          uCoreColor: { value: new THREE.Color(project.coreHex) },
          uAccentColor: { value: new THREE.Color(project.accentHex) },
          uRimColor: { value: new THREE.Color(project.rimHex) },
          uLightDir: { value: new THREE.Vector3(0.6, 0.4, 0.6).normalize() },
          uCoreDir: { value: new THREE.Vector3(0, 0, -1) },
          uTime: { value: 0 },
          uVariant: { value: VARIANT_ID[project.variant] },
          uHover: { value: 0 },
          uDim: { value: 0 },
        },
      }),
    [project.accentHex, project.coreHex, project.rimHex, project.variant],
  );

  const atmoMat = useMemo(
    () =>
      new THREE.ShaderMaterial({
        vertexShader: ATMOSPHERE_VERTEX_SHADER,
        fragmentShader: ATMOSPHERE_FRAGMENT_SHADER,
        transparent: true,
        depthWrite: false,
        side: THREE.BackSide,
        blending: THREE.AdditiveBlending,
        uniforms: {
          uRimColor: { value: new THREE.Color(project.rimHex) },
          uHover: { value: 0 },
          uDim: { value: 0 },
        },
      }),
    [project.rimHex],
  );

  const hitMat = useMemo(
    () =>
      new THREE.MeshBasicMaterial({
        transparent: true,
        opacity: 0,
        depthWrite: false,
      }),
    [],
  );

  useEffect(() => {
    if (!hovered) return;
    activePlanetHoverCount += 1;
    document.body.style.cursor = 'pointer';
    return () => {
      activePlanetHoverCount = Math.max(0, activePlanetHoverCount - 1);
      if (activePlanetHoverCount === 0) {
        document.body.style.cursor = '';
      }
    };
  }, [hovered]);

  useEffect(() => {
    return () => {
      sphereGeo.dispose();
      atmoGeo.dispose();
      hitGeo.dispose();
      planetMat.dispose();
      atmoMat.dispose();
      hitMat.dispose();
    };
  }, [atmoGeo, atmoMat, hitGeo, hitMat, planetMat, sphereGeo]);

  useFrame((state, delta) => {
    const dt = Math.min(delta, 0.05);
    const lerp = 1 - Math.exp(-dt * 8);

    const targetHover = hovered ? 1 : 0;
    hoverValueRef.current += (targetHover - hoverValueRef.current) * lerp;

    const targetDim = hasSelection && !isSelected ? focusDimRef.current : 0;
    localDimRef.current = targetDim;

    // Three-quarter cinematic key lighting anchored relative to galactic outward axis
    radAxis.set(position.x, 0, position.z).normalize();
    sideAxis.crossVectors(radAxis, upAxis).normalize();
    lightVec
      .copy(sideAxis)
      .multiplyScalar(0.74)
      .addScaledVector(radAxis, 0.48)
      .addScaledVector(upAxis, 0.44)
      .normalize();
    coreDirVec.copy(radAxis).negate();

    planetMat.uniforms.uLightDir.value.copy(lightVec);
    planetMat.uniforms.uCoreDir.value.copy(coreDirVec);
    planetMat.uniforms.uHover.value = hoverValueRef.current;
    planetMat.uniforms.uDim.value = targetDim;

    atmoMat.uniforms.uHover.value = hoverValueRef.current;
    atmoMat.uniforms.uDim.value = targetDim;

    if (!reducedMotion) {
      planetMat.uniforms.uTime.value = state.clock.elapsedTime;
      if (sphereRef.current) {
        sphereRef.current.rotation.y += dt * 0.085;
      }
    }
  });

  return (
    <group position={position}>
      <mesh ref={sphereRef} geometry={sphereGeo} material={planetMat} />
      <mesh geometry={atmoGeo} material={atmoMat} />

      {project.variant === 'agentdesk' && (
        <AgentDeskMoons
          radius={radius}
          accentHex={project.accentHex}
          rimHex={project.rimHex}
          reducedMotion={reducedMotion}
          dimRef={localDimRef}
        />
      )}
      {project.variant === 'chainsight' && (
        <ChainSightGraph
          radius={radius}
          accentHex={project.accentHex}
          rimHex={project.rimHex}
          reducedMotion={reducedMotion}
          dimRef={localDimRef}
        />
      )}
      {project.variant === 'talentmatch' && (
        <TwinRings
          radius={radius}
          accentHex={project.accentHex}
          rimHex={project.rimHex}
          reducedMotion={reducedMotion}
          dimRef={localDimRef}
        />
      )}
      {project.variant === 'sonoscribe' && (
        <AcousticWaves
          radius={radius}
          accentHex={project.accentHex}
          reducedMotion={reducedMotion}
          dimRef={localDimRef}
        />
      )}
      {project.variant === 'mechupp' && (
        <SatelliteCluster
          radius={radius}
          accentHex={project.accentHex}
          rimHex={project.rimHex}
          reducedMotion={reducedMotion}
          dimRef={localDimRef}
        />
      )}

      {/* Generous invisible hit sphere for effortless pointer & touch picking */}
      <mesh
        geometry={hitGeo}
        material={hitMat}
        onPointerOver={(event) => {
          event.stopPropagation();
          setHovered(true);
        }}
        onPointerOut={() => setHovered(false)}
        onClick={(event) => {
          event.stopPropagation();
          onSelect(project);
        }}
      />
    </group>
  );
}
