import { useEffect } from 'react';
import { keepPreviousData } from '@tanstack/react-query';
import {
  downloadCollateralStatisticsExcel,
  downloadNplStatisticsExcel,
  downloadPlatformUsageExcel,
  downloadSystemStatisticsExcel,
  downloadValueStatisticsExcel,
  getCollateralStatistics,
  getNplStatistics,
  getPlatformUsageStatistics,
  getSystemStatistics,
  getValueStatistics,
} from '@/api/statistics/statistics-api';
import type {
  CollateralStatisticsResponse,
  NplStatisticsResponse,
  PlatformUsageQuery,
  PlatformUsageResponse,
  StatisticsPeriodMeta,
  StatisticsPeriodQuery,
  SystemStatisticsResponse,
  ValueStatisticsResponse,
} from '@/api/statistics/statistics-api';
import { useApiDownload } from '@/hooks/use-api-action';
import { useApiQuery } from '@/hooks/use-api-query';
import { useLocaleStore } from '@/stores/locale-store';
import { useStatisticsFilterStore } from './statistics-filter-store';

// Data hooks for the 5 Statistics screens (VPA08010001–VPA08050001).
// All query keys include `locale` so switching VI/EN refetches server-localized labels immediately.

export const STATISTICS_KEYS = {
  all: ['statistics'] as const,
  system: (locale: string, query: StatisticsPeriodQuery) =>
    ['statistics', 'system', locale, query] as const,
  npl: (locale: string, query: StatisticsPeriodQuery) =>
    ['statistics', 'npl', locale, query] as const,
  collateral: (locale: string, query: StatisticsPeriodQuery) =>
    ['statistics', 'collateral', locale, query] as const,
  value: (locale: string, query: StatisticsPeriodQuery) =>
    ['statistics', 'value', locale, query] as const,
  platformUsage: (locale: string, query: PlatformUsageQuery) =>
    ['statistics', 'platform-usage', locale, query] as const,
};

export function useSystemStatistics(query: StatisticsPeriodQuery) {
  const locale = useLocaleStore((s) => s.locale);
  return useApiQuery<SystemStatisticsResponse>(
    STATISTICS_KEYS.system(locale, query),
    () => getSystemStatistics(query),
    { placeholderData: keepPreviousData },
  );
}

export function useDownloadSystemStatisticsExcel() {
  return useApiDownload(downloadSystemStatisticsExcel);
}

export function useNplStatistics(query: StatisticsPeriodQuery) {
  const locale = useLocaleStore((s) => s.locale);
  return useApiQuery<NplStatisticsResponse>(
    STATISTICS_KEYS.npl(locale, query),
    () => getNplStatistics(query),
    { placeholderData: keepPreviousData },
  );
}

export function useDownloadNplStatisticsExcel() {
  return useApiDownload(downloadNplStatisticsExcel);
}

export function useCollateralStatistics(query: StatisticsPeriodQuery) {
  const locale = useLocaleStore((s) => s.locale);
  return useApiQuery<CollateralStatisticsResponse>(
    STATISTICS_KEYS.collateral(locale, query),
    () => getCollateralStatistics(query),
    { placeholderData: keepPreviousData },
  );
}

export function useDownloadCollateralStatisticsExcel() {
  return useApiDownload(downloadCollateralStatisticsExcel);
}

export function useValueStatistics(query: StatisticsPeriodQuery) {
  const locale = useLocaleStore((s) => s.locale);
  return useApiQuery<ValueStatisticsResponse>(
    STATISTICS_KEYS.value(locale, query),
    () => getValueStatistics(query),
    { placeholderData: keepPreviousData },
  );
}

export function useDownloadValueStatisticsExcel() {
  return useApiDownload(downloadValueStatisticsExcel);
}

export function usePlatformUsageStatistics(query: PlatformUsageQuery) {
  const locale = useLocaleStore((s) => s.locale);
  return useApiQuery<PlatformUsageResponse>(
    STATISTICS_KEYS.platformUsage(locale, query),
    () => getPlatformUsageStatistics(query),
    { placeholderData: keepPreviousData },
  );
}

export function useDownloadPlatformUsageExcel() {
  return useApiDownload(downloadPlatformUsageExcel);
}

/**
 * Syncs the displayed period inputs when the backend clamps `fromDt`/`toDt`
 * to `dataStartDt` (e.g. default 6-month query when data starts more recently).
 */
export function useSyncStatisticsPeriod(period?: StatisticsPeriodMeta | null) {
  const fromDt = period?.fromDt;
  const toDt = period?.toDt;
  useEffect(() => {
    if (!fromDt || !toDt) return;
    const { draft, setDraft } = useStatisticsFilterStore.getState();
    if (draft.startDate !== fromDt || draft.endDate !== toDt) {
      setDraft({ ...draft, startDate: fromDt, endDate: toDt });
    }
  }, [fromDt, toDt]);
}
