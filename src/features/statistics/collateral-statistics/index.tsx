import { useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import LoadingSpinner from '@/components/common/loading/LoadingSpinner';
import StatsFilterBar from '../_shared/StatsFilterBar';
import StatsLoadError from '../_shared/StatsLoadError';
import StatsPageHeader from '../_shared/StatsPageHeader';
import StatsTable from '../_shared/StatsTable';
import DualLineChart from '../_shared/charts/DualLineChart';
import HorizontalBarChart from '../_shared/charts/HorizontalBarChart';
import { useStatisticsFilterStore } from '../_shared/statistics-filter-store';
import type {
  DualLinePoint,
  HorizontalBarItem,
  StatsTableColumn,
} from '../_shared/statistics.types';
import {
  chartUnitToGranularity,
  formatNumber,
  formatSeriesPeriod,
  resolveGranularity,
} from '../_shared/statistics-utils';
import {
  useCollateralStatistics,
  useDisplayedPeriod,
  useDownloadCollateralStatisticsExcel,
} from '../_shared/use-statistics';
import styles from '../_shared/statistics.module.scss';

/** Collateral Statistics - List (VPA08030001). */
export default function CollateralStatisticsPage() {
  const { t } = useTranslation();
  const applied = useStatisticsFilterStore((s) => s.applied);
  const setDraft = useStatisticsFilterStore((s) => s.setDraft);
  const applySearch = useStatisticsFilterStore((s) => s.applySearch);

  const query = useMemo(
    () => ({ fromDt: applied.startDate, toDt: applied.endDate }),
    [applied.startDate, applied.endDate],
  );
  const { data, error, isError, isFetching, isPlaceholderData, refetch } =
    useCollateralStatistics(query);
  const downloadExcel = useDownloadCollateralStatisticsExcel();
  const period = useDisplayedPeriod(isPlaceholderData ? null : data?.period);

  const fallbackGranularity = useMemo(
    () => resolveGranularity(applied.startDate, applied.endDate),
    [applied.startDate, applied.endDate],
  );
  const granularity = chartUnitToGranularity(data?.period?.chartUnit, fallbackGranularity);

  const trendPoints = useMemo<DualLinePoint[]>(
    () =>
      (data?.series ?? []).map((pt) => {
        const { axisLabel, tooltipPeriod } = formatSeriesPeriod(pt.period, granularity);
        return {
          axisLabel,
          tooltipPeriod,
          primary: pt.postedCount ?? 0,
          secondary: pt.soldCount ?? 0,
        };
      }),
    [data?.series, granularity],
  );

  const barItems = useMemo<HorizontalBarItem[]>(
    () =>
      (data?.items ?? []).map((item) => {
        const hasSplit = item.unapprovedCount != null;
        return {
          label: item.itemNm,
          value: item.count ?? 0,
          ...(hasSplit
            ? {
                splitValue: item.unapprovedCount ?? 0,
                displayLabel: `${formatNumber(item.unapprovedCount ?? 0)} / ${formatNumber(item.count ?? 0)}`,
              }
            : {}),
        };
      }),
    [data?.items],
  );

  const columns = useMemo<StatsTableColumn<HorizontalBarItem>[]>(
    () => [
      { key: 'item', title: t('statistics.columns.item'), align: 'left', render: (r) => r.label },
      {
        key: 'count',
        title: t('statistics.columns.count'),
        align: 'right',
        render: (r) => r.displayLabel ?? formatNumber(r.value),
      },
    ],
    [t],
  );

  const unitLabel = t(`statistics.granularity.${granularity}` as never) as unknown as string;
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
      <StatsPageHeader title={t('statistics.screens.collateral')} />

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
            <div className={styles.twoColGrid}>
              <DualLineChart
                title={t('statistics.charts.postedSoldCollateral', { unit: unitLabel })}
                primaryLabel={t('statistics.charts.postedCollateral')}
                secondaryLabel={t('statistics.charts.soldCollateral')}
                points={trendPoints}
              />
              <HorizontalBarChart
                title={t('statistics.charts.countByItem')}
                items={barItems}
                showApprovalLegend
              />
            </div>

            <StatsTable
              title={t('statistics.tables.statusByItem')}
              columns={columns}
              rows={barItems}
              rowKey={(r) => r.label}
            />
          </>
        )}
      </LoadingSpinner>
    </div>
  );
}
