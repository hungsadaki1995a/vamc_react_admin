import { useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import type { ValueStatusItemDto } from '@/api/statistics/statistics-api';
import LoadingSpinner from '@/components/common/loading/LoadingSpinner';
import StatsFilterBar from '../_shared/StatsFilterBar';
import StatsLoadError from '../_shared/StatsLoadError';
import StatsPageHeader from '../_shared/StatsPageHeader';
import StatsTable from '../_shared/StatsTable';
import DualLineChart from '../_shared/charts/DualLineChart';
import HorizontalBarChart from '../_shared/charts/HorizontalBarChart';
import { useStatisticsFilterStore } from '../_shared/statistics-filter-store';
import type { DualLinePoint, StatsTableColumn, ValueBarGroup } from '../_shared/statistics.types';
import {
  chartUnitToGranularity,
  formatNumber,
  formatSeriesPeriod,
  resolveGranularity,
} from '../_shared/statistics-utils';
import {
  useDisplayedPeriod,
  useDownloadValueStatisticsExcel,
  useValueStatistics,
} from '../_shared/use-statistics';
import styles from '../_shared/statistics.module.scss';

const BILLION = 1_000_000_000;

const toBillion = (vnd: number) => Math.round((vnd / BILLION) * 10) / 10;

/** Value Statistics - List (VPA08040001). */
export default function ValueStatisticsPage() {
  const { t } = useTranslation();
  const applied = useStatisticsFilterStore((s) => s.applied);
  const setDraft = useStatisticsFilterStore((s) => s.setDraft);
  const applySearch = useStatisticsFilterStore((s) => s.applySearch);

  const query = useMemo(
    () => ({ fromDt: applied.startDate, toDt: applied.endDate }),
    [applied.startDate, applied.endDate],
  );
  const { data, error, isError, isFetching, isPlaceholderData, refetch } =
    useValueStatistics(query);
  const downloadExcel = useDownloadValueStatisticsExcel();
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
          primary: toBillion(pt.totalNplAmt ?? 0),
          secondary: toBillion(pt.soldProcessedNplAmt ?? 0),
        };
      }),
    [data?.series, granularity],
  );

  const tableRows = useMemo(() => data?.items ?? [], [data?.items]);

  const barGroups = useMemo<ValueBarGroup[]>(() => {
    const groups = new Map<string, ValueBarGroup>();
    for (const item of tableRows) {
      let group = groups.get(item.groupCd);
      if (!group) {
        group = { groupTitle: item.groupNm, items: [] };
        groups.set(item.groupCd, group);
      }
      group.items.push({
        label: item.itemNm,
        value: toBillion(item.amount ?? 0),
      });
    }
    return Array.from(groups.values());
  }, [tableRows]);

  const columns = useMemo<StatsTableColumn<ValueStatusItemDto>[]>(
    () => [
      { key: 'type', title: t('statistics.columns.type'), align: 'left', render: (r) => r.groupNm },
      { key: 'item', title: t('statistics.columns.item'), align: 'left', render: (r) => r.itemNm },
      {
        key: 'amountVnd',
        title: t('statistics.columns.amountVnd'),
        align: 'right',
        render: (r) => formatNumber(r.amount),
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
      <StatsPageHeader title={t('statistics.screens.value')} />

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
                title={t('statistics.charts.valueTrend', { unit: unitLabel })}
                subtitle={t('statistics.charts.unitBillionVnd')}
                primaryLabel={t('statistics.charts.totalNplAmount')}
                secondaryLabel={t('statistics.charts.soldProcessedNplTotal')}
                unitSuffix={t('statistics.charts.billionVnd')}
                points={trendPoints}
              />
              <HorizontalBarChart
                title={t('statistics.charts.amountByValueItem')}
                subtitle={t('statistics.charts.billionVndParen')}
                groups={barGroups}
                unitSuffix={t('statistics.charts.billionVnd')}
              />
            </div>

            <StatsTable
              title={t('statistics.tables.amountByItem')}
              columns={columns}
              rows={tableRows}
              rowKey={(r) => `${r.groupCd}-${r.itemCd}`}
            />
          </>
        )}
      </LoadingSpinner>
    </div>
  );
}
