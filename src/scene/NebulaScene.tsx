import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import * as THREE from 'three';
import type { Project } from '../data/portfolio';
import { DESKTOP_STAR_COORDS } from '../data/nebulaLayout';
import { NEBULA_FRAGMENT_SHADER, NEBULA_VERTEX_SHADER } from './shaders/nebula';
import { SceneErrorBoundary } from './SceneErrorBoundary';

function getInitialReducedMotion(): boolean {
  if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') {
    return false;
  }
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

// Persist WebGL unavailability across Quick view toggles to avoid repeated error logs
let webglUnavailableCached = false;

interface NebulaPlaneProps {
  projects: Project[];
  reducedMotion: boolean;
  focusIndex: number | null;
  pointerTargetRef: React.MutableRefObject<{ x: number; y: number }>;
}

function NebulaPlane({
  projects,
  reducedMotion,
  focusIndex,
  pointerTargetRef,
}: NebulaPlaneProps) {
  const { size, gl, invalidate } = useThree();
  const pointerCurrentRef = useRef({ x: 0, y: 0 });
  const focusStrengthRef = useRef(0);
  const activeFocusIndexRef = useRef(-1);

  const initialStarUvs = useMemo(
    () =>
      DESKTOP_STAR_COORDS.map((c) => new THREE.Vector2(c.x, 1.0 - c.y)),
    [],
  );

  const initialStarColors = useMemo(
    () =>
      Array.from({ length: 5 }, (_, i) => {
        const hex = projects[i]?.accentHex ?? '#7DD3D8';
        return new THREE.Color(hex);
      }),
    [projects],
  );

  const geometry = useMemo(() => new THREE.PlaneGeometry(2, 2), []);
  const material = useMemo(
    () =>
      new THREE.ShaderMaterial({
        vertexShader: NEBULA_VERTEX_SHADER,
        fragmentShader: NEBULA_FRAGMENT_SHADER,
        depthTest: false,
        depthWrite: false,
        uniforms: {
          uTime: { value: 0 },
          uResolution: { value: new THREE.Vector2(1, 1) },
          uMouse: { value: new THREE.Vector2(0, 0) },
          uStarUvs: { value: initialStarUvs },
          uStarColors: { value: initialStarColors },
          uFocusIndex: { value: -1 },
          uFocusStrength: { value: 0 },
          uReducedMotion: { value: 0 },
        },
      }),
    [initialStarColors, initialStarUvs],
  );

  useEffect(() => {
    if (focusIndex !== null && focusIndex >= 0) {
      activeFocusIndexRef.current = focusIndex;
      material.uniforms.uFocusIndex.value = focusIndex;
      if (reducedMotion) {
        focusStrengthRef.current = 1;
        material.uniforms.uFocusStrength.value = 1;
      }
    } else if (reducedMotion) {
      focusStrengthRef.current = 0;
      material.uniforms.uFocusStrength.value = 0;
    }
    invalidate();
  }, [focusIndex, invalidate, material, reducedMotion]);

  useEffect(() => {
    material.uniforms.uReducedMotion.value = reducedMotion ? 1 : 0;
    invalidate();
  }, [invalidate, material, reducedMotion]);

  useEffect(() => {
    const dpr = gl.getPixelRatio();
    material.uniforms.uResolution.value.set(size.width * dpr, size.height * dpr);
    invalidate();
  }, [gl, invalidate, material, size.height, size.width]);

  useEffect(() => {
    return () => {
      geometry.dispose();
      material.dispose();
    };
  }, [geometry, material]);

  useFrame((state, delta) => {
    const dt = Math.min(delta, 0.08);
    const lerp = reducedMotion ? 1 : 1 - Math.exp(-dt * 4.5);

    pointerCurrentRef.current.x +=
      (pointerTargetRef.current.x - pointerCurrentRef.current.x) * lerp;
    pointerCurrentRef.current.y +=
      (pointerTargetRef.current.y - pointerCurrentRef.current.y) * lerp;

    const targetStrength = focusIndex !== null && focusIndex >= 0 ? 1 : 0;
    focusStrengthRef.current +=
      (targetStrength - focusStrengthRef.current) * lerp;

    material.uniforms.uMouse.value.set(
      pointerCurrentRef.current.x,
      pointerCurrentRef.current.y,
    );
    material.uniforms.uFocusStrength.value = focusStrengthRef.current;

    if (!reducedMotion) {
      material.uniforms.uTime.value = state.clock.elapsedTime;
    }
  });

  return <mesh geometry={geometry} material={material} frustumCulled={false} />;
}

