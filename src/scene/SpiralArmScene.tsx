import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import * as THREE from 'three';
import type { Project } from '../data/portfolio';
import { buildSpiralStations, GalaxyBackdrop, type PlanetStation } from './GalaxyBackdrop';
import { ProjectPlanet } from './ProjectPlanet';
import { SceneErrorBoundary } from './SceneErrorBoundary';

function getInitialReducedMotion(): boolean {
  if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') {
    return false;
  }
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

// Persist WebGL unavailability across Quick view toggles to avoid repeated errors
let webglUnavailableCached = false;

// Scratch vectors for camera choreography (zero allocations inside useFrame)
const targetCamPos = new THREE.Vector3();
const targetLookAt = new THREE.Vector3();
const currentLookAt = new THREE.Vector3();
const radDir = new THREE.Vector3();
const tanDir = new THREE.Vector3();
const camRight = new THREE.Vector3();
const camUp = new THREE.Vector3();
const camFwd = new THREE.Vector3();
const worldUp = new THREE.Vector3(0, 1, 0);

function computeCameraPose(
  station: PlanetStation,
  aspect: number,
  isDive: boolean,
  pointerX: number,
  pointerY: number,
  outPos: THREE.Vector3,
  outLook: THREE.Vector3,
) {
  const isDesktop = aspect >= 0.9;
  const p = station.position;
  radDir.set(p.x, 0, p.z).normalize();
  tanDir.set(-radDir.z, 0, radDir.x);

  // Camera sits outward & slightly ahead along the arm looking gracefully back toward the core
  const distBase = isDive
    ? isDesktop
      ? 3.75
      : 5.5
    : isDesktop
      ? 5.6
      : 7.4;
  const portraitScale = isDesktop ? 1.0 : Math.min(Math.max(0.68 / Math.max(aspect, 0.42), 1.0), 1.48);
  const dist = distBase * portraitScale;

  outPos
    .copy(p)
    .addScaledVector(radDir, dist * 0.72)
    .addScaledVector(tanDir, dist * 0.46)
    .addScaledVector(worldUp, dist * (isDive ? 0.30 : 0.48));

  // Derive camera right/up basis for clean asymmetric screen-space framing
  camFwd.copy(p).sub(outPos).normalize();
  camRight.crossVectors(camFwd, worldUp).normalize();
  camUp.crossVectors(camRight, camFwd);

  if (!isDive) {
    outPos.addScaledVector(camRight, pointerX * 0.42);
    outPos.addScaledVector(camUp, pointerY * 0.24);
  }

  outLook.copy(p);
  if (isDesktop) {
    // Roaming: shift lookAt left -> planet sits right of center (clear of left rail)
    // Dive: shift lookAt right -> planet sits left of center (clear of right ScanReport)
    const offset = isDive ? 0.86 : -0.96;
    outLook.addScaledVector(camRight, offset);
    outLook.addScaledVector(camUp, isDive ? 0.04 : 0.06);
  } else {
    // Mobile portrait: shift lookAt down slightly -> planet centered cleanly between header & bottom bar
    const downOffset = isDive ? -0.45 : -0.48;
    outLook.addScaledVector(camUp, downOffset);
  }
}

interface SpiralRigProps {
  projects: Project[];
  stations: PlanetStation[];
  activeIndex: number;
  selectedProjectId: string | null;
  reducedMotion: boolean;
  pointerTargetRef: React.MutableRefObject<{ x: number; y: number }>;
  onSelectProject: (project: Project) => void;
}

