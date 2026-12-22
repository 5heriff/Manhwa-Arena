const preloadedUrls = new Set<string>();
const inFlightLoads = new Map<string, Promise<void>>();

const DEFAULT_TIMEOUT_MS = 5000;

export function isImagePreloaded(url: string): boolean {
  return preloadedUrls.has(url);
}

/**
 * پیش‌بارگذاری و decode یک تصویر با timeout امن ۵ ثانیه‌ای و کش داخلی.
 * اگر تصویر خراب باشد یا بیش از حد طول بکشد، بدون خطا resolve می‌شود تا اپ گیر نکند.
 */
export function preloadImage(url: string, timeoutMs = DEFAULT_TIMEOUT_MS): Promise<void> {
  if (!url) return Promise.resolve();
  if (preloadedUrls.has(url)) return Promise.resolve();

  const existing = inFlightLoads.get(url);
  if (existing) return existing;

  const task = new Promise<void>((resolve) => {
    let settled = false;
    const finish = (markLoaded: boolean) => {
      if (settled) return;
      settled = true;
      window.clearTimeout(timerId);
      inFlightLoads.delete(url);
      if (markLoaded) {
        preloadedUrls.add(url);
      }
      resolve();
    };

    const timerId = window.setTimeout(() => {
      finish(false);
    }, timeoutMs);

    const img = new Image();
    img.decoding = 'async';

    img.onload = () => {
      if (typeof img.decode === 'function') {
        img
          .decode()
          .then(() => finish(true))
          .catch(() => finish(true));
      } else {
        finish(true);
      }
    };

    img.onerror = () => {
      finish(false);
    };

    img.src = url;
    if (img.complete) {
      if (img.naturalWidth > 0) {
        finish(true);
      } else {
        finish(false);
      }
    }
  });

  inFlightLoads.set(url, task);
  return task;
}

/**
 * پیش‌بارگذاری دسته‌ای تصاویر همراه با گزارش پیشرفت (loaded, total).
 */
export async function preloadImages(
  urls: string[],
  onProgress?: (loaded: number, total: number) => void,
  timeoutMs = DEFAULT_TIMEOUT_MS,
): Promise<void> {
  const uniqueUrls = Array.from(new Set(urls.filter((u): u is string => Boolean(u && u.trim()))));
  const total = uniqueUrls.length;

  if (total === 0) {
    onProgress?.(0, 0);
    return;
  }

  let loaded = 0;
  onProgress?.(0, total);

  await Promise.all(
    uniqueUrls.map(async (url) => {
      try {
        await preloadImage(url, timeoutMs);
      } finally {
        loaded += 1;
        onProgress?.(loaded, total);
      }
    }),
  );
}

const BG_PRELOAD_CONCURRENCY = 3;

/**
 * اجرای پیش‌بارگذاری پس‌زمینه با هم‌زمانی محدود (۳ درخواست) تا پهنای باند لابی اشغال نشود.
 */
export function preloadImagesInBackground(urls: string[]): () => void {
  const uniqueUrls = Array.from(new Set(urls.filter((u) => u && !preloadedUrls.has(u))));
  if (uniqueUrls.length === 0) return () => {};

  let cancelled = false;
  let idleId: number | null = null;
  let timerId: number | null = null;

  const start = () => {
    if (cancelled) return;
    let nextIndex = 0;
    const worker = async () => {
      while (!cancelled && nextIndex < uniqueUrls.length) {
        const url = uniqueUrls[nextIndex++];
        if (!url || preloadedUrls.has(url)) continue;
        await preloadImage(url);
      }
    };
    const count = Math.min(BG_PRELOAD_CONCURRENCY, uniqueUrls.length);
    for (let i = 0; i < count; i++) {
      void worker();
    }
  };

  const win = typeof window !== 'undefined'
    ? (window as Window & {
        requestIdleCallback?: (cb: () => void, opts?: { timeout: number }) => number;
        cancelIdleCallback?: (id: number) => void;
      })
    : null;

  if (!win) return () => {};

  if (typeof win.requestIdleCallback === 'function') {
    idleId = win.requestIdleCallback(start, { timeout: 1200 });
  } else {
    timerId = win.setTimeout(start, 500);
  }

  return () => {
    cancelled = true;
    if (idleId !== null && typeof win.cancelIdleCallback === 'function') {
      win.cancelIdleCallback(idleId);
    }
    if (timerId !== null) {
      win.clearTimeout(timerId);
    }
  };
}
