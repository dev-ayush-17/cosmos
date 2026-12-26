import { useEffect, useRef } from 'react';

function mulberry32(seed: number) {
  let a = seed;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function createSpiralGalaxyCanvas(
  coreColor: string,
  armColor: string,
  outerColor: string,
  seed: number,
  tiltY = 0.44,
): HTMLCanvasElement {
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
    ctx.fillStyle = `rgba(255, 250, 244, ${(0.28 + rand() * 0.55).toFixed(2)})`;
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
  return canvas;
}

interface Star {
  x: number;
  y: number;
  r: number;
  phase: number;
  speed: number;
  color: string;
  isBright: boolean;
  driftX: number;
  driftY: number;
}

/** Exact Flight Log multi-spectral star palette */
const FLIGHT_LOG_PALETTE = [
  '#CBE2FF',
  '#F5F7FF',
  '#FFF6E5',
  '#FFD9A8',
  '#B4C9FF',
];

/**
 * Exact Flight Log starfield & 3 spiral galaxies rendered on a dedicated 2D canvas.
 * Guaranteed 100% visible alongside the page's 4 WebGL scenes with zero WebGL context limits.
 */
export function TelemetryStarsBackdrop() {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const reducedMotion =
      typeof window !== 'undefined' &&
      typeof window.matchMedia === 'function' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    const galaxies = [
      {
        tex: createSpiralGalaxyCanvas(
          'rgba(255,212,162,0.58)',
          'rgba(125,180,224,0.24)',
          'rgba(82,66,138,0.09)',
          101,
          0.44,
        ),
        nx: 0.16,
        ny: 0.24,
        scale: 0.56,
        rot: 0.42,
        opacity: 0.55,
      },
      {
        tex: createSpiralGalaxyCanvas(
          'rgba(244,218,196,0.52)',
          'rgba(178,132,196,0.22)',
          'rgba(66,84,128,0.08)',
          207,
          0.38,
        ),
        nx: 0.84,
        ny: 0.42,
        scale: 0.62,
        rot: -0.55,
        opacity: 0.50,
      },
      {
        tex: createSpiralGalaxyCanvas(
          'rgba(220,238,255,0.48)',
          'rgba(110,190,204,0.20)',
          'rgba(58,86,122,0.07)',
          313,
          0.48,
        ),
        nx: 0.34,
        ny: 0.80,
        scale: 0.52,
        rot: 0.28,
        opacity: 0.46,
      },
    ];

    let width = 0;
    let height = 0;
    let dpr = Math.min(window.devicePixelRatio || 1, 2);
    let stars: Star[] = [];
    let rafId = 0;
    let isVisible = true;
    let lastTime = performance.now();

    const buildStars = () => {
      const rand = mulberry32(8201);
      const isMobile = width < 768;
      const count = isMobile ? 520 : 1050;
      stars = Array.from({ length: count }, () => {
        const isBright = rand() > 0.91;
        return {
          x: rand() * width,
          y: rand() * height,
          r: isBright ? 1.55 + rand() * 1.45 : 0.48 + rand() * 0.95,
          phase: rand() * Math.PI * 2,
          speed: 0.7 + rand() * 2.4,
          color:
            FLIGHT_LOG_PALETTE[
              Math.floor(rand() * FLIGHT_LOG_PALETTE.length)
            ],
          isBright,
          driftX: -(0.004 + rand() * 0.011),
          driftY: (rand() - 0.5) * 0.006,
        };
      });
    };

    const resize = () => {
      const parent = canvas.parentElement;
      if (!parent) return;
      const rect = parent.getBoundingClientRect();
      width = Math.max(1, Math.floor(rect.width));
      height = Math.max(1, Math.floor(rect.height));
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.floor(width * dpr);
      canvas.height = Math.floor(height * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      buildStars();
    };

    const draw = (now: number) => {
      const dt = Math.min(50, Math.max(0, now - lastTime));
      lastTime = now;
      const t = now * 0.001;

      ctx.fillStyle = '#000000';
      ctx.fillRect(0, 0, width, height);

      // Draw the 3 painterly Flight Log spiral galaxies
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      const baseDim = Math.max(width, height);
      for (const g of galaxies) {
        const size = baseDim * g.scale;
        const gx = width * g.nx + (reducedMotion ? 0 : Math.sin(t * 0.08 + g.rot) * 14);
        const gy = height * g.ny + (reducedMotion ? 0 : Math.cos(t * 0.06 + g.rot) * 10);
        ctx.save();
        ctx.globalAlpha = g.opacity;
        ctx.translate(gx, gy);
        ctx.rotate(g.rot + (reducedMotion ? 0 : t * 0.008));
        ctx.drawImage(g.tex, -size / 2, -size / 2, size, size);
        ctx.restore();
      }
      ctx.restore();

      // Draw multi-spectral Flight Log twinkling stars
      for (let i = 0; i < stars.length; i += 1) {
        const s = stars[i];
        if (!reducedMotion) {
          s.x += s.driftX * dt;
          s.y += s.driftY * dt;
          if (s.x < -6) s.x = width + 6;
          if (s.x > width + 6) s.x = -6;
          if (s.y < -6) s.y = height + 6;
          if (s.y > height + 6) s.y = -6;
        }

        // Exact Flight Log dual-harmonic twinkle
        const twinkle = reducedMotion
          ? 0.92
          : 0.62 +
            0.28 * Math.sin(t * s.speed + s.phase) +
            0.14 * Math.sin(t * (s.speed * 0.43) + s.phase * 2.17);
        const alpha = Math.max(0.18, Math.min(1, twinkle));

        if (s.isBright) {
          const haloR = s.r * 5.2;
          const halo = ctx.createRadialGradient(s.x, s.y, 0, s.x, s.y, haloR);
          halo.addColorStop(0, `rgba(255,255,255,${alpha * 0.72})`);
          halo.addColorStop(0.28, `${s.color}${Math.round(alpha * 110).toString(16).padStart(2, '0')}`);
          halo.addColorStop(1, 'rgba(0,0,0,0)');
          ctx.fillStyle = halo;
          ctx.beginPath();
          ctx.arc(s.x, s.y, haloR, 0, Math.PI * 2);
          ctx.fill();
        }

        ctx.globalAlpha = alpha;
        ctx.fillStyle = s.isBright ? '#FFFFFF' : s.color;
        ctx.beginPath();
        ctx.arc(s.x, s.y, s.r, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.globalAlpha = 1;

      if (!reducedMotion && isVisible) {
        rafId = requestAnimationFrame(draw);
      }
    };

    const observer = new IntersectionObserver(
      ([entry]) => {
        isVisible = Boolean(entry?.isIntersecting);
        if (isVisible && !reducedMotion && !rafId) {
          lastTime = performance.now();
          rafId = requestAnimationFrame(draw);
        } else if (!isVisible && rafId) {
          cancelAnimationFrame(rafId);
          rafId = 0;
        }
      },
      { threshold: 0.01 },
    );

    resize();
    draw(performance.now());
    observer.observe(canvas);

    const resizeObserver = new ResizeObserver(resize);
    if (canvas.parentElement) {
      resizeObserver.observe(canvas.parentElement);
    }

    return () => {
      if (rafId) cancelAnimationFrame(rafId);
      observer.disconnect();
      resizeObserver.disconnect();
    };
  }, []);

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      className="pointer-events-none absolute inset-0 z-0 h-full w-full"
      style={{ display: 'block' }}
    />
  );
}
