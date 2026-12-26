import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import * as THREE from 'three';
import {
  BLACK_HOLE_FRAGMENT_SHADER,
  BLACK_HOLE_VERTEX_SHADER,
} from './shaders/blackHole';
import { getBlackHoleCenterOffset, InfallingStars } from './InfallingStars';
import { SceneErrorBoundary } from './SceneErrorBoundary';

function getInitialReducedMotion(): boolean {
  if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') {
    return false;
  }
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

// Persist WebGL unavailability across Quick view toggles to avoid repeated error logs
let webglUnavailableCached = false;

interface BlackHolePlaneProps {
  reducedMotion: boolean;
  pointerTargetRef: React.MutableRefObject<{ x: number; y: number }>;
  pointerCurrentRef: React.MutableRefObject<{ x: number; y: number }>;
  scrollRef: React.MutableRefObject<number>;
  pulseTargetRef: React.MutableRefObject<number>;
  pulseCurrentRef: React.MutableRefObject<number>;
  readoutRef: React.RefObject<HTMLSpanElement | null>;
}

function BlackHolePlane({
  reducedMotion,
  pointerTargetRef,
  pointerCurrentRef,
  scrollRef,
  pulseTargetRef,
  pulseCurrentRef,
  readoutRef,
}: BlackHolePlaneProps) {
  const { size, gl, viewport, invalidate } = useThree();
  const lastDegRef = useRef(-1);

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
          uPulse: { value: 0 },
          uCenterOffset: { value: 0.16 },
          uReducedMotion: { value: 0 },
        },
      }),
    [],
  );

  useEffect(() => {
    material.uniforms.uReducedMotion.value = reducedMotion ? 1 : 0;
    if (reducedMotion) {
      pointerCurrentRef.current.x = 0;
      pointerCurrentRef.current.y = 0;
      material.uniforms.uMouse.value.set(0, 0);
      invalidate();
    }
  }, [invalidate, material, pointerCurrentRef, reducedMotion]);

  useEffect(() => {
    return () => {
      geometry.dispose();
      material.dispose();
    };
  }, [geometry, material]);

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
  }, [invalidate, material, reducedMotion, scrollRef]);

  useEffect(() => {
    const dpr = gl.getPixelRatio();
    material.uniforms.uResolution.value.set(size.width * dpr, size.height * dpr);
    material.uniforms.uCenterOffset.value = getBlackHoleCenterOffset(size.width);
    invalidate();
  }, [gl, invalidate, material, size.height, size.width, viewport.dpr]);

  useFrame((state, delta) => {
    const clampedDelta = Math.min(delta, 0.05);
    const lerp = 1 - Math.exp(-clampedDelta * 3.2);

    if (!reducedMotion) {
      const target = pointerTargetRef.current;
      const current = pointerCurrentRef.current;
      current.x += (target.x - current.x) * lerp;
      current.y += (target.y - current.y) * lerp;

      const pulseLerp = 1 - Math.exp(-clampedDelta * 4.5);
      pulseCurrentRef.current += (pulseTargetRef.current - pulseCurrentRef.current) * pulseLerp;

      material.uniforms.uTime.value = state.clock.elapsedTime;
      material.uniforms.uMouse.value.set(current.x, current.y);
      material.uniforms.uPulse.value = pulseCurrentRef.current;
      material.uniforms.uScroll.value +=
        (scrollRef.current - material.uniforms.uScroll.value) * lerp;

      // Live orbital inclination readout updated directly via DOM ref (zero React re-renders)
      const pitchRad = Math.min(
        Math.max(0.245 + current.y * 0.22 + material.uniforms.uScroll.value * 0.08, 0.06),
        0.52,
      );
      const degTenths = Math.round((pitchRad * 180) / Math.PI * 10);
      if (readoutRef.current && degTenths !== lastDegRef.current) {
        lastDegRef.current = degTenths;
        readoutRef.current.textContent = `incl. ${(degTenths / 10).toFixed(1)}°`;
      }
    } else {
      material.uniforms.uScroll.value = scrollRef.current;
      material.uniforms.uPulse.value = 0;
    }
  });

  return (
    <mesh geometry={geometry} material={material} frustumCulled={false} renderOrder={0} />
  );
}

/**
 * High-craft SVG Gargantua fallback for software-GL / non-WebGL browsers —
 * renders a crisp event horizon, gravitationally lensed arches, Doppler-brightened
 * accretion disk, and quiet pinpoint starfield on pure #000000.
 */
