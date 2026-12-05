import { useEffect, useRef } from 'react';

interface Star {
  x: number;
  y: number;
  z: number; // depth 0.15 (far) .. 1 (near)
  tw: number; // twinkle phase
}

interface GameBackdropProps {
  variant: 'title' | 'game';
}

/**
 * Fixed, full-screen animated space backdrop: art layer with a slow camera
 * drift, a parallax starfield on canvas, and the odd shooting star.
 */
export function GameBackdrop({ variant }: GameBackdropProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const speedRef = useRef(variant === 'title' ? 1 : 0.35);

  useEffect(() => {
    speedRef.current = variant === 'title' ? 1 : 0.35;
  }, [variant]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const reduceMotion = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    let w = 0;
    let h = 0;
    let stars: Star[] = [];
    let raf = 0;
    let last = performance.now();
    let shooting: { x: number; y: number; vx: number; vy: number; life: number } | null = null;
    let nextShooting = last + 2500 + Math.random() * 5000;

    const resize = () => {
      w = window.innerWidth;
      h = window.innerHeight;
      canvas.width = Math.floor(w * dpr);
      canvas.height = Math.floor(h * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      const count = Math.min(260, Math.floor((w * h) / 5200));
      stars = Array.from({ length: count }, () => ({
        x: Math.random() * w,
        y: Math.random() * h,
        z: 0.15 + Math.random() ** 2 * 0.85,
        tw: Math.random() * Math.PI * 2,
      }));
    };

    const draw = (now: number) => {
      const dt = Math.min(64, now - last) / 16.67;
      last = now;
      ctx.clearRect(0, 0, w, h);
      const speed = speedRef.current;
      for (const s of stars) {
        if (!reduceMotion) {
          s.x -= s.z * s.z * 0.6 * speed * dt;
          s.tw += 0.03 * dt;
          if (s.x < -2) {
            s.x = w + 2;
            s.y = Math.random() * h;
          }
        }
        const twinkle = 0.65 + Math.sin(s.tw) * 0.35;
        const r = s.z * 1.6;
        ctx.globalAlpha = Math.min(1, s.z * 1.1) * twinkle;
        ctx.fillStyle = s.z > 0.8 ? '#fff6dc' : s.z > 0.5 ? '#dbe8ff' : '#9fb7ff';
        ctx.beginPath();
        ctx.arc(s.x, s.y, r, 0, Math.PI * 2);
        ctx.fill();
        if (s.z > 0.85) {
          ctx.globalAlpha *= 0.25;
          ctx.beginPath();
          ctx.arc(s.x, s.y, r * 3, 0, Math.PI * 2);
          ctx.fill();
        }
      }

      if (!reduceMotion) {
        if (!shooting && now > nextShooting) {
          shooting = { x: w * (0.3 + Math.random() * 0.7), y: Math.random() * h * 0.4, vx: -9, vy: 3.2, life: 1 };
          nextShooting = now + 5000 + Math.random() * 9000;
        }
        if (shooting) {
          const s = shooting;
          const grad = ctx.createLinearGradient(s.x, s.y, s.x - s.vx * 10, s.y - s.vy * 10);
          grad.addColorStop(0, `rgba(255,255,255,${s.life})`);
          grad.addColorStop(1, 'rgba(255,255,255,0)');
          ctx.globalAlpha = 1;
          ctx.strokeStyle = grad;
          ctx.lineWidth = 1.6;
          ctx.beginPath();
          ctx.moveTo(s.x, s.y);
          ctx.lineTo(s.x - s.vx * 10, s.y - s.vy * 10);
          ctx.stroke();
          s.x += s.vx * dt;
          s.y += s.vy * dt;
          s.life -= 0.018 * dt;
          if (s.life <= 0) shooting = null;
        }
      }
      ctx.globalAlpha = 1;
      raf = reduceMotion ? 0 : requestAnimationFrame(draw);
    };

    const onVisibility = () => {
      cancelAnimationFrame(raf);
      if (!document.hidden) {
        last = performance.now();
        raf = requestAnimationFrame(draw);
      }
    };

    resize();
    raf = requestAnimationFrame(draw);
    window.addEventListener('resize', resize);
    document.addEventListener('visibilitychange', onVisibility);
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener('resize', resize);
      document.removeEventListener('visibilitychange', onVisibility);
    };
  }, []);

  return (
    <div className={`game-backdrop game-backdrop--${variant}`} aria-hidden="true">
      <div className="game-backdrop__art" />
      <canvas ref={canvasRef} className="game-backdrop__canvas" />
      <div className="game-backdrop__vignette" />
    </div>
  );
}
