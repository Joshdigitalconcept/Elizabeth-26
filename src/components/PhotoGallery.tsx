import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ChevronLeft,
  ChevronRight,
  Download,
  ExternalLink,
  Pause,
  Play,
  X,
} from 'lucide-react';
import { getDownloadFilename, getDownloadHref } from '../lib/editorialImages';
import type { GalleryItemData } from '../shared/validation';
import { BlurredImagePlaceholder, SafeImage } from './SafeImage';
import { isSafeHttpsDriveUrl } from '../shared/validation';

interface PhotoGalleryProps {
  items: GalleryItemData[];
  driveGalleryUrl: string;
  loading?: boolean;
}

export function PhotoGallery({ items, driveGalleryUrl, loading = false }: PhotoGalleryProps) {
  const trackRef = useRef<HTMLDivElement | null>(null);
  const offsetRef = useRef<number>(0);
  const singleSetWidthRef = useRef<number>(0);
  const draggingRef = useRef<boolean>(false);
  const dragAxisRef = useRef<'none' | 'x' | 'y'>('none');
  const dragStartXRef = useRef<number>(0);
  const dragStartYRef = useRef<number>(0);
  const dragStartOffsetRef = useRef<number>(0);
  const dragMovedRef = useRef<number>(0);
  const lastMoveXRef = useRef<number>(0);
  const lastMoveTimeRef = useRef<number>(0);
  const velocityRef = useRef<number>(0);
  const momentumRafRef = useRef<number>(0);
  const suppressClickRef = useRef<boolean>(false);

  const [userPaused, setUserPaused] = useState(false);
  const [hoverPaused, setHoverPaused] = useState(false);
  const [focusPaused, setFocusPaused] = useState(false);
  const [lightboxIndex, setLightboxIndex] = useState<number | null>(null);
  const [prefersReducedMotion, setPrefersReducedMotion] = useState(false);

  const safeDriveUrl =
    isSafeHttpsDriveUrl(driveGalleryUrl) && driveGalleryUrl
      ? driveGalleryUrl
      : 'https://drive.google.com';

  const loopedItems = useMemo(() => {
    if (items.length === 0) return [];
    return [...items, ...items];
  }, [items]);

  const isPaused =
    userPaused || hoverPaused || focusPaused || lightboxIndex !== null || prefersReducedMotion;

  useEffect(() => {
    if (typeof window === 'undefined' || !window.matchMedia) return;
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
    setPrefersReducedMotion(mq.matches);
    const handler = (event: MediaQueryListEvent) => setPrefersReducedMotion(event.matches);
    mq.addEventListener('change', handler);
    return () => mq.removeEventListener('change', handler);
  }, []);

  const measureSingleWidth = useCallback(() => {
    if (!trackRef.current) return;
    singleSetWidthRef.current = trackRef.current.scrollWidth / 2;
  }, []);

  useEffect(() => {
    measureSingleWidth();
    window.addEventListener('resize', measureSingleWidth);
    return () => window.removeEventListener('resize', measureSingleWidth);
  }, [items, measureSingleWidth]);

  useEffect(() => {
    if (items.length < 2) return;
    let frameId = 0;
    let lastTime = performance.now();

    const step = (now: number) => {
      const dt = Math.min(now - lastTime, 64);
      lastTime = now;

      if (!isPaused && !draggingRef.current && trackRef.current) {
        const halfWidth = singleSetWidthRef.current || trackRef.current.scrollWidth / 2;
        if (halfWidth > 0) {
          offsetRef.current += dt * 0.048;
          if (offsetRef.current >= halfWidth) {
            offsetRef.current -= halfWidth;
          }
          trackRef.current.style.transform = `translate3d(-${offsetRef.current}px, 0, 0)`;
        }
      }

      frameId = window.requestAnimationFrame(step);
    };

    frameId = window.requestAnimationFrame(step);
    return () => window.cancelAnimationFrame(frameId);
  }, [isPaused, items.length]);

  useEffect(() => {
    return () => {
      if (momentumRafRef.current) {
        window.cancelAnimationFrame(momentumRafRef.current);
      }
    };
  }, []);

  const applyWrappedOffset = (rawOffset: number) => {
    const track = trackRef.current;
    if (!track) return;
    const halfWidth = singleSetWidthRef.current || track.scrollWidth / 2;
    if (halfWidth <= 0) return;

    let next = rawOffset;
    while (next < 0) next += halfWidth;
    while (next >= halfWidth) next -= halfWidth;
    offsetRef.current = next;
    track.style.transform = `translate3d(-${next}px, 0, 0)`;
  };

  const stopMomentum = () => {
    if (momentumRafRef.current) {
      window.cancelAnimationFrame(momentumRafRef.current);
      momentumRafRef.current = 0;
    }
  };

  const startMomentum = () => {
    stopMomentum();
    let lastTime = performance.now();
    const tick = (now: number) => {
      const dt = Math.min(now - lastTime, 48);
      lastTime = now;
      velocityRef.current *= Math.pow(0.92, dt / 16.67);
      if (Math.abs(velocityRef.current) < 0.04) {
        velocityRef.current = 0;
        momentumRafRef.current = 0;
        return;
      }
      applyWrappedOffset(offsetRef.current - velocityRef.current * dt);
      momentumRafRef.current = window.requestAnimationFrame(tick);
    };
    momentumRafRef.current = window.requestAnimationFrame(tick);
  };

  const beginDrag = (clientX: number, clientY: number) => {
    if (items.length < 2) return;
    stopMomentum();
    if (trackRef.current) {
      trackRef.current.style.transition = '';
    }
    draggingRef.current = true;
    dragAxisRef.current = 'none';
    dragStartXRef.current = clientX;
    dragStartYRef.current = clientY;
    dragStartOffsetRef.current = offsetRef.current;
    dragMovedRef.current = 0;
    lastMoveXRef.current = clientX;
    lastMoveTimeRef.current = performance.now();
    velocityRef.current = 0;
    suppressClickRef.current = false;
  };

  const moveDrag = (clientX: number, clientY: number, isTouch: boolean) => {
    if (!draggingRef.current) return;
    const dx = clientX - dragStartXRef.current;
    const dy = clientY - dragStartYRef.current;

    if (dragAxisRef.current === 'none') {
      if (Math.abs(dx) < 8 && Math.abs(dy) < 8) return;
      if (isTouch && Math.abs(dy) >= Math.abs(dx)) {
        // Vertical scroll wins — release drag cleanly so the page scrolls naturally.
        dragAxisRef.current = 'y';
        draggingRef.current = false;
        return;
      }
      dragAxisRef.current = 'x';
      setUserPaused(true);
    }

    if (dragAxisRef.current !== 'x') return;

    dragMovedRef.current = Math.max(dragMovedRef.current, Math.abs(dx));
    if (dragMovedRef.current > 10) {
      suppressClickRef.current = true;
    }

    const now = performance.now();
    const dt = Math.max(1, now - lastMoveTimeRef.current);
    velocityRef.current = (clientX - lastMoveXRef.current) / dt;
    lastMoveXRef.current = clientX;
    lastMoveTimeRef.current = now;

    applyWrappedOffset(dragStartOffsetRef.current - dx);
  };

  const endDrag = () => {
    if (!draggingRef.current) return;
    draggingRef.current = false;
    if (dragAxisRef.current === 'x' && Math.abs(velocityRef.current) > 0.12) {
      startMomentum();
    }
    dragAxisRef.current = 'none';
    if (suppressClickRef.current) {
      window.setTimeout(() => {
        suppressClickRef.current = false;
      }, 120);
    }
  };

  const nudgeCarousel = (direction: 'prev' | 'next') => {
    setUserPaused(true);
    if (!trackRef.current) return;
    const halfWidth = singleSetWidthRef.current || trackRef.current.scrollWidth / 2;
    if (halfWidth <= 0) return;

    const delta = Math.min(Math.max(window.innerWidth * 0.48, 280), 460);
    offsetRef.current += direction === 'next' ? delta : -delta;

    while (offsetRef.current < 0) offsetRef.current += halfWidth;
    while (offsetRef.current >= halfWidth) offsetRef.current -= halfWidth;

    trackRef.current.style.transition = 'transform 420ms cubic-bezier(0.16, 1, 0.3, 1)';
    trackRef.current.style.transform = `translate3d(-${offsetRef.current}px, 0, 0)`;
    window.setTimeout(() => {
      if (trackRef.current) {
        trackRef.current.style.transition = '';
      }
    }, 440);
  };

  useEffect(() => {
    if (lightboxIndex === null) return;
    const handleKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setLightboxIndex(null);
      } else if (event.key === 'ArrowRight') {
        setLightboxIndex((prev) => (prev === null ? null : (prev + 1) % items.length));
      } else if (event.key === 'ArrowLeft') {
        setLightboxIndex((prev) =>
          prev === null ? null : (prev - 1 + items.length) % items.length
        );
      }
    };
    document.body.style.overflow = 'hidden';
    window.addEventListener('keydown', handleKey);
    return () => {
      document.body.style.overflow = '';
      window.removeEventListener('keydown', handleKey);
    };
  }, [lightboxIndex, items.length]);

  const activeLightboxItem = lightboxIndex !== null ? items[lightboxIndex] : null;

  return (
    <section id="gallery" className="scroll-mt-16 bg-[#F6EFF6]/65 py-10 sm:py-14 overflow-hidden">
      <div className="max-w-7xl mx-auto px-5 sm:px-8 lg:px-12">
        <div className="text-center max-w-2xl mx-auto pb-7">
          <p className="text-xs tracking-[0.2em] uppercase text-[#C89B3C] font-medium">
            Birthday Photo Gallery
          </p>
          <h2
            className="mt-2 font-editorial font-semibold text-[#5B2358] tracking-[-0.015em]"
            style={{ fontSize: 'clamp(2rem, 3.8vw, 3.1rem)' }}
          >
            Moments in Focus
          </h2>
          <p className="mt-2 text-sm text-[#2A1E24]/80 leading-relaxed">
            Tap any photograph to open it full-screen, or download your favourites directly.
          </p>

          <div className="mt-5 flex items-center justify-center gap-2.5">
            <button
              type="button"
              onClick={() => nudgeCarousel('prev')}
              aria-label="Previous photographs"
              className="inline-flex items-center justify-center w-10 h-10 border border-[#C89B3C]/60 bg-[#FFFFFF] text-[#5B2358] hover:bg-[#5B2358] hover:text-[#FDF9F5] transition-colors cursor-pointer"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={() => setUserPaused((prev) => !prev)}
              aria-label={userPaused ? 'Resume sliding gallery' : 'Pause sliding gallery'}
              aria-pressed={userPaused}
              className="inline-flex items-center justify-center gap-2 h-10 px-4 border border-[#C89B3C]/60 bg-[#FFFFFF] text-xs font-medium text-[#5B2358] hover:bg-[#5B2358] hover:text-[#FDF9F5] transition-colors cursor-pointer whitespace-nowrap shrink-0"
            >
              {userPaused ? (
                <>
                  <Play className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Resume Slideshow</span>
                </>
              ) : (
                <>
                  <Pause className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Pause Slideshow</span>
                </>
              )}
            </button>
            <button
              type="button"
              onClick={() => nudgeCarousel('next')}
              aria-label="Next photographs"
              className="inline-flex items-center justify-center w-10 h-10 border border-[#C89B3C]/60 bg-[#FFFFFF] text-[#5B2358] hover:bg-[#5B2358] hover:text-[#FDF9F5] transition-colors cursor-pointer"
            >
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>
        </div>
      </div>

      {loading && items.length === 0 ? (
        <div className="max-w-7xl mx-auto px-5 sm:px-8 grid grid-cols-1 sm:grid-cols-3 gap-6">
          {[0, 1, 2].map((i) => (
            <div
              key={i}
              className="bg-[#FFFFFF] border border-[#C89B3C]/45 p-3 shadow-[0_10px_28px_rgba(42,30,36,0.06)]"
            >
              <BlurredImagePlaceholder
                label="Loading birthday photograph"
                className="h-[290px] sm:h-[340px] w-full"
              />
              <div className="mt-2.5 pt-2 border-t border-[#E6DCE6] flex items-center justify-between gap-4">
                <div className="h-3.5 w-28 bg-[#E6DCE6]/80 blur-[1px]" />
                <div className="h-3 w-16 bg-[#E6DCE6]/80 blur-[1px]" />
              </div>
            </div>
          ))}
        </div>
      ) : items.length === 0 ? (
        <div className="max-w-7xl mx-auto px-5 sm:px-8">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-6">
            {[0, 1, 2].map((i) => (
              <div
                key={i}
                className="bg-[#FFFFFF] border border-[#C89B3C]/45 p-3 shadow-[0_10px_28px_rgba(42,30,36,0.06)]"
              >
                <BlurredImagePlaceholder
                  label="Photograph coming soon"
                  className="h-[260px] sm:h-[300px] w-full"
                />
              </div>
            ))}
          </div>
          <p className="mt-5 text-center text-sm text-[#6E5B65]">
            Photographs are being added soon. You can also browse them using the link below.
          </p>
        </div>
      ) : (
        <div
          className="relative w-full overflow-hidden py-1 touch-pan-y select-none cursor-grab active:cursor-grabbing"
          onMouseEnter={() => setHoverPaused(true)}
          onMouseLeave={() => {
            setHoverPaused(false);
            endDrag();
          }}
          onMouseDown={(e) => {
            if (e.button !== 0) return;
            beginDrag(e.clientX, e.clientY);
          }}
          onMouseMove={(e) => moveDrag(e.clientX, e.clientY, false)}
          onMouseUp={endDrag}
          onTouchStart={(e) => {
            const t = e.touches[0];
            if (t) beginDrag(t.clientX, t.clientY);
          }}
          onTouchMove={(e) => {
            const t = e.touches[0];
            if (t) moveDrag(t.clientX, t.clientY, true);
          }}
          onTouchEnd={endDrag}
          onTouchCancel={endDrag}
          onFocus={() => setFocusPaused(true)}
          onBlur={(e) => {
            if (!e.currentTarget.contains(e.relatedTarget as Node)) {
              setFocusPaused(false);
            }
          }}
        >
          <div
            ref={trackRef}
            className="flex items-start gap-6 pl-5 sm:pl-8 will-change-transform"
            style={{ width: 'max-content' }}
          >
            {loopedItems.map((item, idx) => {
              const realIndex = idx % items.length;
              const downloadHref = getDownloadHref(item.originalUrl || item.imageUrl, item.altText);
              const downloadName = getDownloadFilename(item.altText);

              return (
                <article
                  key={`${item.id}-${idx}`}
                  className="shrink-0 flex flex-col bg-[#FFFFFF] border border-[#C89B3C]/45 p-3 shadow-[0_10px_28px_rgba(42,30,36,0.06)] hover:shadow-[0_14px_36px_rgba(91,35,88,0.1)] transition-shadow"
                >
                  <button
                    type="button"
                    onClick={() => {
                      if (suppressClickRef.current) return;
                      setLightboxIndex(realIndex);
                    }}
                    aria-label={`View larger photograph: ${item.altText}`}
                    className="block overflow-hidden bg-[#F6EFF6] cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#5B2358]"
                  >
                    <SafeImage
                      src={item.imageUrl}
                      alt={item.altText}
                      loading="eager"
                      className="h-[290px] sm:h-[340px] lg:h-[380px] w-auto max-w-[82vw] sm:max-w-[520px] object-contain hover:scale-[1.025]"
                      containerClassName="h-[290px] sm:h-[340px] lg:h-[380px] min-w-[220px]"
                    />
                  </button>

                  <div className="mt-2.5 pt-2 border-t border-[#E6DCE6] flex items-center justify-between gap-4">
                    <p
                      className="font-editorial italic text-base text-[#2A1E24] truncate max-w-[230px]"
                      title={item.altText}
                    >
                      {item.altText}
                    </p>
                    <a
                      href={downloadHref}
                      download={downloadName}
                      onClick={(e) => e.stopPropagation()}
                      className="inline-flex items-center gap-1.5 text-xs font-medium text-[#5B2358] hover:text-[#C89B3C] hover:underline underline-offset-4 whitespace-nowrap shrink-0 py-1 px-1"
                    >
                      <Download className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>Download</span>
                    </a>
                  </div>
                </article>
              );
            })}
          </div>
        </div>
      )}

      <div className="max-w-7xl mx-auto px-5 sm:px-8 lg:px-12 mt-7 pt-5 border-t border-[#C89B3C]/40 flex flex-col sm:flex-row items-center justify-center gap-3 sm:gap-6 text-center">
        <p className="text-xs text-[#6E5B65] tabular-nums">
          {items.length} curated {items.length === 1 ? 'photograph' : 'photographs'} in slideshow
        </p>
        <span aria-hidden="true" className="hidden sm:inline text-[#C89B3C]">
          ·
        </span>
        <a
          href={safeDriveUrl}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex items-center gap-2 text-sm font-medium text-[#5B2358] hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0"
        >
          <span>Access Elizabeth&apos;s Pictures</span>
          <ExternalLink className="w-3.5 h-3.5 text-[#C89B3C]" aria-hidden="true" />
        </a>
      </div>

      {/* Fullscreen Lightbox */}
      {activeLightboxItem && lightboxIndex !== null && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={activeLightboxItem.altText}
          className="fixed inset-0 z-50 bg-[#2A1E24]/95 flex flex-col justify-between p-4 sm:p-8"
          onClick={() => setLightboxIndex(null)}
        >
          <div className="flex items-center justify-between text-[#FDF9F5]">
            <span className="text-xs tracking-[0.14em] uppercase text-[#C89B3C] tabular-nums">
              {lightboxIndex + 1} / {items.length}
            </span>
            <button
              type="button"
              onClick={() => setLightboxIndex(null)}
              aria-label="Close lightbox"
              className="inline-flex items-center justify-center w-11 h-11 text-[#FDF9F5] hover:bg-white/10 transition-colors cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          <div
            className="flex-1 flex items-center justify-center gap-3 sm:gap-8 min-h-0 my-4"
            onClick={(e) => e.stopPropagation()}
          >
            {items.length > 1 && (
              <button
                type="button"
                onClick={() =>
                  setLightboxIndex((lightboxIndex - 1 + items.length) % items.length)
                }
                aria-label="Previous photograph"
                className="hidden sm:inline-flex items-center justify-center w-11 h-11 text-[#FDF9F5]/80 hover:text-[#FDF9F5] hover:bg-white/10 transition-colors cursor-pointer shrink-0"
              >
                <ChevronLeft className="w-6 h-6" />
              </button>
            )}

            <img
              src={activeLightboxItem.originalUrl || activeLightboxItem.imageUrl}
              alt={activeLightboxItem.altText}
              referrerPolicy="no-referrer"
              className="max-h-[72vh] max-w-[90vw] sm:max-w-[76vw] w-auto h-auto object-contain"
            />

            {items.length > 1 && (
              <button
                type="button"
                onClick={() => setLightboxIndex((lightboxIndex + 1) % items.length)}
                aria-label="Next photograph"
                className="hidden sm:inline-flex items-center justify-center w-11 h-11 text-[#FDF9F5]/80 hover:text-[#FDF9F5] hover:bg-white/10 transition-colors cursor-pointer shrink-0"
              >
                <ChevronRight className="w-6 h-6" />
              </button>
            )}
          </div>

          <div
            className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-t border-white/15 pt-4 text-[#FDF9F5]"
            onClick={(e) => e.stopPropagation()}
          >
            <p className="font-editorial italic text-lg sm:text-xl text-[#FDF9F5]/90">
              {activeLightboxItem.altText}
            </p>
            <div className="flex items-center gap-3 shrink-0">
              {items.length > 1 && (
                <div className="flex sm:hidden items-center gap-2">
                  <button
                    type="button"
                    onClick={() =>
                      setLightboxIndex((lightboxIndex - 1 + items.length) % items.length)
                    }
                    aria-label="Previous photograph"
                    className="inline-flex items-center justify-center w-10 h-10 border border-white/25 text-[#FDF9F5]"
                  >
                    <ChevronLeft className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => setLightboxIndex((lightboxIndex + 1) % items.length)}
                    aria-label="Next photograph"
                    className="inline-flex items-center justify-center w-10 h-10 border border-white/25 text-[#FDF9F5]"
                  >
                    <ChevronRight className="w-4 h-4" />
                  </button>
                </div>
              )}
              <a
                href={getDownloadHref(
                  activeLightboxItem.originalUrl || activeLightboxItem.imageUrl,
                  activeLightboxItem.altText
                )}
                download={getDownloadFilename(activeLightboxItem.altText)}
                className="inline-flex items-center gap-2 px-5 py-2.5 text-xs font-medium bg-[#C89B3C] text-[#2A1E24] hover:bg-[#DFB659] transition-colors whitespace-nowrap shrink-0"
              >
                <Download className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Download Original</span>
              </a>
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
