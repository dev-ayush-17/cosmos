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

let webglUnavailableCached = false;

function NebulaPlane({ reducedMotion }: { reducedMotion: boolean }) {
  const { size, gl, invalidate } = useThree();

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
          uReducedMotion: { value: 0 },
        },
      }),
    [],
  );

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

  useFrame((state) => {
    if (!reducedMotion) {
      material.uniforms.uTime.value = state.clock.elapsedTime;
    }
  });

  return <mesh geometry={geometry} material={material} frustumCulled={false} />;
}

/** Zero-GPU crimson CSS nebula fallback */
function NebulaFallback() {
  return (
    <div
      aria-hidden="true"
      className="pointer-events-none absolute inset-0 bg-black"
      style={{
        background:
          'radial-gradient(ellipse 68% 46% at 50% 52%, rgba(186,32,68,0.36) 0%, rgba(105,18,40,0.22) 48%, transparent 78%), radial-gradient(ellipse 36% 28% at 52% 80%, rgba(44,98,196,0.22) 0%, transparent 72%), #000000',
      }}
    />
  );
}

/**
 * Pure non-interactive background nebula cloud:
 * - No cursor listeners, no hover uniforms, DPR locked to 1 for silky-smooth scrolling.
 * - Automatically pauses via IntersectionObserver when scrolled offscreen.
 */
export default function NebulaScene() {
  const [reducedMotion, setReducedMotion] = useState(getInitialReducedMotion);
  const [inView, setInView] = useState(false);
  const [contextLost, setContextLost] = useState(false);
  const [failed, setFailed] = useState(webglUnavailableCached);

  const containerRef = useRef<HTMLDivElement | null>(null);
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
            dpr={1}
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
            <NebulaPlane reducedMotion={reducedMotion} />
          </Canvas>
        </div>

        {contextLost && <NebulaFallback />}
      </div>
    </SceneErrorBoundary>
  );
}
