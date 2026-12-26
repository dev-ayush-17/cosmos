import { useEffect, useRef } from 'react';

interface Star {
  x: number;
  y: number;
  r: number;
  alpha: number;
  speed: number;
  twinkleSpeed: number;
  twinklePhase: number;
  color: string;
  cross: boolean;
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

const STAR_COLORS = ['#F0EEE9', '#C8E6FF', '#A7F3D0', '#FDE68A', '#DDD6FE'];

/**
 * Lightweight GPU-accelerated deep-space universe backdrop for Live Telemetry.
 * Avoids adding a 5th WebGL context while delivering crisp parallax twinkling stars,
 * drifting aurora dust, and occasional meteor streaks.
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
    let dpr = Math.min(window.devicePixelRatio || 1, 1.5);
    let stars: Star[] = [];
    let shooter: ShootingStar | null = null;
    let shooterTimer = 2400;
    let rafId = 0;
    let isVisible = true;
    let lastTime = performance.now();

    const createStars = () => {
      const area = Math.max(1, width * height);
      const count = Math.min(220, Math.max(90, Math.floor(area / 6200)));
      stars = Array.from({ length: count }, (_, idx) => {
        const layer = Math.random();
        const r = layer < 0.72 ? 0.55 + Math.random() * 0.7 : 1.1 + Math.random() * 1.1;
        return {
          x: Math.random() * width,
          y: Math.random() * height,
          r,
          alpha: 0.25 + Math.random() * 0.65,
          speed: (0.008 + layer * 0.022) * (Math.random() < 0.5 ? 1 : 0.7),
          twinkleSpeed: 0.001 + Math.random() * 0.0022,
          twinklePhase: Math.random() * Math.PI * 2,
          color: STAR_COLORS[idx % STAR_COLORS.length],
          cross: layer > 0.94,
        };
      });
    };

    const resize = () => {
      const parent = canvas.parentElement;
      if (!parent) return;
      const rect = parent.getBoundingClientRect();
      width = Math.max(1, Math.floor(rect.width));
      height = Math.max(1, Math.floor(rect.height));
      dpr = Math.min(window.devicePixelRatio || 1, 1.5);
      canvas.width = Math.floor(width * dpr);
      canvas.height = Math.floor(height * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      createStars();
    };

    const drawNebulaWash = () => {
      const clouds = [
        { x: width * 0.14, y: height * 0.18, r: Math.max(width, height) * 0.42, c: 'rgba(56, 189, 248, 0.13)' },
        { x: width * 0.86, y: height * 0.28, r: Math.max(width, height) * 0.4, c: 'rgba(52, 211, 153, 0.11)' },
        { x: width * 0.5, y: height * 0.82, r: Math.max(width, height) * 0.46, c: 'rgba(167, 139, 250, 0.09)' },
        { x: width * 0.74, y: height * 0.76, r: Math.max(width, height) * 0.34, c: 'rgba(245, 158, 11, 0.07)' },
      ];
      for (const cloud of clouds) {
        const grad = ctx.createRadialGradient(cloud.x, cloud.y, 0, cloud.x, cloud.y, cloud.r);
        grad.addColorStop(0, cloud.c);
        grad.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.fillStyle = grad;
        ctx.fillRect(0, 0, width, height);
      }
    };

    const spawnShooter = () => {
      const startX = Math.random() * width * 0.75;
      const startY = Math.random() * height * 0.45;
      const angle = (22 + Math.random() * 14) * (Math.PI / 180);
      const speed = 0.55 + Math.random() * 0.25;
      shooter = {
        x: startX,
        y: startY,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed,
        len: 110 + Math.random() * 70,
        life: 0,
        maxLife: 850 + Math.random() * 450,
      };
    };

    const renderFrame = (now: number) => {
      const dt = Math.min(50, Math.max(0, now - lastTime));
      lastTime = now;

      ctx.clearRect(0, 0, width, height);
      drawNebulaWash();

      for (const star of stars) {
        if (!reducedMotion) {
          star.x -= star.speed * dt;
          if (star.x < -4) star.x = width + 4;
        }
        const twinkle = reducedMotion
          ? 1
          : 0.55 + 0.45 * Math.sin(now * star.twinkleSpeed + star.twinklePhase);
        const alpha = star.alpha * twinkle;

        ctx.save();
        ctx.globalAlpha = alpha;
        ctx.fillStyle = star.color;
        ctx.beginPath();
        ctx.arc(star.x, star.y, star.r, 0, Math.PI * 2);
        ctx.fill();

        if (star.cross) {
          const spike = star.r * 5.2;
          ctx.strokeStyle = star.color;
          ctx.lineWidth = 0.7;
          ctx.globalAlpha = alpha * 0.55;
          ctx.beginPath();
          ctx.moveTo(star.x - spike, star.y);
          ctx.lineTo(star.x + spike, star.y);
          ctx.moveTo(star.x, star.y - spike);
          ctx.lineTo(star.x, star.y + spike);
          ctx.stroke();
        }
        ctx.restore();
      }

      if (!reducedMotion) {
        if (!shooter) {
          shooterTimer -= dt;
          if (shooterTimer <= 0) {
            spawnShooter();
            shooterTimer = 4200 + Math.random() * 4500;
          }
        } else {
          shooter.life += dt;
          shooter.x += shooter.vx * dt;
          shooter.y += shooter.vy * dt;
          const progress = shooter.life / shooter.maxLife;
          const fade = Math.sin(Math.min(1, progress) * Math.PI);

          const mag = Math.hypot(shooter.vx, shooter.vy) || 1;
          const tailX = shooter.x - (shooter.vx / mag) * shooter.len;
          const tailY = shooter.y - (shooter.vy / mag) * shooter.len;

          const grad = ctx.createLinearGradient(shooter.x, shooter.y, tailX, tailY);
          grad.addColorStop(0, `rgba(240, 238, 233, ${0.85 * fade})`);
          grad.addColorStop(0.35, `rgba(56, 189, 248, ${0.38 * fade})`);
          grad.addColorStop(1, 'rgba(0, 0, 0, 0)');

          ctx.strokeStyle = grad;
          ctx.lineWidth = 1.4;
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
