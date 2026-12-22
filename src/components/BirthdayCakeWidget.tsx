import { useState } from 'react';
import { Flame, RotateCcw, Sparkles } from 'lucide-react';

interface BirthdayCakeWidgetProps {
  onWishMade: () => void;
}

export function BirthdayCakeWidget({ onWishMade }: BirthdayCakeWidgetProps) {
  const [candlesLit, setCandlesLit] = useState(true);
  const [showBlessing, setShowBlessing] = useState(false);

  const handleBlowOut = () => {
    if (!candlesLit) return;
    setCandlesLit(false);
    setShowBlessing(true);
    onWishMade();
  };

  const handleRelight = () => {
    setCandlesLit(true);
    setShowBlessing(false);
  };

  return (
    <section className="max-w-5xl mx-auto px-5 sm:px-8 py-10 sm:py-14">
      <div className="relative overflow-hidden border border-[#C89B3C]/60 bg-gradient-to-b from-[#FFFFFF] via-[#F6EFF6] to-[#FFFFFF] px-6 py-8 sm:px-10 sm:py-10 text-center shadow-[0_12px_36px_rgba(91,35,88,0.06)]">
        <span
          aria-hidden="true"
          className="absolute top-3 left-3 w-4 h-4 border-t border-l border-[#C89B3C]"
        />
        <span
          aria-hidden="true"
          className="absolute top-3 right-3 w-4 h-4 border-t border-r border-[#C89B3C]"
        />
        <span
          aria-hidden="true"
          className="absolute bottom-3 left-3 w-4 h-4 border-b border-l border-[#C89B3C]"
        />
        <span
          aria-hidden="true"
          className="absolute bottom-3 right-3 w-4 h-4 border-b border-r border-[#C89B3C]"
        />

        <p className="text-xs tracking-[0.2em] uppercase text-[#C89B3C] font-medium">
          Make a Birthday Wish
        </p>

        <h2
          className="mt-2 font-editorial font-semibold text-[#5B2358] tracking-[-0.015em]"
          style={{ fontSize: 'clamp(1.9rem, 3.4vw, 2.75rem)' }}
        >
          Eighteen Candles for Elizabeth
        </h2>

        <p className="mt-2 text-sm text-[#2A1E24]/80 max-w-md mx-auto leading-relaxed">
          {candlesLit
            ? 'Close your eyes, think of something wonderful for Elizabeth, and tap to blow out the candles.'
            : 'May her 18th year overflow with peace, laughter, wisdom, and answered prayers.'}
        </p>

        {/* Illustrated Editorial 18th Birthday Cake SVG */}
        <div className="mt-5 flex justify-center">
          <button
            type="button"
            onClick={candlesLit ? handleBlowOut : handleRelight}
            aria-label={candlesLit ? 'Blow out the 18th birthday candles' : 'Relight the birthday candles'}
            className="group relative cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#5B2358] focus-visible:ring-offset-4"
          >
            <svg
              viewBox="0 0 280 205"
              className="w-[210px] sm:w-[245px] h-auto transition-transform duration-300 group-hover:scale-[1.03]"
              role="img"
              aria-label="18th birthday cake with candles"
            >
              {candlesLit && (
                <ellipse
                  cx="140"
                  cy="54"
                  rx="62"
                  ry="28"
                  fill="#E8C772"
                  opacity="0.34"
                  className="animate-candle-glow"
                />
              )}

              <g>
                <rect x="115" y="64" width="6" height="32" rx="2" fill="#F2E2B6" />
                <rect x="115" y="64" width="6" height="32" rx="2" fill="none" stroke="#C89B3C" strokeWidth="0.9" />
                <rect x="137" y="58" width="6" height="38" rx="2" fill="#FDF9F5" />
                <rect x="137" y="58" width="6" height="38" rx="2" fill="none" stroke="#C89B3C" strokeWidth="0.9" />
                <rect x="159" y="64" width="6" height="32" rx="2" fill="#F2E2B6" />
                <rect x="159" y="64" width="6" height="32" rx="2" fill="none" stroke="#C89B3C" strokeWidth="0.9" />

                <line x1="118" y1="64" x2="118" y2="57" stroke="#2A1E24" strokeWidth="1.5" strokeLinecap="round" />
                <line x1="140" y1="58" x2="140" y2="51" stroke="#2A1E24" strokeWidth="1.5" strokeLinecap="round" />
                <line x1="162" y1="64" x2="162" y2="57" stroke="#2A1E24" strokeWidth="1.5" strokeLinecap="round" />

                {candlesLit ? (
                  <>
                    <g className="animate-flame-1" style={{ transformOrigin: '118px 56px' }}>
                      <path d="M118 40 C123 47 123 53 118 56 C113 53 113 47 118 40Z" fill="#D98B2B" />
                      <path d="M118 46 C120.5 50 120.5 53 118 55 C115.5 53 115.5 50 118 46Z" fill="#FFF3C4" />
                    </g>
                    <g className="animate-flame-2" style={{ transformOrigin: '140px 50px' }}>
                      <path d="M140 32 C145.5 40 145.5 47 140 50 C134.5 47 134.5 40 140 32Z" fill="#D98B2B" />
                      <path d="M140 39 C142.8 43.5 142.8 47 140 49 C137.2 47 137.2 43.5 140 39Z" fill="#FFF3C4" />
                    </g>
                    <g className="animate-flame-3" style={{ transformOrigin: '162px 56px' }}>
                      <path d="M162 40 C167 47 167 53 162 56 C157 53 157 47 162 40Z" fill="#D98B2B" />
                      <path d="M162 46 C164.5 50 164.5 53 162 55 C159.5 53 159.5 50 162 46Z" fill="#FFF3C4" />
                    </g>
                  </>
                ) : (
                  <>
                    <path
                      d="M118 56 Q113 46 120 38 Q123 33 117 26"
                      fill="none"
                      stroke="#6E5B65"
                      strokeWidth="1.6"
                      strokeLinecap="round"
                      className="animate-smoke-rise"
                    />
                    <path
                      d="M140 50 Q146 39 138 31 Q135 25 142 18"
                      fill="none"
                      stroke="#6E5B65"
                      strokeWidth="1.6"
                      strokeLinecap="round"
                      className="animate-smoke-rise"
                    />
                    <path
                      d="M162 56 Q158 46 164 38 Q167 33 161 27"
                      fill="none"
                      stroke="#6E5B65"
                      strokeWidth="1.6"
                      strokeLinecap="round"
                      className="animate-smoke-rise"
                    />
                  </>
                )}
              </g>

              {/* Top tier */}
              <rect x="78" y="96" width="124" height="44" rx="8" fill="#FFFFFF" stroke="#C89B3C" strokeWidth="1.3" />
              <path
                d="M78 106 Q93 120 108 108 Q124 121 140 109 Q156 122 172 108 Q187 120 202 106 L202 98 C202 96 198 94 194 94 L86 94 C82 94 78 96 78 98 Z"
                fill="#5B2358"
                opacity="0.16"
              />
              <text
                x="140"
                y="130"
                textAnchor="middle"
                fill="#5B2358"
                style={{ fontFamily: 'Cormorant Garamond, Georgia, serif', fontSize: '22px', fontWeight: 700 }}
              >
                18
              </text>

              {/* Bottom tier */}
              <rect x="52" y="138" width="176" height="40" rx="8" fill="#F6EFF6" stroke="#C89B3C" strokeWidth="1.3" />
              <path
                d="M52 147 Q72 161 92 149 Q114 162 140 149 Q166 162 188 149 Q208 161 228 147 L228 141 C228 139 224 137 220 137 L60 137 C56 137 52 139 52 141 Z"
                fill="#5B2358"
                opacity="0.12"
              />
              {[72, 92, 112, 140, 168, 188, 208].map((x) => (
                <circle key={x} cx={x} cy="166" r="2.8" fill="#C89B3C" />
              ))}

              {/* Stand */}
              <ellipse cx="140" cy="180" rx="108" ry="8" fill="#EDE4EE" stroke="#C89B3C" strokeWidth="1.1" />
              <path d="M114 187 L166 187 L174 199 L106 199 Z" fill="#F6EFF6" stroke="#C89B3C" strokeWidth="1.1" />
              <line x1="94" y1="200" x2="186" y2="200" stroke="#C89B3C" strokeWidth="1.5" strokeLinecap="round" />
            </svg>
          </button>
        </div>

        <div className="mt-4 flex flex-col items-center gap-3">
          {candlesLit ? (
            <button
              type="button"
              onClick={handleBlowOut}
              className="inline-flex items-center gap-2 px-7 py-3 text-sm font-medium bg-[#5B2358] text-[#FDF9F5] hover:bg-[#471A45] transition-all cursor-pointer active:scale-[0.98]"
            >
              <Flame className="w-4 h-4 text-[#F3D695]" aria-hidden="true" />
              <span>Blow Out the Candles</span>
            </button>
          ) : (
            <div className="flex flex-col items-center gap-3">
              {showBlessing && (
                <p className="font-editorial italic text-xl sm:text-2xl text-[#5B2358] animate-fade-up">
                  &ldquo;Happy 18th Birthday, Elizabeth — Legal and Blessed!&rdquo;
                </p>
              )}
              <div className="flex flex-wrap items-center justify-center gap-3">
                <button
                  type="button"
                  onClick={onWishMade}
                  className="inline-flex items-center gap-2 px-6 py-2.5 text-xs font-medium bg-[#5B2358] text-[#FDF9F5] hover:bg-[#471A45] transition-colors cursor-pointer"
                >
                  <Sparkles className="w-3.5 h-3.5 text-[#F3D695]" aria-hidden="true" />
                  <span>More Confetti</span>
                </button>
                <button
                  type="button"
                  onClick={handleRelight}
                  className="inline-flex items-center gap-2 px-6 py-2.5 text-xs font-medium border border-[#C89B3C] bg-[#FFFFFF] text-[#5B2358] hover:bg-[#F6EFF6] transition-colors cursor-pointer"
                >
                  <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Relight Candles</span>
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </section>
  );
}
