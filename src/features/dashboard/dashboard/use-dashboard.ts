import { getDashboardHome } from '@/api/dashboard/dashboard-api';
import { useApiQuery } from '@/hooks/use-api-query';

export const DASHBOARD_KEYS = {
  all: ['dashboard'] as const,
  home: () => ['dashboard', 'home'] as const,
};

/**
 * Fetches Admin Home data (VPA01000001).
 * Per Policy 9.1 ("Retrieved when the screen opens, no automatic refresh"),
 * window-focus and interval refetches are explicitly disabled.
 */
export function useDashboardHome() {
  return useApiQuery(DASHBOARD_KEYS.home(), getDashboardHome, {
    refetchOnWindowFocus: false,
    refetchOnReconnect: false,
    refetchInterval: false,
    staleTime: Infinity,
  });
}
