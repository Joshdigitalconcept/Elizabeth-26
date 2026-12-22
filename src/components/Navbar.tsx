import { useState } from 'react';
import { Menu, Volume2, VolumeX, X } from 'lucide-react';

interface NavbarProps {
  title: string;
  isMuted: boolean;
  onToggleMute: () => void;
}

export function Navbar({ title, isMuted, onToggleMute }: NavbarProps) {
  const [mobileOpen, setMobileOpen] = useState(false);

  const scrollToSection = (id: string) => {
    setMobileOpen(false);
    const el = document.getElementById(id);
    if (el) {
      el.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  };

  // Highlight the "'26" year accent in Warm Gold when present.
  const renderTitle = () => {
    const idx = title.indexOf("'26");
    if (idx === -1) return title;
    return (
      <>
        {title.slice(0, idx)}
        <span className="text-[#C89B3C]">&apos;26</span>
        {title.slice(idx + 3)}
      </>
    );
  };

  return (
    <header className="fixed top-0 left-0 right-0 z-50 bg-[#FDF9F5]/95 backdrop-blur-sm border-b border-[#E6DCE6] shadow-[0_2px_14px_rgba(91,35,88,0.05)]">
      <div className="max-w-7xl mx-auto px-5 sm:px-8 lg:px-12 h-14 sm:h-16 flex items-center justify-between gap-8">
        {/* Zone 1: Single text element wordmark */}
        <a
          href="#top"
          onClick={(e) => {
            e.preventDefault();
            window.scrollTo({ top: 0, behavior: 'smooth' });
          }}
          className="font-editorial text-xl sm:text-2xl font-semibold tracking-tight text-[#5B2358] whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#5B2358] focus-visible:ring-offset-2 focus-visible:ring-offset-[#FDF9F5]"
        >
          {renderTitle()}
        </a>

        {/* Zone 2: Clean single-line text navigation links */}
        <nav
          aria-label="Primary navigation"
          className="hidden md:flex items-center gap-7 text-sm text-[#6E5B65]"
        >
          {[
            { label: 'Gallery', id: 'gallery' },
            { label: 'Make a Wish', id: 'cake' },
            { label: 'Wishes', id: 'wishes' },
            { label: 'Send a Gift', id: 'gift' },
            { label: 'Confirm Gift', id: 'confirm-gift' },
          ].map((item) => (
            <a
              key={item.id}
              href={`#${item.id}`}
              onClick={(e) => {
                e.preventDefault();
                scrollToSection(item.id);
              }}
              className="hover:text-[#5B2358] transition-colors whitespace-nowrap shrink-0 underline-offset-4 hover:underline"
            >
              {item.label}
            </a>
          ))}
        </nav>

        {/* Zone 3: Mute toggle + primary action */}
        <div className="flex items-center gap-2 sm:gap-3 shrink-0">
          <button
            type="button"
            onClick={onToggleMute}
            aria-label={isMuted ? 'Unmute background music' : 'Mute background music'}
            aria-pressed={isMuted}
            title={isMuted ? 'Unmute music' : 'Mute music'}
            className={`inline-flex items-center justify-center w-9 h-9 border transition-colors cursor-pointer shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#5B2358] focus-visible:ring-offset-2 focus-visible:ring-offset-[#FDF9F5] ${
              isMuted
                ? 'border-[#E6DCE6] bg-[#F6EFF6] text-[#6E5B65] hover:text-[#5B2358]'
                : 'border-[#C89B3C]/60 bg-[#FFFFFF] text-[#5B2358] hover:bg-[#F6EFF6]'
            }`}
          >
            {isMuted ? (
              <VolumeX className="w-4 h-4" aria-hidden="true" />
            ) : (
              <Volume2 className="w-4 h-4" aria-hidden="true" />
            )}
          </button>

          <button
            type="button"
            onClick={() => scrollToSection('wishes')}
            className="hidden sm:inline-flex items-center justify-center px-5 py-2 text-xs font-medium tracking-wide bg-[#5B2358] text-[#FDF9F5] hover:bg-[#471A45] transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#5B2358] focus-visible:ring-offset-2 focus-visible:ring-offset-[#FDF9F5]"
          >
            Leave a Wish
          </button>

          <button
            type="button"
            onClick={() => setMobileOpen((prev) => !prev)}
            aria-label={mobileOpen ? 'Close navigation menu' : 'Open navigation menu'}
            aria-expanded={mobileOpen}
            className="md:hidden inline-flex items-center justify-center w-10 h-10 text-[#5B2358] hover:bg-[#F6EFF6] transition-colors cursor-pointer"
          >
            {mobileOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
          </button>
        </div>
      </div>

      {mobileOpen && (
        <nav
          aria-label="Mobile navigation"
          className="md:hidden border-t border-[#E6DCE6] bg-[#FDF9F5] px-5 py-3 flex flex-col gap-0.5"
        >
          {[
            { label: 'Gallery', id: 'gallery' },
            { label: 'Make a Wish', id: 'cake' },
            { label: 'Wishes', id: 'wishes' },
            { label: 'Send a Gift', id: 'gift' },
            { label: 'Confirm Gift', id: 'confirm-gift' },
          ].map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => scrollToSection(item.id)}
              className="w-full text-left py-2.5 text-sm font-medium text-[#2A1E24] border-b border-[#E6DCE6]/60 last:border-b-0 cursor-pointer"
            >
              {item.label}
            </button>
          ))}
          <button
            type="button"
            onClick={() => scrollToSection('wishes')}
            className="mt-2.5 w-full py-2.5 text-sm font-medium bg-[#5B2358] text-[#FDF9F5] text-center cursor-pointer"
          >
            Leave a Wish
          </button>
        </nav>
      )}
    </header>
  );
}
