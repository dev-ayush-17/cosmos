import { useEffect, useRef } from 'react';

interface FieldStar {
  x: number;
  y: number;
  r: number;
  alpha: number;
  color: string;
  twinkleAmp: number;
  twinkleSpeed: number;
  twinklePhase: number;
  hasHalo: boolean;
  hasSpikes: boolean;
}

interface DustPuff {
  x: number;
  y: number;
  rx: number;
  ry: number;
  angle: number;
  color: string;
  alpha: number;
}

/** Realistic blackbody stellar temperatures (O/B blue-white -> G warm white -> K amber -> M faint rose) */
const STELLAR_PALETTE: Array<{ color: string; weight: number }> = [
  { color: '#E8F0FF', weight: 0.34 }, // A/B blue-white
  { color: '#FFFFFF', weight: 0.24 }, // F pure white
  { color: '#FFF4E0', weight: 0.18 }, // G solar warm white
  { color: '#BFD8FF', weight: 0.12 }, // O/B crisp ice blue
  { color: '#FFD7A3', weight: 0.08 }, // K amber giant
  { color: '#F2B8A2', weight: 0.04 }, // M faint rose-amber
];

function pickStarColor(): string {
  const r = Math.random();
  let acc = 0;
  for (const entry of STELLAR_PALETTE) {
    acc += entry.weight;
    if (r <= acc) return entry.color;
  }
  return '#FFFFFF';
}

/**
 * Deterministic-feeling astrophotography Milky Way backdrop.
 * Renders an angled galactic band with warm core glow, dark absorption rifts,
 * layered emission dust, and magnitude-distributed twinkling stars.
 */
