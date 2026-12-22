import { useEffect, useRef } from 'react';
import type { ArenaWeatherEffect } from '@manhwa-arena/shared';

interface ArenaWeatherCanvasProps {
  effect: ArenaWeatherEffect;
  className?: string;
  paused?: boolean;
}

interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  alpha: number;
  angle: number;
  spin: number;
  phase: number;
}

export function ArenaWeatherCanvas({ effect, className = '', paused = false }: ArenaWeatherCanvasProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    if (effect === 'none' || paused) return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let rafId = 0;
    let width = 0;
    let height = 0;
    let lightningAlpha = 0;
    let nextLightningAt = performance.now() + 2600 + Math.random() * 4200;

    const resize = () => {
      const rect = canvas.getBoundingClientRect();
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      width = Math.max(1, rect.width);
      height = Math.max(1, rect.height);
      canvas.width = Math.floor(width * dpr);
      canvas.height = Math.floor(height * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };

    resize();
    const ro = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(resize) : null;
    ro?.observe(canvas);

    const count =
      effect === 'rain' ? 75 : effect === 'snow' ? 48 : effect === 'embers' ? 38 : 22;

    const createParticle = (initial = false): Particle => {
      const x = Math.random() * width;
      const y = initial ? Math.random() * height : effect === 'embers' ? height + 10 : -12;

      if (effect === 'rain') {
        return {
          x,
          y,
          vx: -2.2 - Math.random() * 1.1,
          vy: 11 + Math.random() * 6,
          size: 10 + Math.random() * 12,
          alpha: 0.22 + Math.random() * 0.32,
          angle: 0,
          spin: 0,
          phase: Math.random() * Math.PI * 2,
        };
      }

      if (effect === 'snow') {
        return {
          x,
          y,
          vx: -0.35 + Math.random() * 0.7,
          vy: 0.8 + Math.random() * 1.2,
          size: 1.5 + Math.random() * 2.8,
          alpha: 0.35 + Math.random() * 0.5,
          angle: 0,
          spin: 0,
          phase: Math.random() * Math.PI * 2,
        };
      }

      if (effect === 'embers') {
        return {
          x,
          y,
          vx: -0.5 + Math.random() * 1.0,
          vy: -(0.9 + Math.random() * 1.8),
          size: 1.5 + Math.random() * 2.6,
          alpha: 0.45 + Math.random() * 0.5,
          angle: 0,
          spin: 0,
          phase: Math.random() * Math.PI * 2,
        };
      }

      // bamboo leaves
      return {
        x,
        y,
        vx: -0.9 - Math.random() * 0.9,
        vy: 0.65 + Math.random() * 0.9,
        size: 5 + Math.random() * 5,
        alpha: 0.4 + Math.random() * 0.4,
        angle: Math.random() * Math.PI * 2,
        spin: (Math.random() - 0.5) * 0.04,
        phase: Math.random() * Math.PI * 2,
      };
    };

    const particles: Particle[] = Array.from({ length: count }, () => createParticle(true));
    let lastTime = performance.now();

    const draw = (now: number) => {
      const dt = Math.max(0, Math.min((now - lastTime) / 16.67, 2.5));
      lastTime = now;
      ctx.clearRect(0, 0, width, height);

      if (effect === 'rain') {
        if (now >= nextLightningAt) {
          lightningAlpha = 0.24;
          nextLightningAt = now + 3500 + Math.random() * 5500;
        }
        if (lightningAlpha > 0.005) {
          ctx.fillStyle = `rgba(219, 234, 254, ${lightningAlpha.toFixed(3)})`;
          ctx.fillRect(0, 0, width, height);
          lightningAlpha *= Math.pow(0.86, dt);
        }
        ctx.lineCap = 'round';
        ctx.lineWidth = 1.25;
        for (let i = 0; i < particles.length; i++) {
          const p = particles[i]!;
          ctx.strokeStyle = `rgba(186, 230, 253, ${p.alpha.toFixed(2)})`;
          ctx.beginPath();
          ctx.moveTo(p.x, p.y);
          ctx.lineTo(p.x + p.vx * 1.6, p.y + p.size);
          ctx.stroke();

          p.x += p.vx * dt;
          p.y += p.vy * dt;
          if (p.y > height + 20 || p.x < -20) {
            particles[i] = createParticle(false);
            particles[i]!.x = Math.random() * (width + 60);
          }
        }
      } else if (effect === 'snow') {
        for (let i = 0; i < particles.length; i++) {
          const p = particles[i]!;
          const sway = Math.sin(now * 0.0014 + p.phase) * 0.5;
          ctx.fillStyle = `rgba(224, 242, 254, ${p.alpha.toFixed(2)})`;
          ctx.beginPath();
          ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
          ctx.fill();

          p.x += (p.vx + sway) * dt;
          p.y += p.vy * dt;
          if (p.y > height + 10) {
            particles[i] = createParticle(false);
          } else if (p.x < -10) {
            p.x = width + 5;
          } else if (p.x > width + 10) {
            p.x = -5;
          }
        }
      } else if (effect === 'embers') {
        for (let i = 0; i < particles.length; i++) {
          const p = particles[i]!;
          const sway = Math.sin(now * 0.002 + p.phase) * 0.6;
          const fade = Math.max(0, Math.min(1, p.y / height));
          ctx.fillStyle =
            i % 3 === 0
              ? `rgba(253, 224, 71, ${(p.alpha * fade).toFixed(2)})`
              : `rgba(251, 146, 60, ${(p.alpha * fade).toFixed(2)})`;
          ctx.beginPath();
          ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
          ctx.fill();

          p.x += (p.vx + sway) * dt;
          p.y += p.vy * dt;
          if (p.y < -10 || p.x < -15 || p.x > width + 15) {
            particles[i] = createParticle(false);
          }
        }
      } else if (effect === 'bamboo') {
        for (let i = 0; i < particles.length; i++) {
          const p = particles[i]!;
          const sway = Math.sin(now * 0.0018 + p.phase) * 0.8;
          ctx.save();
          ctx.translate(p.x, p.y);
          ctx.rotate(p.angle);
          ctx.fillStyle = `rgba(110, 231, 183, ${p.alpha.toFixed(2)})`;
          ctx.beginPath();
          ctx.ellipse(0, 0, p.size, p.size * 0.34, 0, 0, Math.PI * 2);
          ctx.fill();
          ctx.restore();

          p.x += (p.vx + sway) * dt;
          p.y += p.vy * dt;
          p.angle += p.spin * dt;
          if (p.y > height + 16 || p.x < -20) {
            particles[i] = createParticle(false);
            particles[i]!.x = Math.random() * (width + 40);
          }
        }
      }

      rafId = window.requestAnimationFrame(draw);
    };

    rafId = window.requestAnimationFrame(draw);

    return () => {
      window.cancelAnimationFrame(rafId);
      ro?.disconnect();
    };
  }, [effect, paused]);

  if (effect === 'none') return null;

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      className={`pointer-events-none absolute inset-0 h-full w-full ${className}`}
    />
  );
}