function SpiralRig({
  projects,
  stations,
  activeIndex,
  selectedProjectId,
  reducedMotion,
  pointerTargetRef,
  onSelectProject,
}: SpiralRigProps) {
  const { camera, size, invalidate } = useThree();
  const initializedRef = useRef(false);
  const pointerCurrentRef = useRef({ x: 0, y: 0 });
  const focusDimRef = useRef(0);
  const activeProgressRef = useRef(0);

  const focusedIndex = useMemo(() => {
    if (selectedProjectId) {
      const idx = projects.findIndex((p) => p.id === selectedProjectId);
      if (idx >= 0) return idx;
    }
    return Math.min(Math.max(activeIndex, 0), Math.max(projects.length - 1, 0));
  }, [activeIndex, projects, selectedProjectId]);

  // Snap camera immediately on first mount or when reduced motion is active
  useEffect(() => {
    const station = stations[focusedIndex];
    if (!station) return;
    const aspect = size.width / Math.max(size.height, 1);

    if (!initializedRef.current || reducedMotion) {
      computeCameraPose(
        station,
        aspect,
        selectedProjectId !== null,
        0,
        0,
        targetCamPos,
        targetLookAt,
      );
      camera.position.copy(targetCamPos);
      currentLookAt.copy(targetLookAt);
      camera.lookAt(currentLookAt);
      focusDimRef.current = selectedProjectId !== null ? 1 : 0;
      activeProgressRef.current = station.progress;
      initializedRef.current = true;
      invalidate();
    }
  }, [camera, focusedIndex, invalidate, reducedMotion, selectedProjectId, size.height, size.width, stations]);

  useFrame((_, delta) => {
    if (reducedMotion) return;
    const station = stations[focusedIndex];
    if (!station) return;

    const dt = Math.min(delta, 0.1);
    const camLerp = 1 - Math.exp(-dt * 4.6);
    const dimLerp = 1 - Math.exp(-dt * 5.2);
    const pointerLerp = 1 - Math.exp(-dt * 3.0);

    pointerCurrentRef.current.x +=
      (pointerTargetRef.current.x - pointerCurrentRef.current.x) * pointerLerp;
    pointerCurrentRef.current.y +=
      (pointerTargetRef.current.y - pointerCurrentRef.current.y) * pointerLerp;

    const aspect = size.width / Math.max(size.height, 1);
    computeCameraPose(
      station,
      aspect,
      selectedProjectId !== null,
      pointerCurrentRef.current.x,
      pointerCurrentRef.current.y,
      targetCamPos,
      targetLookAt,
    );

    camera.position.lerp(targetCamPos, camLerp);
    currentLookAt.lerp(targetLookAt, camLerp);
    camera.lookAt(currentLookAt);

    const targetDim = selectedProjectId !== null ? 1 : 0;
    focusDimRef.current += (targetDim - focusDimRef.current) * dimLerp;
    activeProgressRef.current +=
      (station.progress - activeProgressRef.current) * camLerp;
  });

  return (
    <>
      <ambientLight intensity={0.42} color="#dce8f2" />
      <directionalLight position={[12, 10, 14]} intensity={1.35} color="#f5ebd9" />
      <directionalLight position={[-12, -4, -10]} intensity={0.45} color="#7dd3d8" />

      <GalaxyBackdrop
        stations={stations}
        focusDimRef={focusDimRef}
        activeProgressRef={activeProgressRef}
        reducedMotion={reducedMotion}
      />

      {projects.map((project, i) => (
        <ProjectPlanet
          key={project.id}
          project={project}
          position={stations[i].position}
          radius={stations[i].radius}
          isSelected={selectedProjectId === project.id}
          hasSelection={selectedProjectId !== null}
          reducedMotion={reducedMotion}
          focusDimRef={focusDimRef}
          onSelect={onSelectProject}
        />
      ))}
    </>
  );
}

/** Subtle pure-black spiral SVG shown briefly during WebGL context loss */
function SpiralFallbackSvg() {
  return (
    <div
      aria-hidden="true"
      className="pointer-events-none absolute inset-0 overflow-hidden bg-black"
    >
      <svg
        viewBox="0 0 1200 760"
        preserveAspectRatio="xMidYMid slice"
        className="h-full w-full opacity-55"
      >
        <defs>
          <radialGradient id="sg-core" cx="50%" cy="50%" r="50%">
            <stop offset="0%" stopColor="#f5e9d5" stopOpacity="0.45" />
            <stop offset="35%" stopColor="#d4a574" stopOpacity="0.16" />
            <stop offset="70%" stopColor="#7dd3d8" stopOpacity="0.06" />
            <stop offset="100%" stopColor="#000000" stopOpacity="0" />
          </radialGradient>
        </defs>
        <circle cx="760" cy="380" r="290" fill="url(#sg-core)" />
        <path
          d="M 760 380 C 810 330, 890 365, 860 440 C 820 535, 675 520, 635 425 C 585 305, 725 215, 860 250 C 1020 295, 1055 470, 960 585"
          fill="none"
          stroke="#7dd3d8"
          strokeOpacity="0.24"
          strokeWidth="1"
        />
      </svg>
    </div>
  );
}

export interface SpiralArmSceneProps {
  projects: Project[];
  activeIndex: number;
  selectedProjectId: string | null;
  onSelectProject: (project: Project) => void;
  onUnavailable?: (unavailable: boolean) => void;
}

