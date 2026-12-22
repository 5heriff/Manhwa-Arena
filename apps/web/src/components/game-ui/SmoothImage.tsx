import { useEffect, useRef, useState, type CSSProperties, type ReactNode } from 'react';
import { isImagePreloaded } from '../../utils/assetPreloader';

export interface SmoothImageProps {
  src: string;
  alt: string;
  className?: string;
  wrapperClassName?: string;
  style?: CSSProperties;
  fallback?: ReactNode;
  overlay?: ReactNode;
  draggable?: boolean;
  loading?: 'eager' | 'lazy';
  onLoadChange?: (loaded: boolean) => void;
}

const failedUrls = new Set<string>();
const loadedUrls = new Set<string>();

export function SmoothImage({
  src,
  alt,
  className = '',
  wrapperClassName = '',
  style,
  fallback,
  overlay,
  draggable = false,
  loading = 'lazy',
  onLoadChange,
}: SmoothImageProps) {
  const imgRef = useRef<HTMLImageElement | null>(null);
  const [status, setStatus] = useState<'loading' | 'loaded' | 'error'>(() => {
    if (!src || failedUrls.has(src)) return 'error';
    if (loadedUrls.has(src) || isImagePreloaded(src)) return 'loaded';
    return 'loading';
  });

  useEffect(() => {
    if (!src || failedUrls.has(src)) {
      setStatus('error');
      onLoadChange?.(false);
      return;
    }
    if (loadedUrls.has(src) || isImagePreloaded(src)) {
      loadedUrls.add(src);
      setStatus('loaded');
      onLoadChange?.(true);
      return;
    }

    setStatus('loading');
    onLoadChange?.(false);

    const el = imgRef.current;
    if (el && el.complete) {
      if (el.naturalWidth > 0) {
        loadedUrls.add(src);
        setStatus('loaded');
        onLoadChange?.(true);
      } else {
        failedUrls.add(src);
        setStatus('error');
        onLoadChange?.(false);
      }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [src]);

  const handleLoad = () => {
    loadedUrls.add(src);
    setStatus('loaded');
    onLoadChange?.(true);
  };

  const handleError = () => {
    failedUrls.add(src);
    loadedUrls.delete(src);
    setStatus('error');
    onLoadChange?.(false);
  };

  if (status === 'error') {
    return (
      <>
        {fallback ?? <div className="h-full w-full bg-[#10111d]" aria-hidden="true" />}
      </>
    );
  }

  const isLoaded = status === 'loaded';

  return (
    <span className={`relative block h-full w-full overflow-hidden ${wrapperClassName}`}>
      {!isLoaded && (
        <span
          aria-hidden="true"
          className="absolute inset-0 img-shimmer pointer-events-none"
        />
      )}
      <img
        ref={imgRef}
        src={src}
        alt={alt}
        style={style}
        draggable={draggable}
        loading={loading}
        decoding="async"
        onLoad={handleLoad}
        onError={handleError}
        className={[
          className,
          'transition-opacity duration-200 ease-out',
          isLoaded ? 'opacity-100' : 'opacity-0',
        ].join(' ')}
      />
      {isLoaded && overlay}
    </span>
  );
}
