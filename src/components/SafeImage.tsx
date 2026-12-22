import { useEffect, useRef, useState } from 'react';

interface SafeImageProps {
  src: string;
  alt: string;
  className?: string;
  containerClassName?: string;
  loading?: 'eager' | 'lazy';
  isLoading?: boolean;
}

export function BlurredImagePlaceholder({
  label,
  className = '',
}: {
  label?: string;
  className?: string;
}) {
  return (
    <div
      className={`relative overflow-hidden blur-placeholder-surface blur-placeholder-sheen ${className}`}
      role="status"
      aria-label={label || 'Loading photograph'}
    >
      {/* Soft blurred portrait silhouette forms so loading feels airy and editorial */}
      <div
        aria-hidden="true"
        className="absolute inset-0 flex flex-col items-center justify-center opacity-55 blur-2xl scale-110 pointer-events-none"
      >
        <div className="w-[36%] aspect-square rounded-full bg-[#5B2358]/30 -translate-y-4" />
        <div className="w-[58%] h-[38%] rounded-t-full bg-[#C89B3C]/28 -mt-2" />
      </div>
      <div
        aria-hidden="true"
        className="absolute -top-10 -left-10 w-36 h-36 rounded-full bg-[#FFFFFF]/45 blur-3xl pointer-events-none"
      />
      <div
        aria-hidden="true"
        className="absolute -bottom-10 -right-10 w-40 h-40 rounded-full bg-[#5B2358]/18 blur-3xl pointer-events-none"
      />
    </div>
  );
}

export function SafeImage({
  src,
  alt,
  className = '',
  containerClassName = '',
  loading = 'lazy',
  isLoading = false,
}: SafeImageProps) {
  const imgRef = useRef<HTMLImageElement | null>(null);
  const [loaded, setLoaded] = useState(false);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    setFailed(false);
    if (!src) {
      setLoaded(false);
      return;
    }
    if (imgRef.current && imgRef.current.complete && imgRef.current.naturalWidth > 0) {
      setLoaded(true);
    } else {
      setLoaded(false);
    }
  }, [src]);

  if (isLoading || !src || failed) {
    return (
      <BlurredImagePlaceholder
        label={alt}
        className={containerClassName || 'w-full h-full'}
      />
    );
  }

  return (
    <div
      className={`relative overflow-hidden ${!loaded ? 'blur-placeholder-surface' : ''} ${containerClassName}`}
    >
      {!loaded && (
        <BlurredImagePlaceholder
          label={`Loading ${alt}`}
          className="absolute inset-0 w-full h-full z-10"
        />
      )}
      <img
        ref={imgRef}
        src={src}
        alt={alt}
        loading={loading}
        referrerPolicy="no-referrer"
        onLoad={() => setLoaded(true)}
        onError={() => setFailed(true)}
        className={`${className} transition-all duration-700 ease-out ${
          loaded ? 'opacity-100 blur-0 scale-100' : 'opacity-0 blur-xl scale-105'
        }`}
      />
    </div>
  );
}
