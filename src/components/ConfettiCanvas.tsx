import { forwardRef, useEffect, useImperativeHandle, useRef } from 'react';

export interface ConfettiHandle {
  fire: (intensity?: 'gentle' | 'celebration') => void;
}

interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  width: number;
  height: number;
  color: string;
  rotation: number;
  vRot: number;
  opacity: number;
  shape: 'rect' | 'circle';
  drift: number;
}

const PALETTE = [
  '#5B2358', // Deep plum
  '#C89B3C', // Warm gold
  '#E8CD82', // Soft champagne gold
  '#8C3B75', // Celebratory berry plum
  '#DECBE0', // Soft blush-lavender
  '#FDF9F5', // Warm ivory
];

export const ConfettiCanvas = forwardRef<ConfettiHandle>(function ConfettiCanvas(_props, ref) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const particlesRef = useRef<Particle[]>([]);
  const rafRef = useRef<number | null>(null);

  const startLoop = () => {
    if (rafRef.current !== null) return;

    const tick = () => {
      const canvas = canvasRef.current;
      if (!canvas) {
        rafRef.current = null;
        return;
      }
      const ctx = canvas.getContext('2d');
      if (!ctx) {
        rafRef.current = null;
        return;
      }

      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const width = window.innerWidth;
      const height = window.innerHeight;
      if (canvas.width !== Math.floor(width * dpr) || canvas.height !== Math.floor(height * dpr)) {
        canvas.width = Math.floor(width * dpr);
        canvas.height = Math.floor(height * dpr);
        ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      }

      ctx.clearRect(0, 0, width, height);

      const alive: Particle[] = [];
      for (const p of particlesRef.current) {
        p.x += p.vx + Math.sin(p.y * 0.02 + p.drift) * 0.45;
        p.y += p.vy;
        p.vy += 0.085; // gentle gravity
        p.vx *= 0.992;
        p.rotation += p.vRot;
        p.opacity -= 0.0042;

        if (p.opacity > 0.02 && p.y < height + 40) {
          ctx.save();
          ctx.globalAlpha = Math.max(0, p.opacity);
          ctx.translate(p.x, p.y);
          ctx.rotate(p.rotation);
          ctx.fillStyle = p.color;
          if (p.shape === 'rect') {
            ctx.fillRect(-p.width / 2, -p.height / 2, p.width, p.height);
          } else {
            ctx.beginPath();
            ctx.arc(0, 0, p.width / 2, 0, Math.PI * 2);
            ctx.fill();
          }
          ctx.restore();
          alive.push(p);
        }
      }

      particlesRef.current = alive;
      if (alive.length > 0) {
        rafRef.current = window.requestAnimationFrame(tick);
      } else {
        ctx.clearRect(0, 0, width, height);
        rafRef.current = null;
      }
    };

    rafRef.current = window.requestAnimationFrame(tick);
  };

  useImperativeHandle(ref, () => ({
    fire(intensity = 'celebration') {
      if (typeof window === 'undefined') return;
      if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return;

      const width = window.innerWidth;
      const height = window.innerHeight;
      const count = intensity === 'gentle' ? 42 : 96;

      for (let i = 0; i < count; i++) {
        const originX =
          intensity === 'gentle'
            ? width * (0.2 + Math.random() * 0.6)
            : i % 2 === 0
              ? width * (0.15 + Math.random() * 0.25)
              : width * (0.6 + Math.random() * 0.25);

        const originY = intensity === 'gentle' ? -10 - Math.random() * 40 : height * 0.25 + (Math.random() - 0.5) * 80;
        const speed = intensity === 'gentle' ? 1.5 + Math.random() * 2.5 : 3.2 + Math.random() * 5.2;
        const angle =
          intensity === 'gentle'
            ? Math.PI * 0.35 + Math.random() * Math.PI * 0.3
            : -Math.PI * 0.72 + Math.random() * Math.PI * 0.44;

        particlesRef.current.push({
          x: originX,
          y: originY,
          vx: Math.cos(angle) * speed * (Math.random() > 0.5 ? 1 : -1) * (intensity === 'gentle' ? 0.5 : 1),
          vy: intensity === 'gentle' ? 1.2 + Math.random() * 2 : Math.sin(angle) * speed - 1.5,
          width: 5 + Math.random() * 6,
          height: 3 + Math.random() * 4.5,
          color: PALETTE[Math.floor(Math.random() * PALETTE.length)],
          rotation: Math.random() * Math.PI * 2,
          vRot: (Math.random() - 0.5) * 0.14,
          opacity: 0.92,
          shape: Math.random() > 0.28 ? 'rect' : 'circle',
          drift: Math.random() * Math.PI * 2,
        });
      }

      startLoop();
    },
  }));

  useEffect(() => {
    return () => {
      if (rafRef.current !== null) {
        window.cancelAnimationFrame(rafRef.current);
      }
    };
  }, []);

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      className="fixed inset-0 z-50 pointer-events-none w-full h-full"
    />
  );
});
