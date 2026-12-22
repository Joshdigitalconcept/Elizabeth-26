import { useEffect, useRef, type ReactNode } from 'react';

interface RevealOnScrollProps {
  children: ReactNode;
  className?: string;
  parallaxStrength?: number;
}

/**
 * Lightweight, scroll-linked editorial motion using pure GPU translate3d and subtle scale settle.
 * Never locks scrolling, never hides sections at opacity 0, and avoids clip-path/perspective layers
 * that can interfere with touch or iframe scrolling.
 */
export function RevealOnScroll({
  children,
  className = '',
  parallaxStrength = 26,
}: RevealOnScrollProps) {
  const outerRef = useRef<HTMLDivElement | null>(null);
  const innerRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) {
      if (innerRef.current) {
        innerRef.current.style.transform = '';
      }
      return;
    }

    let rafId = 0;

    const update = () => {
      rafId = 0;
      const outer = outerRef.current;
      const inner = innerRef.current;
      if (!outer || !inner) return;

      const rect = outer.getBoundingClientRect();
      const vh = window.innerHeight || 1;

      const enterStart = vh * 1.05;
      const enterEnd = vh * 0.45;
      const rawEnter = (enterStart - rect.top) / Math.max(1, enterStart - enterEnd);
      const enter = Math.min(1, Math.max(0, rawEnter));
      const eased = 1 - Math.pow(1 - enter, 3);

      const centerOffset = (rect.top + rect.height * 0.5 - vh * 0.5) / vh;
      const clampedOffset = Math.max(-1, Math.min(1, centerOffset));

      const translateY = (1 - eased) * parallaxStrength + clampedOffset * (parallaxStrength * 0.22);
      const scale = 0.978 + eased * 0.022;

      inner.style.transform = `translate3d(0, ${translateY.toFixed(2)}px, 0) scale(${scale.toFixed(4)})`;
    };

    const onScroll = () => {
      if (!rafId) {
        rafId = window.requestAnimationFrame(update);
      }
    };

    update();
    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', onScroll, { passive: true });
    return () => {
      window.removeEventListener('scroll', onScroll);
      window.removeEventListener('resize', onScroll);
      if (rafId) window.cancelAnimationFrame(rafId);
    };
  }, [parallaxStrength]);

  return (
    <div ref={outerRef} className={className}>
      <div
        ref={innerRef}
        className="origin-top"
        style={{ transform: 'translate3d(0, 0, 0) scale(1)' }}
      >
        {children}
      </div>
    </div>
  );
}