function HorizonFallback() {
  return (
    <div
      aria-hidden="true"
      className="pointer-events-none absolute inset-0 overflow-hidden bg-black"
    >
      <svg
        viewBox="0 0 1200 760"
        preserveAspectRatio="xMidYMid slice"
        className="h-full w-full"
      >
        <defs>
          <radialGradient id="bh-halo" cx="50%" cy="50%" r="50%">
            <stop offset="28%" stopColor="#000000" stopOpacity="1" />
            <stop offset="38%" stopColor="#d4a574" stopOpacity="0.42" />
            <stop offset="56%" stopColor="#7dd3d8" stopOpacity="0.09" />
            <stop offset="100%" stopColor="#000000" stopOpacity="0" />
          </radialGradient>
          <linearGradient id="bh-disk" x1="0%" y1="50%" x2="100%" y2="50%">
            <stop offset="0%" stopColor="#000000" stopOpacity="0" />
            <stop offset="16%" stopColor="#a7dce8" stopOpacity="0.55" />
            <stop offset="34%" stopColor="#f5ecdf" stopOpacity="0.95" />
            <stop offset="52%" stopColor="#d4a574" stopOpacity="0.72" />
            <stop offset="78%" stopColor="#6a3b22" stopOpacity="0.38" />
            <stop offset="100%" stopColor="#000000" stopOpacity="0" />
          </linearGradient>
          <linearGradient id="bh-arch" x1="0%" y1="50%" x2="100%" y2="50%">
            <stop offset="0%" stopColor="#000000" stopOpacity="0" />
            <stop offset="24%" stopColor="#f0eee9" stopOpacity="0.9" />
            <stop offset="55%" stopColor="#d4a574" stopOpacity="0.65" />
            <stop offset="100%" stopColor="#000000" stopOpacity="0" />
          </linearGradient>
          <filter id="bh-soft" x="-30%" y="-30%" width="160%" height="160%">
            <feGaussianBlur stdDeviation="8" />
          </filter>
          <filter id="bh-tight" x="-20%" y="-20%" width="140%" height="140%">
            <feGaussianBlur stdDeviation="2.5" />
          </filter>
        </defs>

          {/* Quiet pinpoint deep-field starfield */}
        <g fill="#f0eee9">
          <circle cx="96" cy="112" r="0.9" opacity="0.58" />
          <circle cx="156" cy="228" r="0.7" opacity="0.38" fill="#9fd9e8" />
          <circle cx="214" cy="68" r="1.2" opacity="0.48" fill="#9fd9e8" />
          <circle cx="268" cy="144" r="0.6" opacity="0.34" />
          <circle cx="340" cy="168" r="0.8" opacity="0.44" />
          <circle cx="412" cy="54" r="0.9" opacity="0.52" fill="#f0d9be" />
          <circle cx="468" cy="84" r="1.1" opacity="0.54" fill="#f0d9be" />
          <circle cx="518" cy="212" r="0.7" opacity="0.35" />
          <circle cx="582" cy="142" r="0.8" opacity="0.42" />
          <circle cx="642" cy="96" r="0.6" opacity="0.36" fill="#9fd9e8" />
          <circle cx="712" cy="76" r="1.3" opacity="0.62" />
          <circle cx="792" cy="48" r="0.7" opacity="0.42" />
          <circle cx="884" cy="88" r="0.8" opacity="0.46" fill="#f0d9be" />
          <circle cx="944" cy="162" r="0.6" opacity="0.38" />
          <circle cx="980" cy="118" r="1.1" opacity="0.58" fill="#9fd9e8" />
          <circle cx="1044" cy="56" r="0.8" opacity="0.46" />
          <circle cx="1104" cy="88" r="0.9" opacity="0.52" />
          <circle cx="1138" cy="242" r="1.0" opacity="0.54" fill="#f0d9be" />
          <circle cx="1088" cy="368" r="0.7" opacity="0.42" />
          <circle cx="1148" cy="492" r="0.9" opacity="0.48" fill="#9fd9e8" />
          <circle cx="1056" cy="596" r="1.2" opacity="0.58" />
          <circle cx="992" cy="654" r="0.7" opacity="0.40" fill="#f0d9be" />
          <circle cx="912" cy="672" r="0.9" opacity="0.46" />
          <circle cx="812" cy="642" r="0.7" opacity="0.38" />
          <circle cx="742" cy="708" r="0.9" opacity="0.44" fill="#f0d9be" />
          <circle cx="660" cy="628" r="1.0" opacity="0.48" fill="#9fd9e8" />
          <circle cx="592" cy="692" r="0.7" opacity="0.34" />
          <circle cx="496" cy="688" r="0.8" opacity="0.38" />
          <circle cx="384" cy="644" r="0.6" opacity="0.32" />
          <circle cx="296" cy="704" r="0.9" opacity="0.40" fill="#9fd9e8" />
          <circle cx="184" cy="614" r="1.1" opacity="0.46" fill="#f0d9be" />
          <circle cx="76" cy="496" r="0.8" opacity="0.38" />
          <circle cx="54" cy="348" r="0.7" opacity="0.34" />
          <circle cx="132" cy="554" r="0.6" opacity="0.32" fill="#f0d9be" />
          <circle cx="614" cy="306" r="0.7" opacity="0.38" />
          <circle cx="1018" cy="462" r="0.8" opacity="0.48" />
          <circle cx="546" cy="512" r="0.7" opacity="0.35" />
          <circle cx="696" cy="196" r="0.6" opacity="0.38" fill="#9fd9e8" />
        </g>

        {/* Gargantua assembly centered on mobile portrait, shifted right on desktop */}
        <g className="translate-x-[600px] translate-y-[385px] -rotate-9 lg:translate-x-[820px]">
          <circle cx="0" cy="0" r="225" fill="url(#bh-halo)" />

          {/* Upper gravitationally lensed arch */}
          <path
            d="M -142 3 A 142 126 0 0 1 142 3"
            fill="none"
            stroke="url(#bh-arch)"
            strokeWidth="22"
            opacity="0.34"
            filter="url(#bh-soft)"
          />
          <path
            d="M -114 3 A 114 106 0 0 1 114 3"
            fill="none"
            stroke="url(#bh-arch)"
            strokeWidth="6.5"
            opacity="0.90"
            filter="url(#bh-tight)"
          />

          {/* Lower gravitationally lensed arch */}
          <path
            d="M -132 6 A 132 96 0 0 0 132 6"
            fill="none"
            stroke="url(#bh-arch)"
            strokeWidth="16"
            opacity="0.24"
            filter="url(#bh-soft)"
          />
          <path
            d="M -109 6 A 109 88 0 0 0 109 6"
            fill="none"
            stroke="url(#bh-arch)"
            strokeWidth="3.8"
            opacity="0.68"
            filter="url(#bh-tight)"
          />

          {/* Back accretion glow */}
          <ellipse cx="0" cy="0" rx="295" ry="28" fill="url(#bh-disk)" opacity="0.42" filter="url(#bh-soft)" />

          {/* Velvet-black event horizon shadow */}
          <circle cx="0" cy="0" r="96" fill="#000000" />
          <circle cx="0" cy="0" r="98" fill="none" stroke="#f5ecdf" strokeWidth="1.5" opacity="0.78" />
          <circle cx="0" cy="0" r="102.5" fill="none" stroke="#d4a574" strokeWidth="0.9" opacity="0.42" />

          {/* Front crossing accretion ribbon (gradient-faded ends, zero sharp needle tip) */}
          <path
            d="M -305 4 Q -105 36 0 33 Q 115 29 305 0"
            fill="none"
            stroke="url(#bh-disk)"
            strokeWidth="16"
            opacity="0.48"
            filter="url(#bh-soft)"
          />
          <path
            d="M -296 3 Q -102 29 0 27 Q 112 24 296 0"
            fill="none"
            stroke="url(#bh-disk)"
            strokeWidth="4.4"
            opacity="0.95"
            filter="url(#bh-tight)"
          />
          <path
            d="M -258 2 Q -96 22 0 20 Q 102 18 258 0"
            fill="none"
            stroke="url(#bh-arch)"
            strokeWidth="1.4"
            opacity="0.80"
          />
        </g>
      </svg>
    </div>
  );
}