export default function SpiralArmScene({
  projects,
  activeIndex,
  selectedProjectId,
  onSelectProject,
  onUnavailable,
}: SpiralArmSceneProps) {
  const [reducedMotion, setReducedMotion] = useState(getInitialReducedMotion);
  const [inView, setInView] = useState(true);
  const [contextLost, setContextLost] = useState(false);
  const [failed, setFailed] = useState(webglUnavailableCached);
  const containerRef = useRef<HTMLDivElement | null>(null);
  const pointerTargetRef = useRef({ x: 0, y: 0 });
  const cleanupContextListenersRef = useRef<(() => void) | null>(null);

  useEffect(() => {
    const el = containerRef.current;
    if (!el || typeof IntersectionObserver === 'undefined') return;
    const observer = new IntersectionObserver(
      (entries) => {
        const visible = entries.some((e) => e.isIntersecting);
        setInView(visible);
      },
      { rootMargin: '120px 0px' },
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  const stations = useMemo(
    () => buildSpiralStations(projects.length),
    [projects.length],
  );

  useEffect(() => {
    if (failed) {
      onUnavailable?.(true);
    }
  }, [failed, onUnavailable]);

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
    const onPointerMove = (event: PointerEvent) => {
      const nx = (event.clientX / Math.max(window.innerWidth, 1)) * 2 - 1;
      const ny = (event.clientY / Math.max(window.innerHeight, 1)) * 2 - 1;
      pointerTargetRef.current.x = Math.max(-1, Math.min(1, nx));
      pointerTargetRef.current.y = Math.max(-1, Math.min(1, -ny));
    };
    window.addEventListener('pointermove', onPointerMove, { passive: true });
    return () => {
      window.removeEventListener('pointermove', onPointerMove);
    };
  }, []);

  useEffect(() => {
    return () => {
      cleanupContextListenersRef.current?.();
      cleanupContextListenersRef.current = null;
    };
  }, []);

  const handleCreated = useCallback(
    ({ gl }: { gl: THREE.WebGLRenderer }) => {
      cleanupContextListenersRef.current?.();
      const canvas = gl.domElement;

      const onLost = (event: Event) => {
        event.preventDefault();
        // Keep <Canvas> mounted (hidden via CSS) so webglcontextrestored can fire
        setContextLost(true);
      };
      const onRestored = () => {
        setContextLost(false);
      };

      canvas.addEventListener('webglcontextlost', onLost, false);
      canvas.addEventListener('webglcontextrestored', onRestored, false);
      cleanupContextListenersRef.current = () => {
        canvas.removeEventListener('webglcontextlost', onLost, false);
        canvas.removeEventListener('webglcontextrestored', onRestored, false);
      };
    },
    [onUnavailable],
  );

  const handleError = useCallback(() => {
    webglUnavailableCached = true;
    setFailed(true);
    onUnavailable?.(true);
  }, [onUnavailable]);

  if (failed) {
    return <SpiralFallbackSvg />;
  }

  return (
    <SceneErrorBoundary fallback={<SpiralFallbackSvg />} onError={handleError}>
      <div ref={containerRef} className="relative h-full w-full overflow-hidden bg-black">
        <div className={contextLost ? 'invisible h-full w-full' : 'h-full w-full'}>
          <Canvas
            frameloop={reducedMotion || !inView ? 'demand' : 'always'}
            dpr={[1, 1.5]}
            camera={{ fov: 42, near: 0.2, far: 140, position: [8, 4, 9] }}
            gl={{
              alpha: false,
              antialias: true,
              powerPreference: 'high-performance',
            }}
            onCreated={handleCreated}
          >
            <color attach="background" args={['#000000']} />
            <SpiralRig
              projects={projects}
              stations={stations}
              activeIndex={activeIndex}
              selectedProjectId={selectedProjectId}
              reducedMotion={reducedMotion}
              pointerTargetRef={pointerTargetRef}
              onSelectProject={onSelectProject}
            />
          </Canvas>
        </div>

        {contextLost && <SpiralFallbackSvg />}

        {/* Top & bottom seamless #000000 edge dissolves */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-0 top-0 h-20"
          style={{
            background:
              'linear-gradient(to bottom, #000000 0%, rgba(0,0,0,0.6) 45%, transparent 100%)',
          }}
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-0 bottom-0 h-24"
          style={{
            background:
              'linear-gradient(to top, #000000 0%, rgba(0,0,0,0.68) 45%, transparent 100%)',
          }}
        />
      </div>
    </SceneErrorBoundary>
  );
}
