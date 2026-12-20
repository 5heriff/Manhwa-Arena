import { useEffect, useRef, useState, type ReactNode } from 'react';

const failedAssetUrls = new Set<string>();
const loadedAssetUrls = new Set<string>();

export interface SmartImageProps {
  src: string;
  alt: string;
  fallback: ReactNode;
  className?: string;
  overlay?: ReactNode;
  draggable?: boolean;
  loading?: 'eager' | 'lazy';
  onLoadChange?: (loaded: boolean) => void;
}

export function SmartImage({
  src,
  alt,
  fallback,
  className = '',
  overlay,
  draggable = false,
  loading = 'eager',
  onLoadChange,
}: SmartImageProps) {
  const imgRef = useRef<HTMLImageElement | null>(null);
  const [status, setStatus] = useState<'loading' | 'loaded' | 'error'>(() => {
    if (!src || failedAssetUrls.has(src)) return 'error';
    if (loadedAssetUrls.has(src)) return 'loaded';
    return 'loading';
  });

  useEffect(() => {
    if (!src || failedAssetUrls.has(src)) {
      setStatus('error');
      onLoadChange?.(false);
      return;
    }

    if (loadedAssetUrls.has(src)) {
      setStatus('loaded');
      onLoadChange?.(true);
      return;
    }

    setStatus('loading');
    onLoadChange?.(false);

    const el = imgRef.current;
    if (el && el.complete) {
      if (el.naturalWidth > 0) {
        loadedAssetUrls.add(src);
        setStatus('loaded');
        onLoadChange?.(true);
      } else {
        failedAssetUrls.add(src);
        setStatus('error');
        onLoadChange?.(false);
      }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [src]);

  const handleLoad = () => {
    loadedAssetUrls.add(src);
    setStatus('loaded');
    onLoadChange?.(true);
  };

  const handleError = () => {
    failedAssetUrls.add(src);
    loadedAssetUrls.delete(src);
    setStatus('error');
    onLoadChange?.(false);
  };

  const isLoaded = status === 'loaded';
  const showImage = status !== 'error' && Boolean(src);

  return (
    <>
      {!isLoaded && fallback}
      {showImage && (
        <img
          ref={imgRef}
          src={src}
          alt={alt}
          draggable={draggable}
          loading={loading}
          decoding="async"
          onLoad={handleLoad}
          onError={handleError}
          className={[
            className,
            isLoaded
              ? 'opacity-100 transition-opacity duration-200'
              : 'opacity-0 pointer-events-none absolute inset-0 w-0 h-0',
          ].join(' ')}
        />
      )}
      {isLoaded && overlay}
    </>
  );
}
