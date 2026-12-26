import { useEffect, useRef } from 'react';

interface Star3D {
  x: number;
  y: number;
  z: number;
  baseR: number;
  color: string;
  twinklePhase: number;
  twinkleSpeed: number;
  driftX: number;
  driftY: number;
  hasSpikes: boolean;
}

interface ShootingStar {
  x: number;
  y: number;
  vx: number;
  vy: number;
  len: number;
  life: number;
  maxLife: number;
}

const STELLAR_PALETTE: Array<{ color: string; weight: number }> = [
  { color: '#E8F2FF', weight: 0.32 },
  { color: '#FFFFFF', weight: 0.24 },
  { color: '#FFF3D6', weight: 0.16 },
  { color: '#9DD6FF', weight: 0.13 },
  { color: '#A7F3D0', weight: 0.06 },
  { color: '#FFD29D', weight: 0.06 },
  { color: '#E0C3FC', weight: 0.03 },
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
 * Dense, constantly drifting 3D-parallax deep-space universe backdrop.
 * Stars float continuously forward and laterally through layered depths
 * behind luminous aurora-tinted nebula dust and occasional meteor streaks.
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
    let stars: Star3D[] = [];
    let shooter: ShootingStar | null = null;
    let shooterTimer = 1800;
    let rafId = 0;
    let isVisible = true;
    let lastTime = performance.now();

    const makeStar = (randomZ = true): Star3D => {
      const layer = Math.random();
      const mag = Math.pow(Math.random(), 2.6);
      return {
        x: Math.random() * width,
        y: Math.random() * height,
        z: randomZ ? 0.2 + Math.random() * 0.95 : 1.15,
        baseR: 0.45 + mag * 1.9,
        color: pickStarColor(),
        twinklePhase: Math.random() * Math.PI * 2,
        twinkleSpeed: 0.0012 + Math.random() * 0.0028,
        driftX: (0.008 + layer * 0.022) * (Math.random() < 0.7 ? -1 : -0.4),
        driftY: (0.004 + layer * 0.012) * (Math.random() - 0.35),
        hasSpikes: mag > 0.84,
      };
    };

    const buildStars = () => {
      const area = Math.max(1, width * height);
      // Dense starfield for rich depth behind translucent glass cards
      const count = Math.min(900, Math.max(380, Math.floor(area / 1450)));
      stars = Array.from({ length: count }, () => makeStar(true));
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
      buildStars();
    };

    const drawFloatingNebula = (t: number) => {
      // Base deep cosmos
      const bg = ctx.createLinearGradient(0, 0, width, height);
      bg.addColorStop(0, '#02040A');
      bg.addColorStop(0.5, '#040814');
      bg.addColorStop(1, '#020308');
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, width, height);

      // Slowly breathing & drifting cosmic dust clouds
      const clouds = [
        {
          x: width * (0.2 + Math.sin(t * 0.00018) * 0.06),
          y: height * (0.26 + Math.cos(t * 0.00015) * 0.05),
          r: Math.max(width, height) * 0.42,
          c: 'rgba(56, 189, 248, 0.16)',
        },
        {
          x: width * (0.78 + Math.cos(t * 0.00016) * 0.06),
          y: height * (0.34 + Math.sin(t * 0.00019) * 0.05),
          r: Math.max(width, height) * 0.38,
          c: 'rgba(52, 211, 153, 0.14)',
        },
        {
          x: width * (0.48 + Math.sin(t * 0.00014 + 1.2) * 0.08),
          y: height * (0.72 + Math.cos(t * 0.00017) * 0.06),
          r: Math.max(width, height) * 0.44,
          c: 'rgba(167, 139, 250, 0.13)',
        },
        {
          x: width * (0.62 + Math.cos(t * 0.00013 + 2.4) * 0.07),
          y: height * (0.6 + Math.sin(t * 0.00015) * 0.05),
          r: Math.max(width, height) * 0.32,
          c: 'rgba(245, 158, 11, 0.10)',
        },
      ];

      for (const cloud of clouds) {
        const grad = ctx.createRadialGradient(cloud.x, cloud.y, 0, cloud.x, cloud.y, cloud.r);
        grad.addColorStop(0, cloud.c);
        grad.addColorStop(0.55, cloud.c.replace(/[\d.]+\)$/, '0.04)'));
        grad.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.fillStyle = grad;
        ctx.fillRect(0, 0, width, height);
      }
    };

    const spawnShooter = () => {
      const startX = Math.random() * width * 0.78;
      const startY = Math.random() * height * 0.5;
      const angle = (18 + Math.random() * 18) * (Math.PI / 180);
      const speed = 0.62 + Math.random() * 0.28;
      shooter = {
        x: startX,
        y: startY,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed,
        len: 120 + Math.random() * 90,
        life: 0,
        maxLife: 780 + Math.random() * 380,
      };
    };

    const renderFrame = (now: number) => {
      const dt = Math.min(50, Math.max(0, now - lastTime));
      lastTime = now;

      ctx.clearRect(0, 0, width, height);
      drawFloatingNebula(now);

      for (let i = 0; i < stars.length; i += 1) {
        const s = stars[i];
        if (!reducedMotion) {
          // Constant smooth floating drift + subtle forward parallax motion
          s.x += s.driftX * dt * (1.3 - s.z * 0.55);
          s.y += s.driftY * dt * (1.3 - s.z * 0.55);
          s.z -= dt * 0.000018;

          if (s.x < -12) s.x = width + 12;
          if (s.x > width + 12) s.x = -12;
          if (s.y < -12) s.y = height + 12;
          if (s.y > height + 12) s.y = -12;
          if (s.z < 0.16) {
            stars[i] = makeStar(false);
          }
        }

        const scale = 1.25 - s.z * 0.65;
        const r = s.baseR * Math.max(0.55, scale);
        const twinkle = reducedMotion
          ? 1
          : 0.62 + 0.38 * Math.sin(now * s.twinkleSpeed + s.twinklePhase);
        const alpha = Math.min(1, (0.3 + scale * 0.62) * twinkle);

        if (r > 1.25) {
          const haloR = r * 5.8;
          const halo = ctx.createRadialGradient(s.x, s.y, 0, s.x, s.y, haloR);
          halo.addColorStop(0, `rgba(255,255,255,${alpha * 0.45})`);
          halo.addColorStop(0.3, s.color + Math.round(alpha * 95).toString(16).padStart(2, '0'));
          halo.addColorStop(1, 'rgba(0,0,0,0)');
          ctx.fillStyle = halo;
          ctx.beginPath();
          ctx.arc(s.x, s.y, haloR, 0, Math.PI * 2);
          ctx.fill();
        }

        if (s.hasSpikes) {
          const spike = r * 7.5;
          ctx.save();
          ctx.globalAlpha = alpha * 0.72;
          ctx.strokeStyle = s.color;
          ctx.lineWidth = 0.75;
          ctx.beginPath();
          ctx.moveTo(s.x - spike, s.y);
          ctx.lineTo(s.x + spike, s.y);
          ctx.moveTo(s.x, s.y - spike);
          ctx.lineTo(s.x, s.y + spike);
          ctx.stroke();
          ctx.restore();
        }

        ctx.save();
        ctx.globalAlpha = alpha;
        ctx.fillStyle = r > 1.25 ? '#FFFFFF' : s.color;
        ctx.beginPath();
        ctx.arc(s.x, s.y, r, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }

      if (!reducedMotion) {
        if (!shooter) {
          shooterTimer -= dt;
          if (shooterTimer <= 0) {
            spawnShooter();
            shooterTimer = 3200 + Math.random() * 3400;
          }
        } else {
          shooter.life += dt;
          shooter.x += shooter.vx * dt;
          shooter.y += shooter.vy * dt;
          const fade = Math.sin(Math.min(1, shooter.life / shooter.maxLife) * Math.PI);
          const mag = Math.hypot(shooter.vx, shooter.vy) || 1;
          const tailX = shooter.x - (shooter.vx / mag) * shooter.len;
          const tailY = shooter.y - (shooter.vy / mag) * shooter.len;

          const grad = ctx.createLinearGradient(shooter.x, shooter.y, tailX, tailY);
          grad.addColorStop(0, `rgba(255,255,255,${0.95 * fade})`);
          grad.addColorStop(0.3, `rgba(56,189,248,${0.48 * fade})`);
          grad.addColorStop(1, 'rgba(0,0,0,0)');

          ctx.strokeStyle = grad;
          ctx.lineWidth = 1.6;
          ctx.beginPath();
          ctx.moveTo(shooter.x, shooter.y);
          ctx.lineTo(tailX, tailY);
          ctx.stroke();

          if (shooter.life >= shooter.maxLife) {
            shooter = null;
          }
        }
      }

      if (!reducedMotion && isVisible) {
        rafId = requestAnimationFrame(renderFrame);
      }
    };

    const observer = new IntersectionObserver(
      ([entry]) => {
        isVisible = Boolean(entry?.isIntersecting);
        if (isVisible && !reducedMotion && !rafId) {
          lastTime = performance.now();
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
