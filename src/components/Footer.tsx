import { isSafeHttpsDriveUrl } from '../shared/validation';

interface FooterProps {
  title: string;
  driveGalleryUrl: string;
}

export function Footer({ title, driveGalleryUrl }: FooterProps) {
  const safeDriveUrl =
    isSafeHttpsDriveUrl(driveGalleryUrl) && driveGalleryUrl
      ? driveGalleryUrl
      : 'https://drive.google.com';

  const renderTitle = () => {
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
    <footer className="border-t border-[#C89B3C]/60 bg-[#5B2358] text-[#FDF9F5] py-10 sm:py-12">
      <div className="max-w-7xl mx-auto px-5 sm:px-8 lg:px-12 text-center">
        <p className="font-editorial text-3xl sm:text-4xl font-semibold text-[#FDF9F5]">
          {renderTitle()}
        </p>
        <div className="mt-3 w-12 border-t border-[#C89B3C] mx-auto" aria-hidden="true" />
        <p className="mt-3.5 text-sm text-[#FDF9F5]/85 max-w-lg mx-auto leading-relaxed">
          Thank you for celebrating Elizabeth and leaving words she will cherish
          for years to come.
        </p>

        <div className="mt-5 flex flex-wrap items-center justify-center gap-6 text-xs text-[#E8CD82]">
          <a
            href={safeDriveUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="hover:text-white transition-colors underline-offset-4 hover:underline whitespace-nowrap"
          >
            Access Elizabeth&apos;s Pictures
          </a>
        </div>

        <p className="mt-5 text-xs text-[#FDF9F5]/65">
          Created with love from{' '}
          <a
            href="https://gentlesoul.dev"
            target="_blank"
            rel="noopener noreferrer"
            className="text-[#FDF9F5]/90 underline decoration-dotted decoration-white/80 underline-offset-4 hover:text-white hover:decoration-white transition-colors"
          >
            gentlesoul.dev
          </a>{' '}
          <span aria-hidden="true">❤️</span> · 2026
        </p>
      </div>
    </footer>
  );
}
