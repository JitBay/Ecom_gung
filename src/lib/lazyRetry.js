import { lazy } from 'react';

/**
 * Safe lazy import wrapper with retry + one-time reload recovery.
 *
 * 1. Tries dynamic import.
 * 2. On failure, retries once after 300ms (handles transient mobile/WebView hiccups).
 * 3. If it still fails with a chunk error after a new deploy, reloads the page once
 *    (guarded via sessionStorage so it can never loop).
 */
export function lazyRetry(componentImport, key = 'chunk_reload') {
  return lazy(async () => {
    const pathname = typeof window !== 'undefined' ? window.location.pathname : '';
    const pageKey = `${key}_${pathname}`;

    const attempt = async () => {
      try {
        return await componentImport();
      } catch (firstError) {
        // Retry once after a short delay before giving up or reloading
        await new Promise((r) => setTimeout(r, 300));
        return await componentImport().catch(() => {
          throw firstError;
        });
      }
    };

    try {
      const module = await attempt();
      try {
        sessionStorage.removeItem(pageKey);
      } catch {}
      return module;
    } catch (error) {
      const isChunkError =
        error?.name === 'ChunkLoadError' ||
        /dynamically imported module|failed to fetch dynamically imported module|error loading dynamically imported module|loading chunk/i.test(
          error?.message || ''
        );

      let hasReloaded = false;
      try {
        hasReloaded = Boolean(sessionStorage.getItem(pageKey));
      } catch {}

      if (isChunkError && !hasReloaded && typeof window !== 'undefined') {
        try {
          sessionStorage.setItem(pageKey, '1');
        } catch {}
        window.location.reload();
        return new Promise(() => {});
      }

      console.error('[lazyRetry] Failed to load module chunk:', error?.message || error);
      throw error;
    }
  });
}
