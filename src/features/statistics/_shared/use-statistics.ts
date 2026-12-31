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
import type { PeriodFilter } from './statistics.types';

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
 * Period shown in the filter bar. The server may clamp `fromDt` / `toDt` (e.g. to the first day with data), and
 * each screen has its own first day, so the clamped period is only displayed: the shared filter keeps what was chosen.
 */
export function useDisplayedPeriod(period?: StatisticsPeriodMeta | null): PeriodFilter {
  const draft = useStatisticsFilterStore((s) => s.draft);
  const applied = useStatisticsFilterStore((s) => s.applied);
  const isEdited = draft.startDate !== applied.startDate || draft.endDate !== applied.endDate;
  if (isEdited || !period?.fromDt || !period.toDt) return draft;
  return { ...draft, startDate: period.fromDt, endDate: period.toDt };
}
