import { useEffect, useRef } from 'react';

export type TransmissionStatus = 'idle' | 'sending' | 'sent' | 'failed';

export interface TransmissionParticlesProps {
  status: TransmissionStatus;
  reducedMotion: boolean;
}

interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  tx: number;
  ty: number;
  size: number;
  color: string;
  alpha: number;
  phase: number;
  speed: number;
}

const COLORS = [
  '#F0EEE9',
  '#F0EEE9',
  '#FFFFFF',
  '#9CE3E7',
  '#7DD3D8',
  '#E8C59B',
];

function sampleTextTargets(
  width: number,
  height: number,
  isMobile: boolean,
): Array<{ x: number; y: number }> {
  const off = document.createElement('canvas');
  off.width = Math.max(1, Math.floor(width));
  off.height = Math.max(1, Math.floor(height));
  const ctx = off.getContext('2d');
  if (!ctx) return [];

  ctx.clearRect(0, 0, off.width, off.height);
  ctx.fillStyle = '#FFFFFF';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';

  const mainFontSize = isMobile
    ? Math.max(36, Math.min(62, width * 0.14))
    : Math.max(54, Math.min(96, width * 0.088));

  ctx.font = `600 ${mainFontSize}px "Space Grotesk", ui-sans-serif, system-ui, sans-serif`;
  const mainY = isMobile ? height * 0.5 : height * 0.42;
  ctx.fillText('SAY HELLO!', width / 2, mainY);

  // On desktop, also render the smaller subtitle inside the particle field
  if (!isMobile) {
    const subSize = Math.max(18, Math.min(26, width * 0.024));
    ctx.font = `500 ${subSize}px "Inter", ui-sans-serif, system-ui, sans-serif`;
    ctx.fillText('Send a transmission to me', width / 2, height * 0.69);
  }

  const data = ctx.getImageData(0, 0, off.width, off.height).data;
  const targets: Array<{ x: number; y: number }> = [];
  const step = isMobile ? 4 : 4;

  for (let y = 0; y < off.height; y += step) {
    for (let x = 0; x < off.width; x += step) {
      const alpha = data[(y * off.width + x) * 4 + 3];
      if (alpha > 130) {
        targets.push({ x, y });
      }
    }
  }

  // Cap total particles for smooth 60fps on phones and laptops
  const maxParticles = isMobile ? 620 : 1450;
  if (targets.length > maxParticles) {
    const stride = targets.length / maxParticles;
    const sampled: Array<{ x: number; y: number }> = [];
    for (let i = 0; i < maxParticles; i++) {
      sampled.push(targets[Math.floor(i * stride)]);
    }
    return sampled;
  }

  return targets;
}

