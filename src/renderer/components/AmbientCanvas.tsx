import React, { useEffect, useRef } from 'react';
import type { AnimationLevel, ResolvedSeason } from '@shared/types';
import { SEASON_THEMES } from '@shared/themes';

interface AmbientCanvasProps {
  season: ResolvedSeason;
  isDark: boolean;
  animationLevel: AnimationLevel;
  weatherCode?: number;
}

interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  alpha: number;
  phase: number;
  rot: number;
  rotSpeed: number;
  color: string;
}

function isRainy(code?: number): boolean {
  if (code == null) return false;
  return (code >= 51 && code <= 67) || (code >= 80 && code <= 82) || (code >= 95 && code <= 99);
}

function isSnowy(code?: number): boolean {
  if (code == null) return false;
  return (code >= 71 && code <= 77) || (code >= 85 && code <= 86);
}

export const AmbientCanvas: React.FC<AmbientCanvasProps> = ({
  season,
  isDark,
  animationLevel,
  weatherCode,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas || animationLevel === 'off') return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const theme = SEASON_THEMES[season];
    const rainy = isRainy(weatherCode);
    const snowyWeather = isSnowy(weatherCode);
    const mode = rainy
      ? 'rain'
      : snowyWeather
      ? 'snow'
      : theme.particles;

    const densityScale = animationLevel === 'subtle' ? 0.45 : 1;
    let width = window.innerWidth;
    let height = window.innerHeight;
    const dpr = Math.min(window.devicePixelRatio || 1, 1.5);

    const resize = () => {
      width = window.innerWidth;
      height = window.innerHeight;
      canvas.width = Math.floor(width * dpr);
      canvas.height = Math.floor(height * dpr);
      canvas.style.width = `${width}px`;
      canvas.style.height = `${height}px`;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    resize();

    const baseCount =
      mode === 'rain' ? 75 :
      mode === 'stars' ? 50 :
      mode === 'sparkles' ? 42 :
      mode === 'motes' ? 30 :
      mode === 'petals' ? 28 :
      mode === 'leaves' ? 20 : 48;

    const count = Math.max(10, Math.round(baseCount * densityScale));

    const makeParticle = (randomY = true): Particle => {
      const x = Math.random() * width;
      const y = randomY ? Math.random() * height : -16;
      const phase = Math.random() * Math.PI * 2;
      if (mode === 'rain') {
        return { x, y, vx: -1.4, vy: 7 + Math.random() * 5, size: 12 + Math.random() * 10, alpha: 0.16 + Math.random() * 0.2, phase, rot: 0, rotSpeed: 0, color: isDark ? '#93c5fd' : '#475569' };
      }
      if (mode === 'petals') {
        const cols = ['#f9a8d4', '#fbcfe8', '#fda4af', '#fff1f2'];
        return { x, y, vx: 0.45 + Math.random() * 0.45, vy: 0.55 + Math.random() * 0.65, size: 4 + Math.random() * 4.5, alpha: 0.5 + Math.random() * 0.35, phase, rot: Math.random() * 6, rotSpeed: (Math.random() - 0.5) * 0.04, color: cols[Math.floor(Math.random() * cols.length)] };
      }
      if (mode === 'leaves') {
        const cols = ['#d97706', '#ea580c', '#eab308', '#c2410c'];
        return { x, y, vx: 0.6 + Math.random() * 0.5, vy: 0.7 + Math.random() * 0.7, size: 5 + Math.random() * 5, alpha: 0.45 + Math.random() * 0.35, phase, rot: Math.random() * 6, rotSpeed: (Math.random() - 0.5) * 0.05, color: cols[Math.floor(Math.random() * cols.length)] };
      }
      if (mode === 'stars') {
        return { x, y: Math.random() * height * 0.75, vx: 0, vy: 0, size: 1.2 + Math.random() * 2.4, alpha: 0.25 + Math.random() * 0.65, phase, rot: 0, rotSpeed: 0, color: Math.random() > 0.7 ? '#fde68a' : '#e0e7ff' };
      }
      if (mode === 'sparkles') {
        return { x, y, vx: (Math.random() - 0.5) * 0.25, vy: -0.22 - Math.random() * 0.35, size: 1.8 + Math.random() * 3.2, alpha: 0.25 + Math.random() * 0.55, phase, rot: 0, rotSpeed: 0, color: Math.random() > 0.5 ? '#fbbf24' : '#fde68a' };
      }
      if (mode === 'motes') {
        return { x, y, vx: (Math.random() - 0.5) * 0.35, vy: -0.15 - Math.random() * 0.25, size: 2 + Math.random() * 3.5, alpha: 0.18 + Math.random() * 0.28, phase, rot: 0, rotSpeed: 0, color: isDark ? '#bae6fd' : '#ffffff' };
      }
      // snow / fairy-snow
      const isFairy = mode === 'fairy-snow' && Math.random() < 0.22;
      return {
        x,
        y,
        vx: (Math.random() - 0.5) * 0.45,
        vy: isFairy ? 0.2 + Math.random() * 0.25 : 0.45 + Math.random() * 0.85,
        size: isFairy ? 2.6 + Math.random() * 2.4 : 1.5 + Math.random() * 2.8,
        alpha: isFairy ? 0.45 + Math.random() * 0.4 : isDark ? 0.45 + Math.random() * 0.4 : 0.6 + Math.random() * 0.35,
        phase,
        rot: 0,
        rotSpeed: 0,
        color: isFairy ? '#fcd34d' : '#ffffff',
      };
    };

    const particles = Array.from({ length: count }, () => makeParticle(true));
    let rafId = 0;
    let lastTs = 0;
    let running = true;

    const frame = (ts: number) => {
      if (!running) return;
      rafId = requestAnimationFrame(frame);
      if (document.hidden) return;
      // Smooth ~36fps cap keeps GPU & CPU ultra-light so app never lags
      if (ts - lastTs < 26) return;
      lastTs = ts;

      ctx.clearRect(0, 0, width, height);
      const t = ts * 0.001;

      for (const p of particles) {
        if (mode === 'rain') {
          p.x += p.vx;
          p.y += p.vy;
          if (p.y > height + 20) { p.y = -20; p.x = Math.random() * (width + 120); }
          ctx.strokeStyle = p.color;
          ctx.globalAlpha = p.alpha;
          ctx.lineWidth = 1.2;
          ctx.beginPath();
          ctx.moveTo(p.x, p.y);
          ctx.lineTo(p.x - p.vx * 1.4, p.y - p.size);
          ctx.stroke();
          continue;
        }

        if (mode === 'stars') {
          const twinkle = 0.45 + 0.55 * Math.sin(t * 1.9 + p.phase);
          ctx.fillStyle = p.color;
          ctx.globalAlpha = p.alpha * twinkle;
          ctx.beginPath();
          ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
          ctx.fill();
          continue;
        }

        p.x += p.vx + Math.sin(t * 0.9 + p.phase) * 0.25;
        p.y += p.vy;
        p.rot += p.rotSpeed;

        if (p.vy > 0 && p.y > height + 18) { p.y = -18; p.x = Math.random() * width; }
        if (p.vy < 0 && p.y < -18) { p.y = height + 18; p.x = Math.random() * width; }
        if (p.x > width + 18) p.x = -18;
        if (p.x < -18) p.x = width + 18;

        ctx.save();
        ctx.translate(p.x, p.y);
        ctx.rotate(p.rot);
        ctx.fillStyle = p.color;

        if (mode === 'petals' || mode === 'leaves') {
          ctx.globalAlpha = p.alpha;
          ctx.beginPath();
          ctx.ellipse(0, 0, p.size, p.size * 0.55, 0, 0, Math.PI * 2);
          ctx.fill();
        } else if (mode === 'sparkles') {
          const glow = 0.45 + 0.55 * Math.sin(t * 2.6 + p.phase);
          ctx.shadowBlur = 12;
          ctx.shadowColor = p.color;
          ctx.globalAlpha = p.alpha * glow;
          ctx.beginPath();
          ctx.arc(0, 0, p.size, 0, Math.PI * 2);
          ctx.fill();
          ctx.shadowBlur = 0;
        } else {
          if (p.color === '#fcd34d') {
            ctx.shadowBlur = 14;
            ctx.shadowColor = '#f59e0b';
            ctx.globalAlpha = p.alpha * (0.65 + 0.35 * Math.sin(t * 2.4 + p.phase));
          } else {
            ctx.globalAlpha = p.alpha;
          }
          ctx.beginPath();
          ctx.arc(0, 0, p.size, 0, Math.PI * 2);
          ctx.fill();
          ctx.shadowBlur = 0;
        }
        ctx.restore();
      }
      ctx.globalAlpha = 1;
    };

    window.addEventListener('resize', resize);
    rafId = requestAnimationFrame(frame);

    return () => {
      running = false;
      cancelAnimationFrame(rafId);
      window.removeEventListener('resize', resize);
    };
  }, [season, isDark, animationLevel, weatherCode]);

  if (animationLevel === 'off') return null;
  return (
    <canvas
      ref={canvasRef}
      className="pointer-events-none fixed inset-0 z-[1]"
      aria-hidden="true"
    />
  );
};