export function TelemetryBackdrop() {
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

    let width = 0;
    let height = 0;
    let dpr = Math.min(window.devicePixelRatio || 1, 1.75);
    let stars: FieldStar[] = [];
    let staticBg: HTMLCanvasElement | null = null;
    let rafId = 0;
    let isVisible = true;

    const buildStaticMilkyWay = () => {
      const off = document.createElement('canvas');
      off.width = Math.floor(width * dpr);
      off.height = Math.floor(height * dpr);
      const octx = off.getContext('2d');
      if (!octx) return null;

      octx.setTransform(dpr, 0, 0, dpr, 0, 0);

      // Deep space gradient base
      const baseGrad = octx.createLinearGradient(0, 0, width, height);
      baseGrad.addColorStop(0, '#010206');
      baseGrad.addColorStop(0.5, '#03050C');
      baseGrad.addColorStop(1, '#010104');
      octx.fillStyle = baseGrad;
      octx.fillRect(0, 0, width, height);

      // Diagonal Milky Way dust clouds (soft elliptical puffs along band)
      const puffs: DustPuff[] = [];
      const bandSteps = 22;
      for (let i = 0; i < bandSteps; i += 1) {
        const t = i / (bandSteps - 1);
        const cx = width * (0.05 + t * 0.92) + (Math.random() - 0.5) * width * 0.14;
        const cy = height * (0.85 - t * 0.72) + (Math.random() - 0.5) * height * 0.22;
        const isCore = Math.abs(t - 0.48) < 0.22;
        puffs.push({
          x: cx,
          y: cy,
          rx: (isCore ? 260 : 180) + Math.random() * 140,
          ry: (isCore ? 120 : 80) + Math.random() * 70,
          angle: -0.58 + (Math.random() - 0.5) * 0.25,
          color: isCore
            ? 'rgba(218, 178, 132, 1)'
            : i % 3 === 0
              ? 'rgba(130, 170, 225, 1)'
              : i % 5 === 0
                ? 'rgba(168, 118, 165, 1)'
                : 'rgba(84, 128, 175, 1)',
          alpha: isCore ? 0.085 : 0.055,
        });
      }

      for (const puff of puffs) {
        octx.save();
        octx.translate(puff.x, puff.y);
        octx.rotate(puff.angle);
        octx.scale(1, puff.ry / puff.rx);
        const grad = octx.createRadialGradient(0, 0, 0, 0, 0, puff.rx);
        grad.addColorStop(0, puff.color.replace(', 1)', `, ${puff.alpha})`));
        grad.addColorStop(0.55, puff.color.replace(', 1)', `, ${puff.alpha * 0.35})`));
        grad.addColorStop(1, 'rgba(0,0,0,0)');
        octx.fillStyle = grad;
        octx.beginPath();
        octx.arc(0, 0, puff.rx, 0, Math.PI * 2);
        octx.fill();
        octx.restore();
      }

      // Subtle cool outer-arm emerald/cyan ionization glow (ties into Live Telemetry accents)
      const ionGlows = [
        { x: width * 0.2, y: height * 0.24, r: Math.max(width, height) * 0.34, c: 'rgba(56, 189, 248, 0.08)' },
        { x: width * 0.82, y: height * 0.72, r: Math.max(width, height) * 0.32, c: 'rgba(52, 211, 153, 0.065)' },
      ];
      for (const g of ionGlows) {
        const grad = octx.createRadialGradient(g.x, g.y, 0, g.x, g.y, g.r);
        grad.addColorStop(0, g.c);
        grad.addColorStop(1, 'rgba(0,0,0,0)');
        octx.fillStyle = grad;
        octx.fillRect(0, 0, width, height);
      }

      // Dark absorption dust rift down the Milky Way spine for authentic depth
      octx.save();
      for (let i = 0; i < 10; i += 1) {
        const t = i / 9;
        const dx = width * (0.12 + t * 0.78) + (Math.random() - 0.5) * 40;
        const dy = height * (0.8 - t * 0.62) + (Math.random() - 0.5) * 35;
        const r = 90 + Math.random() * 80;
        const rift = octx.createRadialGradient(dx, dy, 0, dx, dy, r);
        rift.addColorStop(0, 'rgba(1, 2, 5, 0.62)');
        rift.addColorStop(1, 'rgba(1, 2, 5, 0)');
        octx.fillStyle = rift;
        octx.beginPath();
        octx.arc(dx, dy, r, 0, Math.PI * 2);
        octx.fill();
      }
      octx.restore();

      return off;
    };

    const buildStars = () => {
      const area = Math.max(1, width * height);
      const count = Math.min(460, Math.max(200, Math.floor(area / 2800)));
      stars = [];

      for (let i = 0; i < count; i += 1) {
        // Cluster ~55% of stars along the diagonal Milky Way plane
        const inBand = Math.random() < 0.55;
        let x: number;
        let y: number;
        if (inBand) {
          const t = Math.random();
          const spread = (Math.random() + Math.random() - 1) * 0.24;
          x = width * t;
          y = height * (0.86 - t * 0.72 + spread);
        } else {
          x = Math.random() * width;
          y = Math.random() * height;
        }

        // Exponential magnitude distribution (mostly tiny pinpoints, rare bright giants)
        const mag = Math.pow(Math.random(), 3.2);
        const r = 0.4 + mag * 1.9;
        const alpha = 0.28 + mag * 0.72;
        const color = pickStarColor();

        stars.push({
          x,
          y,
          r,
          alpha,
          color,
          twinkleAmp: 0.1 + Math.random() * 0.28,
          twinkleSpeed: 0.0008 + Math.random() * 0.0018,
          twinklePhase: Math.random() * Math.PI * 2,
          hasHalo: mag > 0.62,
          hasSpikes: mag > 0.88,
        });
      }
    };

    const resize = () => {
      const parent = canvas.parentElement;
      if (!parent) return;
      const rect = parent.getBoundingClientRect();
      width = Math.max(1, Math.floor(rect.width));
      height = Math.max(1, Math.floor(rect.height));
      dpr = Math.min(window.devicePixelRatio || 1, 1.75);
      canvas.width = Math.floor(width * dpr);
      canvas.height = Math.floor(height * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      staticBg = buildStaticMilkyWay();
      buildStars();
    };

    const renderFrame = (now: number) => {
      ctx.clearRect(0, 0, width, height);
      if (staticBg) {
        ctx.drawImage(staticBg, 0, 0, width, height);
      }

      for (const s of stars) {
        const twinkle = reducedMotion
          ? 1
          : 1 - s.twinkleAmp * 0.5 + s.twinkleAmp * 0.5 * Math.sin(now * s.twinkleSpeed + s.twinklePhase);
        const a = Math.min(1, s.alpha * twinkle);

        if (s.hasHalo) {
          const haloR = s.r * 6.5;
          const halo = ctx.createRadialGradient(s.x, s.y, 0, s.x, s.y, haloR);
          halo.addColorStop(0, `rgba(255, 255, 255, ${a * 0.5})`);
          halo.addColorStop(0.28, s.color + Math.round(a * 90).toString(16).padStart(2, '0'));
          halo.addColorStop(1, 'rgba(0,0,0,0)');
          ctx.fillStyle = halo;
          ctx.beginPath();
          ctx.arc(s.x, s.y, haloR, 0, Math.PI * 2);
          ctx.fill();
        }

        if (s.hasSpikes) {
          const spike = s.r * 9;
          ctx.save();
          ctx.globalAlpha = a * 0.65;
          ctx.strokeStyle = s.color;
          ctx.lineWidth = 0.7;
          ctx.beginPath();
          ctx.moveTo(s.x - spike, s.y);
          ctx.lineTo(s.x + spike, s.y);
          ctx.moveTo(s.x, s.y - spike);
          ctx.lineTo(s.x, s.y + spike);
          ctx.stroke();
          ctx.restore();
        }

        ctx.save();
        ctx.globalAlpha = a;
        ctx.fillStyle = s.hasHalo ? '#FFFFFF' : s.color;
        ctx.beginPath();
        ctx.arc(s.x, s.y, s.r, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }

      if (!reducedMotion && isVisible) {
        rafId = requestAnimationFrame(renderFrame);
      }
    };

    const observer = new IntersectionObserver(
      ([entry]) => {
        isVisible = Boolean(entry?.isIntersecting);
        if (isVisible && !reducedMotion && !rafId) {
          rafId = requestAnimationFrame(renderFrame);
        } else if (!isVisible && rafId) {
          cancelAnimationFrame(rafId);
          rafId = 0;
        }
      },
      { threshold: 0.02 },
    );

    resize();
    renderFrame(performance.now());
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
      className="pointer-events-none absolute inset-0 h-full w-full"
    />
  );
}
