import { useCallback, useSyncExternalStore } from 'react';

/** Breakpoints matching src/styles/_breakpoints.scss. */
export const MEDIA_TABLET = '(max-width: 1024px)';
export const MEDIA_MOBILE = '(max-width: 767px)';

/** True while the CSS media query matches; follows window resizes. */
export function useMediaQuery(query: string): boolean {
  const subscribe = useCallback(
    (onChange: () => void) => {
      const list = window.matchMedia(query);
      list.addEventListener('change', onChange);
      return () => list.removeEventListener('change', onChange);
    },
    [query],
  );
  return useSyncExternalStore(
    subscribe,
    () => window.matchMedia(query).matches,
    () => false,
  );
}