export function TransmissionParticles({
  status,
  reducedMotion,
}: TransmissionParticlesProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const statusRef = useRef<TransmissionStatus>(status);

  useEffect(() => {
    statusRef.current = status;
  }, [status]);

  useEffect(() => {
    if (reducedMotion) return;

    const container = containerRef.current;
    const canvas = canvasRef.current;
    if (!container || !canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let rafId = 0;
    let width = 0;
    let height = 0;
    let dpr = 1;
    let isVisible = false;
    let assembled = false;
    let particles: Particle[] = [];
    const pointer = { x: -9999, y: -9999, active: false };
    let destroyed = false;

    const initParticles = () => {
      const rect = container.getBoundingClientRect();
      width = Math.max(240, rect.width);
      height = Math.max(150, rect.height);
      dpr = Math.min(window.devicePixelRatio || 1, 2);

      canvas.width = Math.floor(width * dpr);
      canvas.height = Math.floor(height * dpr);
      canvas.style.width = `${width}px`;
      canvas.style.height = `${height}px`;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

      const isMobile = width < 640;
      const targets = sampleTextTargets(width, height, isMobile);

      particles = targets.map((t, idx) => ({
        x: Math.random() * width,
        y: Math.random() * height,
        vx: (Math.random() - 0.5) * 0.6,
        vy: (Math.random() - 0.5) * 0.6,
        tx: t.x,
        ty: t.y,
        size: isMobile ? 1.35 + (idx % 3) * 0.35 : 1.3 + (idx % 3) * 0.42,
        color: COLORS[idx % COLORS.length],
        alpha: 0.65 + (idx % 5) * 0.07,
        phase: Math.random() * Math.PI * 2,
        speed: 0.6 + Math.random() * 1.4,
      }));
    };

    const startLoop = () => {
      if (rafId || destroyed) return;
      rafId = requestAnimationFrame(tick);
    };

    const stopLoop = () => {
      if (rafId) {
        cancelAnimationFrame(rafId);
        rafId = 0;
      }
    };

    const tick = (now: number) => {
      if (!isVisible || destroyed) {
        rafId = 0;
        return;
      }

      const time = now * 0.001;
      const curStatus = statusRef.current;
      ctx.clearRect(0, 0, width, height);

      const repelRadius = width < 640 ? 64 : 88;
      const repelRadiusSq = repelRadius * repelRadius;

      for (let i = 0; i < particles.length; i++) {
        const p = particles[i];

        if (curStatus === 'sending') {
          // Stream particles upward like a live radio transmission beam
          p.vy -= 0.22 + (i % 5) * 0.04;
          p.vx += Math.sin(time * 4 + p.phase) * 0.06;
          p.x += p.vx;
          p.y += p.vy;
          p.vx *= 0.96;
          if (p.y < -16) {
            p.y = height + Math.random() * 24;
            p.x = Math.random() * width;
            p.vy = -(1.5 + Math.random() * 2.5);
          }
        } else if (assembled) {
          // Gentle spring return toward sampled text targets
          const dx = p.tx - p.x;
          const dy = p.ty - p.y;
          p.vx += dx * 0.055;
          p.vy += dy * 0.055;

          // Subtle organic micro-shimmer
          p.vx += Math.sin(time * p.speed + p.phase) * 0.014;
          p.vy += Math.cos(time * p.speed * 0.8 + p.phase) * 0.014;

          // Cursor / touch repulsion
          if (pointer.active) {
            const pdx = p.x - pointer.x;
            const pdy = p.y - pointer.y;
            const distSq = pdx * pdx + pdy * pdy;
            if (distSq > 0.1 && distSq < repelRadiusSq) {
              const dist = Math.sqrt(distSq);
              const force = ((repelRadius - dist) / repelRadius) * 2.6;
              p.vx += (pdx / dist) * force;
              p.vy += (pdy / dist) * force;
            }
          }

          p.vx *= 0.84;
          p.vy *= 0.84;
          p.x += p.vx;
          p.y += p.vy;
        } else {
          // Loose drifting space dust before section enters view
          p.x += p.vx + Math.sin(time * 0.4 + p.phase) * 0.12;
          p.y += p.vy + Math.cos(time * 0.35 + p.phase) * 0.12;
          if (p.x < 0) p.x += width;
          if (p.x > width) p.x -= width;
          if (p.y < 0) p.y += height;
          if (p.y > height) p.y -= height;
        }

        const twinkle = 0.72 + 0.28 * Math.sin(time * p.speed * 2 + p.phase);
        ctx.globalAlpha = Math.min(1, p.alpha * twinkle);
        ctx.fillStyle = curStatus === 'sent' ? '#9CE3E7' : p.color;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
        ctx.fill();
      }

      ctx.globalAlpha = 1;
      rafId = requestAnimationFrame(tick);
    };

    const handlePointerMove = (e: PointerEvent) => {
      const rect = canvas.getBoundingClientRect();
      pointer.x = e.clientX - rect.left;
      pointer.y = e.clientY - rect.top;
      pointer.active = true;
    };

    const handlePointerLeave = () => {
      pointer.active = false;
    };

    const handleResize = () => {
      initParticles();
    };

    const setup = async () => {
      if (document.fonts?.ready) {
        try {
          await document.fonts.ready;
        } catch {
          // Fallback font will still render cleanly
        }
      }
      if (destroyed) return;
      initParticles();
      if (isVisible) startLoop();
    };

    void setup();

    const scatterParticles = () => {
      for (let i = 0; i < particles.length; i++) {
        const p = particles[i];
        p.x = Math.random() * width;
        p.y = Math.random() * height;
        p.vx = (Math.random() - 0.5) * 2.4;
        p.vy = (Math.random() - 0.5) * 2.4;
      }
    };

    const io = new IntersectionObserver(
      ([entry]) => {
        isVisible = entry.isIntersecting;
        if (entry.isIntersecting) {
          // Always re-scatter briefly and re-form SAY HELLO! on every entry
          scatterParticles();
          assembled = true;
          startLoop();
        } else {
          assembled = false;
          stopLoop();
        }
      },
      { threshold: 0.12 },
    );
    io.observe(container);

    canvas.addEventListener('pointermove', handlePointerMove, { passive: true });
    canvas.addEventListener('pointerdown', handlePointerMove, { passive: true });
    canvas.addEventListener('pointerleave', handlePointerLeave);
    canvas.addEventListener('pointercancel', handlePointerLeave);
    window.addEventListener('resize', handleResize, { passive: true });

    return () => {
      destroyed = true;
      stopLoop();
      io.disconnect();
      canvas.removeEventListener('pointermove', handlePointerMove);
      canvas.removeEventListener('pointerdown', handlePointerMove);
      canvas.removeEventListener('pointerleave', handlePointerLeave);
      canvas.removeEventListener('pointercancel', handlePointerLeave);
      window.removeEventListener('resize', handleResize);
    };
  }, [reducedMotion]);

  if (reducedMotion) {
    return (
      <div className="py-6 text-center">
        <h2
          id="contact-heading"
          className="font-display text-4xl font-semibold tracking-tight text-[#F0EEE9] sm:text-6xl"
        >
          SAY HELLO!
        </h2>
        <p className="mt-3 text-base text-[#9CE3E7] sm:text-lg">
          Send a transmission to me
        </p>
      </div>
    );
  }

  return (
    <div ref={containerRef} className="relative w-full select-none">
      {/* Accessible real HTML heading for screen readers */}
      <h2 id="contact-heading" className="sr-only">
        SAY HELLO! Send a transmission to me
      </h2>

      <div className="relative h-[160px] w-full sm:h-[220px]">
        <canvas
          ref={canvasRef}
          aria-hidden="true"
          className="block h-full w-full touch-pan-y"
        />
      </div>

      {/* On phones, show subtitle as crisp HTML text for easy readability */}
      <p className="mt-1 text-center text-sm font-medium text-[#9CE3E7] sm:hidden">
        Send a transmission to me
      </p>
    </div>
  );
}
