import { useEffect, useRef } from 'react';
import { useTabContext } from '@/contexts/tab-context';
import { useTabStore } from '@/stores/tab-store';

export const HOME_FILTER_NONCE_KEY = '_homeFilterNonce';

/**
 * Consumes pre-filter parameters handed off from Admin Home My Pending Tasks (VPA01000001).
 * Mirrors `useDetailHandoff`: applies once per click and clears `tab.params` so reloading
 * persisted tabs does not re-apply stale filter conditions.
 */
export function useHomeFilterHandoff(onApply: (params: Record<string, unknown>) => void): void {
  const tab = useTabContext()?.tab;
  const tabKey = tab?.key;
  const params = tab?.params;
  const nonce = params?.[HOME_FILTER_NONCE_KEY];

  const onApplyRef = useRef(onApply);
  const lastNonceRef = useRef<unknown>(null);

  useEffect(() => {
    onApplyRef.current = onApply;
  });

  useEffect(() => {
    if (!params || !nonce || nonce === lastNonceRef.current) return;
    lastNonceRef.current = nonce;
    onApplyRef.current(params);

    if (!tabKey) return;
    useTabStore.setState((state) => ({
      tabs: state.tabs.map((t) => (t.key === tabKey ? { ...t, params: undefined } : t)),
    }));
  }, [tabKey, params, nonce]);
}
