import { lazy } from 'react';

/**
 * Safe lazy import wrapper with automatic chunk load failure recovery.
 *
 * If a new deployment changes Vite asset hashes, a stale visitor session
 * trying to load an old chunk (ChunkLoadError / Failed to fetch dynamically imported module)
 * will catch the error, record a one-time reload key in sessionStorage, and reload once
 * to fetch the latest assets cleanly.
 */
export function lazyRetry(componentImport, key = 'chunk_reload') {
  return lazy(async () => {
    const pageKey = `${key}_${window.location.pathname}`;
    try {
      const module = await componentImport();
      // On successful import, clear the reload guard
      try {
        sessionStorage.removeItem(pageKey);
      } catch {}
      return module;
    } catch (error) {
      const isChunkError =
        error?.name === 'ChunkLoadError' ||
        /dynamically imported module|failed to fetch dynamically imported module|error loading dynamically imported module/i.test(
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
        // Return an unresolved promise to prevent crashing the React tree while the browser reloads
        return new Promise(() => {});
      }

      console.error('[lazyRetry] Failed to load module chunk:', error);
      throw error;
    }
  });
}
