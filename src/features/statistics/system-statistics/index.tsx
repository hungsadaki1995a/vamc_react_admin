import { useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import type { SystemStatusItemDto } from '@/api/statistics/statistics-api';
import LoadingSpinner from '@/components/common/loading/LoadingSpinner';
import StatsFilterBar from '../_shared/StatsFilterBar';
import StatsLoadError from '../_shared/StatsLoadError';
import StatsPageHeader from '../_shared/StatsPageHeader';
import StatsTable from '../_shared/StatsTable';
import SingleLineChart from '../_shared/charts/SingleLineChart';
import StackedBarChart from '../_shared/charts/StackedBarChart';
import { useStatisticsFilterStore } from '../_shared/statistics-filter-store';
import type { StackedBarPoint, StatsTableColumn } from '../_shared/statistics.types';
import {
  chartUnitToGranularity,
  formatNumber,
  formatSeriesPeriod,
  resolveGranularity,
} from '../_shared/statistics-utils';
import {
  useDisplayedPeriod,
  useDownloadSystemStatisticsExcel,
  useSystemStatistics,
} from '../_shared/use-statistics';
import styles from '../_shared/statistics.module.scss';

/** System Statistics - List (VPA08010001). */
export default function SystemStatisticsPage() {
  const { t } = useTranslation();
  const applied = useStatisticsFilterStore((s) => s.applied);
  const setDraft = useStatisticsFilterStore((s) => s.setDraft);
  const applySearch = useStatisticsFilterStore((s) => s.applySearch);

  const query = useMemo(
    () => ({ fromDt: applied.startDate, toDt: applied.endDate }),
    [applied.startDate, applied.endDate],
  );
  const { data, error, isError, isFetching, isPlaceholderData, refetch } =
    useSystemStatistics(query);
  const downloadExcel = useDownloadSystemStatisticsExcel();
  const period = useDisplayedPeriod(isPlaceholderData ? null : data?.period);

  const fallbackGranularity = useMemo(
    () => resolveGranularity(applied.startDate, applied.endDate),
    [applied.startDate, applied.endDate],
  );
  const granularity = chartUnitToGranularity(data?.period?.chartUnit, fallbackGranularity);

  const registrationPoints = useMemo<StackedBarPoint[]>(
    () =>
      (data?.series ?? []).map((pt) => {
        const { axisLabel, tooltipPeriod } = formatSeriesPeriod(pt.period, granularity);
        return {
          axisLabel,
          tooltipPeriod,
          individual: pt.individualCount ?? 0,
          foreigner: pt.foreignerCount ?? 0,
          organization: pt.organizationCount ?? 0,
        };
      }),
    [data?.series, granularity],
  );

  const statusRows = data?.items ?? [];

  const columns = useMemo<StatsTableColumn<SystemStatusItemDto>[]>(
    () => [
      { key: 'type', title: t('statistics.columns.type'), align: 'left', render: (r) => r.typeNm },
      { key: 'item', title: t('statistics.columns.item'), align: 'left', render: (r) => r.itemNm },
      {
        key: 'count',
        title: t('statistics.columns.count'),
        align: 'right',
        render: (r) => formatNumber(r.count),
      },
    ],
    [t],
  );

  const unitLabel = t(`statistics.granularity.${granularity}` as never) as unknown as string;
  const chartTitle = t('statistics.charts.userRegistrations', { unit: unitLabel });
  const asOfDate = data?.period?.asOfDt || applied.endDate;

  const handleSearch = () => {
    applySearch();
    void refetch();
  };

  const handleDownloadExcel = () => {
    downloadExcel.mutate(query);
  };

  return (
    <div className={styles.page}>
      <StatsPageHeader title={t('statistics.screens.system')} />

      <StatsFilterBar
        draft={period}
        appliedEndDate={asOfDate}
        dataStartDate={data?.period?.dataStartDt}
        minEndDate={data?.period?.minToDt}
        onDraftChange={setDraft}
        onSearch={handleSearch}
        onDownloadExcel={handleDownloadExcel}
      />

      <LoadingSpinner spinning={isFetching && !data}>
        {isError ? (
          <StatsLoadError error={error} onRetry={() => void refetch()} />
        ) : data && !data.period?.aggregated ? (
          <section className={styles.card}>
            <p className={styles.cardSubtitle}>{t('dashboard.noAggregatedStats')}</p>
          </section>
        ) : (
          <>
            {granularity === 'monthly' ? (
              <StackedBarChart title={chartTitle} points={registrationPoints} />
            ) : (
              <SingleLineChart title={chartTitle} points={registrationPoints} />
            )}

            <StatsTable
              title={t('statistics.tables.systemStatus')}
              columns={columns}
              rows={statusRows}
              rowKey={(r) => `${r.typeCd}-${r.itemCd}`}
            />
          </>
        )}
      </LoadingSpinner>
    </div>
  );
}
