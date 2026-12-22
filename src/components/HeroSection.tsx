import { useEffect, useRef } from 'react';
import { ArrowDown, ArrowUpRight, Sparkles } from 'lucide-react';
import { isSafeHttpsDriveUrl } from '../shared/validation';

interface HeroSectionProps {
  title: string;
  welcomeMessage: string;
  driveGalleryUrl: string;
  onCelebrate: () => void;
}

const RIBBON_ITEMS = [
  "Legal and Blessed '26",
  "Celebrating Elizabeth's 18th Year",
  '18th Year of Grace & Light',
  'Leave a Birthday Wish',
  'Send a Gift with Love',
];

export function HeroSection({
  title,
  welcomeMessage,
  driveGalleryUrl,
  onCelebrate,
}: HeroSectionProps) {
  const sectionRef = useRef<HTMLElement | null>(null);
  const glowRef = useRef<HTMLDivElement | null>(null);
  const contentRef = useRef<HTMLDivElement | null>(null);
  const marqueeOffsetRef = useRef<HTMLDivElement | null>(null);

  const safeDriveUrl =
    isSafeHttpsDriveUrl(driveGalleryUrl) && driveGalleryUrl
      ? driveGalleryUrl
      : 'https://drive.google.com';

  // Continuous multi-layer scroll parallax on hero typography, ambient glow, and marquee ribbon.
  useEffect(() => {
    if (typeof window === 'undefined') return;
    if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return;

    let rafId = 0;

    const update = () => {
      rafId = 0;
      const scrollY = window.scrollY || document.documentElement.scrollTop || 0;
      const heroHeight = sectionRef.current?.offsetHeight || 520;
      const progress = Math.min(1.4, Math.max(0, scrollY / Math.max(1, heroHeight)));

      if (contentRef.current) {
        const y = progress * 64;
        const scale = Math.max(0.94, 1 - progress * 0.05);
        contentRef.current.style.transform = `translate3d(0, ${y.toFixed(2)}px, 0) scale(${scale.toFixed(4)})`;
      }

      if (glowRef.current) {
        const gy = progress * 110;
        const gs = 1 + progress * 0.14;
        glowRef.current.style.transform = `translate3d(-50%, ${gy.toFixed(2)}px, 0) scale(${gs.toFixed(4)})`;
      }

      if (marqueeOffsetRef.current) {
        const mx = -scrollY * 0.35;
        marqueeOffsetRef.current.style.transform = `translate3d(${mx.toFixed(2)}px, 0, 0)`;
      }
    };

    const onScroll = () => {
      if (!rafId) {
        rafId = window.requestAnimationFrame(update);
      }
    };

    update();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => {
      window.removeEventListener('scroll', onScroll);
      if (rafId) window.cancelAnimationFrame(rafId);
    };
  }, []);

  const scrollToWishes = () => {
    const el = document.getElementById('wishes');
    if (el) {
      el.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  };

  // Highlight the apostrophe & '26 year detail in Warm Gold (#C89B3C).
  const renderStyledTitle = () => {
    const idx = title.indexOf("'26");
    if (idx === -1) return title;
    return (
      <>
        {title.slice(0, idx)}
        <span className="text-[#C89B3C] italic">&apos;26</span>
        {title.slice(idx + 3)}
      </>
    );
  };

  return (
    <section
      id="top"
      ref={sectionRef}
      className="relative overflow-hidden bg-gradient-to-b from-[#F6EFF6]/70 via-[#FDF9F5] to-[#FDF9F5]"
    >
      {/* Subtle ambient blush-lavender & warm gold glow with slower parallax plane */}
      <div
        ref={glowRef}
        aria-hidden="true"
        className="pointer-events-none absolute -top-24 left-1/2 -translate-x-1/2 w-[880px] h-[380px] rounded-full bg-[radial-gradient(circle,rgba(200,155,60,0.16)_0%,rgba(91,35,88,0.08)_48%,transparent_76%)] will-change-transform"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute top-24 left-[7%] w-2.5 h-2.5 rounded-full bg-[#C89B3C]/45 animate-float-slow hidden md:block"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute top-20 right-[8%] w-3 h-3 rotate-45 border border-[#C89B3C]/65 animate-float-slower hidden md:block"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute bottom-20 right-[11%] w-2 h-2 rounded-full bg-[#5B2358]/30 animate-float-slow hidden md:block"
      />

      <div className="relative max-w-7xl mx-auto px-5 sm:px-8 lg:px-12 py-12 sm:py-16 lg:py-20">
        {/* Centered balanced headline & introduction with smooth scroll-linked parallax */}
        <div ref={contentRef} className="text-center max-w-3xl mx-auto will-change-transform">
          <div className="inline-flex items-center gap-3 text-xs tracking-[0.22em] uppercase text-[#C89B3C] font-medium">
            <span className="w-8 border-t border-[#C89B3C]" aria-hidden="true" />
            <span>Elizabeth&apos;s 18th Year · 2026</span>
            <span className="w-8 border-t border-[#C89B3C]" aria-hidden="true" />
          </div>

          <h1
            className="mt-3 font-editorial font-semibold text-[#5B2358] tracking-[-0.02em] leading-[1.03]"
            style={{ fontSize: 'clamp(2.9rem, 5.8vw, 5rem)', textWrap: 'balance' }}
          >
            {renderStyledTitle()}
          </h1>

          <p className="mt-4 text-[15px] sm:text-base text-[#2A1E24]/85 leading-[1.7] max-w-2xl mx-auto">
            {welcomeMessage}
          </p>

          <div className="mt-7 flex flex-wrap items-center justify-center gap-3 sm:gap-3.5">
            <button
              type="button"
              onClick={scrollToWishes}
              className="inline-flex items-center justify-center gap-2 px-7 py-3 text-sm font-medium bg-[#5B2358] text-[#FDF9F5] hover:bg-[#471A45] transition-all whitespace-nowrap shrink-0 cursor-pointer active:scale-[0.98] shadow-[0_8px_22px_rgba(91,35,88,0.2)]"
            >
              <span>Write a Birthday Wish</span>
              <ArrowDown className="w-4 h-4" aria-hidden="true" />
            </button>

            <a
              href={safeDriveUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center justify-center gap-1.5 px-6 py-3 text-sm font-medium border border-[#C89B3C] bg-[#FFFFFF] text-[#5B2358] hover:bg-[#F6EFF6] transition-colors whitespace-nowrap shrink-0"
            >
              <span>Access Elizabeth&apos;s Pictures</span>
              <ArrowUpRight className="w-4 h-4 text-[#C89B3C]" aria-hidden="true" />
            </a>

            <button
              type="button"
              onClick={onCelebrate}
              aria-label="Launch confetti celebration"
              className="inline-flex items-center justify-center gap-1.5 px-4 py-3 text-sm font-medium text-[#C89B3C] hover:text-[#5B2358] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Sparkles className="w-4 h-4" aria-hidden="true" />
              <span>Celebrate</span>
            </button>
          </div>
        </div>
      </div>

      {/* Deep Plum & Warm Gold celebration marquee ribbon driven by both drift & scroll velocity */}
      <div
        aria-hidden="true"
        className="border-y border-[#C89B3C]/50 bg-[#5B2358] text-[#FDF9F5] py-2.5 overflow-hidden select-none"
      >
        <div ref={marqueeOffsetRef} className="will-change-transform">
          <div className="animate-editorial-marquee">
            {[...RIBBON_ITEMS, ...RIBBON_ITEMS, ...RIBBON_ITEMS, ...RIBBON_ITEMS].map(
              (phrase, idx) => (
                <span
                  key={`${phrase}-${idx}`}
                  className="inline-flex items-center gap-7 px-7 font-editorial italic text-lg tracking-wide whitespace-nowrap"
                >
                  <span>{phrase}</span>
                  <span className="w-1.5 h-1.5 rotate-45 bg-[#C89B3C] inline-block" />
                </span>
              )
            )}
          </div>
        </div>
      </div>
    </section>
  );
}
