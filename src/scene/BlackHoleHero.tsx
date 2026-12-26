import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import * as THREE from 'three';
import {
  BLACK_HOLE_FRAGMENT_SHADER,
  BLACK_HOLE_VERTEX_SHADER,
} from './shaders/blackHole';
import { SceneErrorBoundary } from './SceneErrorBoundary';

function getInitialReducedMotion(): boolean {
  if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') {
    return false;
  }
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

interface BlackHolePlaneProps {
  reducedMotion: boolean;
  pointerTargetRef: React.MutableRefObject<{ x: number; y: number }>;
}

function BlackHolePlane({ reducedMotion, pointerTargetRef }: BlackHolePlaneProps) {
  const { size, gl, viewport, invalidate } = useThree();
  const scrollRef = useRef(0);
  const pointerCurrentRef = useRef({ x: 0, y: 0 });

  const geometry = useMemo(() => new THREE.PlaneGeometry(2, 2), []);

  const material = useMemo(
    () =>
      new THREE.ShaderMaterial({
        vertexShader: BLACK_HOLE_VERTEX_SHADER,
        fragmentShader: BLACK_HOLE_FRAGMENT_SHADER,
        transparent: false,
        depthTest: false,
        depthWrite: false,
        uniforms: {
          uTime: { value: 0 },
          uResolution: { value: new THREE.Vector2(1, 1) },
          uMouse: { value: new THREE.Vector2(0, 0) },
          uScroll: { value: 0 },
          uCenterOffset: { value: 0.16 },
          uReducedMotion: { value: 0 },
        },
      }),
    [],
  );

  // Sync reduced motion uniform without recreating material
  useEffect(() => {
    material.uniforms.uReducedMotion.value = reducedMotion ? 1 : 0;
    if (reducedMotion) {
      pointerCurrentRef.current.x = 0;
      pointerCurrentRef.current.y = 0;
      material.uniforms.uMouse.value.set(0, 0);
      invalidate();
    }
  }, [invalidate, material, reducedMotion]);

  // Dispose GPU resources on unmount
  useEffect(() => {
    return () => {
      geometry.dispose();
      material.dispose();
    };
  }, [geometry, material]);

  // Track scroll progress (refreshing on resize too) without React state churn
  useEffect(() => {
    const onScrollOrResize = () => {
      const maxScroll = Math.max(window.innerHeight, 1);
      scrollRef.current = Math.min(Math.max(window.scrollY / maxScroll, 0), 1);
      if (reducedMotion) {
        material.uniforms.uScroll.value = scrollRef.current;
        invalidate();
      }
    };
    onScrollOrResize();
    window.addEventListener('scroll', onScrollOrResize, { passive: true });
    window.addEventListener('resize', onScrollOrResize, { passive: true });
    return () => {
      window.removeEventListener('scroll', onScrollOrResize);
      window.removeEventListener('resize', onScrollOrResize);
    };
  }, [invalidate, material, reducedMotion]);

  // Sync resolution (including DPR monitor changes) and responsive horizontal offset
  useEffect(() => {
    const dpr = gl.getPixelRatio();
    material.uniforms.uResolution.value.set(size.width * dpr, size.height * dpr);
    material.uniforms.uCenterOffset.value =
      size.width >= 1280 ? 0.17 : size.width >= 1024 ? 0.15 : size.width >= 640 ? 0.08 : 0.0;
    invalidate();
  }, [gl, invalidate, material, size.height, size.width, viewport.dpr]);

  // Zero allocations inside useFrame
  useFrame((state, delta) => {
    const clampedDelta = Math.min(delta, 0.05);
    const lerp = 1 - Math.exp(-clampedDelta * 3.2);

    if (!reducedMotion) {
      const target = pointerTargetRef.current;
      const current = pointerCurrentRef.current;
      current.x += (target.x - current.x) * lerp;
      current.y += (target.y - current.y) * lerp;
      material.uniforms.uTime.value = state.clock.elapsedTime;
      material.uniforms.uMouse.value.set(current.x, current.y);
      material.uniforms.uScroll.value +=
        (scrollRef.current - material.uniforms.uScroll.value) * lerp;
    } else {
      material.uniforms.uScroll.value = scrollRef.current;
    }
  });

  return <mesh geometry={geometry} material={material} frustumCulled={false} />;
}

function HorizonFallback() {
  return (
    <div
      aria-hidden="true"
      className="pointer-events-none absolute inset-0 flex h-full w-full items-center justify-center bg-black lg:justify-end lg:pr-[10%]"
    >
      <div className="cosmos-horizon relative h-64 w-64 rounded-full sm:h-80 sm:w-80 lg:h-[26rem] lg:w-[26rem]" />
    </div>
  );
}

export default function BlackHoleHero() {
  const [reducedMotion, setReducedMotion] = useState(getInitialReducedMotion);
  const [contextLost, setContextLost] = useState(false);
  const pointerTargetRef = useRef({ x: 0, y: 0 });
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const cleanupContextListenersRef = useRef<(() => void) | null>(null);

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

    const onMouseOut = (event: MouseEvent) => {
      if (!event.relatedTarget) {
        pointerTargetRef.current.x = 0;
        pointerTargetRef.current.y = 0;
      }
    };

    window.addEventListener('pointermove', onPointerMove, { passive: true });
    document.addEventListener('mouseout', onMouseOut, { passive: true });
    return () => {
      window.removeEventListener('pointermove', onPointerMove);
      document.removeEventListener('mouseout', onMouseOut);
      pointerTargetRef.current.x = 0;
      pointerTargetRef.current.y = 0;
    };
  }, []);

  useEffect(() => {
    return () => {
      cleanupContextListenersRef.current?.();
      cleanupContextListenersRef.current = null;
      canvasRef.current = null;
    };
  }, []);

  const handleCreated = useCallback(({ gl }: { gl: THREE.WebGLRenderer }) => {
    cleanupContextListenersRef.current?.();
    const canvas = gl.domElement;
    canvasRef.current = canvas;

    const onLost = (event: Event) => {
      event.preventDefault();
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
  }, []);

  return (
    <SceneErrorBoundary fallback={<HorizonFallback />}>
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 h-full w-full overflow-hidden bg-black"
      >
        <div className={contextLost ? 'invisible h-full w-full' : 'h-full w-full'}>
          <Canvas
            frameloop={reducedMotion ? 'demand' : 'always'}
            dpr={[1, 1.5]}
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
            <BlackHolePlane
              reducedMotion={reducedMotion}
              pointerTargetRef={pointerTargetRef}
            />
          </Canvas>
        </div>

        {contextLost && <HorizonFallback />}

        {/* Subtle bottom dissolve so WebGL horizon merges seamlessly into #000000 */}
        <div
          className="absolute inset-x-0 bottom-0 h-32"
          style={{
            background:
              'linear-gradient(to bottom, transparent 0%, rgba(0,0,0,0.82) 72%, #000000 100%)',
          }}
        />
      </div>
    </SceneErrorBoundary>
  );
}