/** Crisp zero-GPU CSS fallback evoking the Carina narrowband nebula */
function NebulaFallback() {
  return (
    <div
      aria-hidden="true"
      className="pointer-events-none absolute inset-0 bg-black"
      style={{
        background:
          'radial-gradient(ellipse 46% 36% at 28% 44%, rgba(125,211,216,0.22) 0%, transparent 72%), radial-gradient(ellipse 48% 38% at 52% 68%, rgba(212,165,116,0.20) 0%, transparent 72%), radial-gradient(ellipse 38% 32% at 68% 40%, rgba(158,142,201,0.16) 0%, transparent 70%), radial-gradient(ellipse 40% 34% at 76% 74%, rgba(196,107,72,0.18) 0%, transparent 72%), #000000',
      }}
    />
  );
}

export interface NebulaSceneProps {
  projects: Project[];
  focusIndex: number | null;
}

export default function NebulaScene({ projects, focusIndex }: NebulaSceneProps) {
  const [reducedMotion, setReducedMotion] = useState(getInitialReducedMotion);
  const [inView, setInView] = useState(false);
  const [contextLost, setContextLost] = useState(false);
  const [failed, setFailed] = useState(webglUnavailableCached);

  const containerRef = useRef<HTMLDivElement | null>(null);
  const pointerTargetRef = useRef({ x: 0, y: 0 });
  const cleanupListenersRef = useRef<(() => void) | null>(null);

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
      { rootMargin: '160px 0px' },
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
    const onPointerMove = (event: PointerEvent) => {
      const nx = (event.clientX / Math.max(window.innerWidth, 1)) * 2 - 1;
      const ny = (event.clientY / Math.max(window.innerHeight, 1)) * 2 - 1;
      pointerTargetRef.current.x = Math.max(-1, Math.min(1, nx));
      pointerTargetRef.current.y = Math.max(-1, Math.min(1, -ny));
    };
    window.addEventListener('pointermove', onPointerMove, { passive: true });
    return () => window.removeEventListener('pointermove', onPointerMove);
  }, []);

  useEffect(() => {
    return () => {
      cleanupListenersRef.current?.();
      cleanupListenersRef.current = null;
    };
  }, []);

  const handleCreated = useCallback(({ gl }: { gl: THREE.WebGLRenderer }) => {
    cleanupListenersRef.current?.();
    const canvas = gl.domElement;

    const onLost = (event: Event) => {
      event.preventDefault();
      // Keep <Canvas> mounted so webglcontextrestored can fire
      setContextLost(true);
    };
    const onRestored = () => {
      setContextLost(false);
    };

    canvas.addEventListener('webglcontextlost', onLost, false);
    canvas.addEventListener('webglcontextrestored', onRestored, false);
    cleanupListenersRef.current = () => {
      canvas.removeEventListener('webglcontextlost', onLost, false);
      canvas.removeEventListener('webglcontextrestored', onRestored, false);
    };
  }, []);

  const handleError = useCallback(() => {
    webglUnavailableCached = true;
    setFailed(true);
  }, []);

  if (failed) {
    return <NebulaFallback />;
  }

  return (
    <SceneErrorBoundary fallback={<NebulaFallback />} onError={handleError}>
      <div
        ref={containerRef}
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 h-full w-full overflow-hidden bg-black"
      >
        <div className={contextLost ? 'invisible h-full w-full' : 'h-full w-full'}>
          <Canvas
            frameloop={reducedMotion || !inView ? 'demand' : 'always'}
            dpr={[1, 1.25]}
            camera={{ position: [0, 0, 1], fov: 50 }}
            gl={{
              alpha: false,
              antialias: false,
              powerPreference: 'high-performance',
              stencil: false,
              depth: false,
            }}
            onCreated={handleCreated}
          >
            <color attach="background" args={['#000000']} />
            <NebulaPlane
              projects={projects}
              reducedMotion={reducedMotion}
              focusIndex={focusIndex}
              pointerTargetRef={pointerTargetRef}
            />
          </Canvas>
        </div>

        {contextLost && <NebulaFallback />}
      </div>
    </SceneErrorBoundary>
  );
}