interface BlackHoleHeroProps {
  onUnavailable?: (unavailable: boolean) => void;
}

export default function BlackHoleHero({ onUnavailable }: BlackHoleHeroProps) {
  const [reducedMotion, setReducedMotion] = useState(getInitialReducedMotion);
  const [inView, setInView] = useState(true);
  const [contextLost, setContextLost] = useState(false);
  const [failed, setFailed] = useState(webglUnavailableCached);
  const containerRef = useRef<HTMLDivElement | null>(null);
  const inViewRef = useRef(true);
  const pointerTargetRef = useRef({ x: 0, y: 0 });
  const pointerCurrentRef = useRef({ x: 0, y: 0 });
  const scrollRef = useRef(0);
  const pulseTargetRef = useRef(0);
  const pulseCurrentRef = useRef(0);
  const readoutRef = useRef<HTMLSpanElement | null>(null);
  const cleanupContextListenersRef = useRef<(() => void) | null>(null);

  useEffect(() => {
    const updateVisibility = () => {
      const el = containerRef.current;
      if (!el) return;
      const rect = el.getBoundingClientRect();
      const visible = rect.bottom > 0 && rect.top < window.innerHeight;
      inViewRef.current = visible;
      setInView((prev) => (prev === visible ? prev : visible));
    };
    updateVisibility();
    window.addEventListener('scroll', updateVisibility, { passive: true });
    window.addEventListener('resize', updateVisibility, { passive: true });
    return () => {
      window.removeEventListener('scroll', updateVisibility);
      window.removeEventListener('resize', updateVisibility);
    };
  }, []);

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
      if (!inViewRef.current) return;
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

    const onPointerDown = (event: PointerEvent) => {
      if (!inViewRef.current) return;
      // Only trigger gravity pulse from hero area (don't steal clicks from buttons/links)
      const target = event.target as HTMLElement | null;
      if (target && target.closest('a, button, header')) return;
      pulseTargetRef.current = 1;
    };

    const onPointerUp = () => {
      pulseTargetRef.current = 0;
    };

    window.addEventListener('pointermove', onPointerMove, { passive: true });
    window.addEventListener('pointerdown', onPointerDown, { passive: true });
    window.addEventListener('pointerup', onPointerUp, { passive: true });
    window.addEventListener('pointercancel', onPointerUp, { passive: true });
    window.addEventListener('blur', onPointerUp, { passive: true });
    document.addEventListener('mouseout', onMouseOut, { passive: true });
    return () => {
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('pointerdown', onPointerDown);
      window.removeEventListener('pointerup', onPointerUp);
      window.removeEventListener('pointercancel', onPointerUp);
      window.removeEventListener('blur', onPointerUp);
      document.removeEventListener('mouseout', onMouseOut);
      pointerTargetRef.current.x = 0;
      pointerTargetRef.current.y = 0;
      pulseTargetRef.current = 0;
    };
  }, []);

  useEffect(() => {
    return () => {
      cleanupContextListenersRef.current?.();
      cleanupContextListenersRef.current = null;
    };
  }, []);

  const handleCreated = useCallback(({ gl }: { gl: THREE.WebGLRenderer }) => {
    cleanupContextListenersRef.current?.();
    const canvas = gl.domElement;

    const onLost = (event: Event) => {
      event.preventDefault();
      setContextLost(true);
      onUnavailable?.(true);
    };
    const onRestored = () => {
      setContextLost(false);
      onUnavailable?.(false);
    };

    canvas.addEventListener('webglcontextlost', onLost, false);
    canvas.addEventListener('webglcontextrestored', onRestored, false);
    cleanupContextListenersRef.current = () => {
      canvas.removeEventListener('webglcontextlost', onLost, false);
      canvas.removeEventListener('webglcontextrestored', onRestored, false);
    };
  }, [onUnavailable]);

  const handleError = useCallback(() => {
    webglUnavailableCached = true;
    setFailed(true);
    onUnavailable?.(true);
  }, [onUnavailable]);

  if (failed) {
    return <HorizonFallback />;
  }

  return (
    <SceneErrorBoundary
      fallback={<HorizonFallback />}
      onError={handleError}
    >
      <div
        ref={containerRef}
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 h-full w-full overflow-hidden bg-black"
      >
        <div className={contextLost || !inView ? 'invisible h-full w-full' : 'h-full w-full'}>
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
            <BlackHolePlane
              reducedMotion={reducedMotion}
              pointerTargetRef={pointerTargetRef}
              pointerCurrentRef={pointerCurrentRef}
              scrollRef={scrollRef}
              pulseTargetRef={pulseTargetRef}
              pulseCurrentRef={pulseCurrentRef}
              readoutRef={readoutRef}
            />
            <InfallingStars
              reducedMotion={reducedMotion}
              pointerCurrentRef={pointerCurrentRef}
              scrollRef={scrollRef}
              pulseRef={pulseCurrentRef}
            />
          </Canvas>
        </div>

        {contextLost && <HorizonFallback />}

        {/* #5 Minimal live inclination readout (pure DOM ref, zero React re-renders) */}
        {!contextLost && (
          <span
            ref={readoutRef}
            aria-hidden="true"
            className="pointer-events-none absolute right-5 bottom-12 z-10 hidden font-mono text-[11px] tabular-nums text-[#9CA3AF]/80 sm:right-8 [@media(hover:hover)_and_(pointer:fine)_and_(prefers-reduced-motion:no-preference)]:block"
          >
            incl. 14.0°
          </span>
        )}

        {/* Subtle bottom dissolve so WebGL horizon merges seamlessly into #000000 */}
        <div
          className="absolute inset-x-0 bottom-0 h-32"
          style={{
            background:
              'linear-gradient(to bottom, transparent 0%, rgba(0,0,0,0.84) 72%, #000000 100%)',
          }}
        />
      </div>
    </SceneErrorBoundary>
  );
}
