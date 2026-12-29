import { getDashboardHome } from '@/api/dashboard/dashboard-api';
import { useApiQuery } from '@/hooks/use-api-query';
import { useLocaleStore } from '@/stores/locale-store';

export const DASHBOARD_KEYS = {
  all: ['dashboard'] as const,
  home: (locale: string) => ['dashboard', 'home', locale] as const,
};

/**
 * Fetches Admin Home data (VPA01000001) scoped by locale so switching VI/EN
 * immediately refetches server-localized card names, items, and pending tasks.
 */
export function useDashboardHome() {
  const locale = useLocaleStore((s) => s.locale);
  return useApiQuery(DASHBOARD_KEYS.home(locale), getDashboardHome, {
    refetchOnWindowFocus: false,
    refetchOnReconnect: false,
    refetchInterval: false,
    staleTime: 0,
  });
}
