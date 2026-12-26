import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import * as THREE from 'three';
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

const targetColorScratch = new THREE.Color('#7dd3d8');

interface NebulaPlaneProps {
  reducedMotion: boolean;
  focusUvRef: React.MutableRefObject<{ x: number; y: number }>;
  focusStrengthRef: React.MutableRefObject<number>;
  focusHexRef: React.MutableRefObject<string>;
  focusVersion: number;
  pointerTargetRef: React.MutableRefObject<{ x: number; y: number }>;
}

function NebulaPlane({
  reducedMotion,
  focusUvRef,
  focusStrengthRef,
  focusHexRef,
  focusVersion,
  pointerTargetRef,
}: NebulaPlaneProps) {
  const { size, gl, invalidate } = useThree();
  const pointerCurrentRef = useRef({ x: 0, y: 0 });
  const focusUvCurrentRef = useRef({ x: 0.5, y: 0.5 });
  const focusStrengthCurrentRef = useRef(0);
  const lastHexRef = useRef('#7dd3d8');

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
          uFocusUv: { value: new THREE.Vector2(0.5, 0.5) },
          uFocusStrength: { value: 0 },
          uFocusColor: { value: new THREE.Color('#7dd3d8') },
          uReducedMotion: { value: 0 },
        },
      }),
    [],
  );

  useEffect(() => {
    material.uniforms.uReducedMotion.value = reducedMotion ? 1 : 0;
    invalidate();
  }, [focusVersion, invalidate, material, reducedMotion]);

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

    if (focusHexRef.current !== lastHexRef.current) {
      lastHexRef.current = focusHexRef.current;
      targetColorScratch.set(lastHexRef.current);
    }

    pointerCurrentRef.current.x +=
      (pointerTargetRef.current.x - pointerCurrentRef.current.x) * lerp;
    pointerCurrentRef.current.y +=
      (pointerTargetRef.current.y - pointerCurrentRef.current.y) * lerp;

    focusUvCurrentRef.current.x +=
      (focusUvRef.current.x - focusUvCurrentRef.current.x) * lerp;
    focusUvCurrentRef.current.y +=
      (focusUvRef.current.y - focusUvCurrentRef.current.y) * lerp;

    focusStrengthCurrentRef.current +=
      (focusStrengthRef.current - focusStrengthCurrentRef.current) * lerp;

    material.uniforms.uMouse.value.set(
      pointerCurrentRef.current.x,
      pointerCurrentRef.current.y,
    );
    material.uniforms.uFocusUv.value.set(
      focusUvCurrentRef.current.x,
      focusUvCurrentRef.current.y,
    );
    material.uniforms.uFocusStrength.value = focusStrengthCurrentRef.current;
    material.uniforms.uFocusColor.value.lerp(targetColorScratch, lerp);

    if (!reducedMotion) {
      material.uniforms.uTime.value = state.clock.elapsedTime;
    }
  });

  return <mesh geometry={geometry} material={material} frustumCulled={false} />;
}

/** Crisp zero-GPU CSS nebula fallback for software-GL / non-WebGL browsers */
function NebulaFallback() {
  return (
    <div
      aria-hidden="true"
      className="pointer-events-none absolute inset-0 bg-black"
      style={{
        background:
          'radial-gradient(ellipse 46% 38% at 32% 46%, rgba(125,211,216,0.16) 0%, transparent 72%), radial-gradient(ellipse 42% 36% at 64% 58%, rgba(212,165,116,0.13) 0%, transparent 74%), radial-gradient(ellipse 36% 32% at 50% 42%, rgba(158,142,201,0.10) 0%, transparent 70%), #000000',
      }}
    />
  );
}

export interface NebulaSceneProps {
  /** Normalized viewport coords (0..1, origin bottom-left) for active/hovered star */
  focusUv: { x: number; y: number } | null;
  focusHex: string;
}

export default function NebulaScene({ focusUv, focusHex }: NebulaSceneProps) {
  const [reducedMotion, setReducedMotion] = useState(getInitialReducedMotion);
  const [inView, setInView] = useState(false);
  const [contextLost, setContextLost] = useState(false);
  const [failed, setFailed] = useState(webglUnavailableCached);
  const [focusVersion, setFocusVersion] = useState(0);

  const containerRef = useRef<HTMLDivElement | null>(null);
  const pointerTargetRef = useRef({ x: 0, y: 0 });
  const focusUvRef = useRef({ x: 0.5, y: 0.5 });
  const focusStrengthRef = useRef(0);
  const focusHexRef = useRef(focusHex);
  const cleanupListenersRef = useRef<(() => void) | null>(null);

  useEffect(() => {
    focusHexRef.current = focusHex;
    if (focusUv) {
      focusUvRef.current.x = focusUv.x;
      focusUvRef.current.y = focusUv.y;
      focusStrengthRef.current = 1;
    } else {
      focusStrengthRef.current = 0;
    }
    setFocusVersion((v) => v + 1);
  }, [focusHex, focusUv]);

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
              reducedMotion={reducedMotion}
              focusUvRef={focusUvRef}
              focusStrengthRef={focusStrengthRef}
              focusHexRef={focusHexRef}
              focusVersion={focusVersion}
              pointerTargetRef={pointerTargetRef}
            />
          </Canvas>
        </div>

        {contextLost && <NebulaFallback />}
      </div>
    </SceneErrorBoundary>
  );
}
