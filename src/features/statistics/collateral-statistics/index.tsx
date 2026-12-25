import { useMemo } from 'react';
import StatsFilterBar from '../_shared/StatsFilterBar';
import StatsPageHeader from '../_shared/StatsPageHeader';
import StatsTable from '../_shared/StatsTable';
import DualLineChart from '../_shared/charts/DualLineChart';
import HorizontalBarChart from '../_shared/charts/HorizontalBarChart';
import { exportStatsExcel } from '../_shared/statistics-excel';
import { useStatisticsFilterStore } from '../_shared/statistics-filter-store';
import { MOCK_COLLATERAL_ITEMS, getMockCollateralTrend } from '../_shared/statistics-mock';
import type { HorizontalBarItem, StatsTableColumn } from '../_shared/statistics.types';
import { formatNumber, granularityPrefix, resolveGranularity } from '../_shared/statistics-utils';
import styles from '../_shared/statistics.module.scss';

const COLLATERAL_STATUS_COLUMNS: StatsTableColumn<HorizontalBarItem>[] = [
  { key: 'item', title: 'Item', align: 'left', render: (r) => r.label },
  {
    key: 'count',
    title: 'Count',
    align: 'right',
    render: (r) => r.displayLabel ?? formatNumber(r.value),
  },
];

/** Collateral Statistics - List (VPA08030001). */
export default function CollateralStatisticsPage() {
  const draft = useStatisticsFilterStore((s) => s.draft);
  const applied = useStatisticsFilterStore((s) => s.applied);
  const setDraft = useStatisticsFilterStore((s) => s.setDraft);
  const applySearch = useStatisticsFilterStore((s) => s.applySearch);

  const granularity = useMemo(
    () => resolveGranularity(applied.startDate, applied.endDate),
    [applied.startDate, applied.endDate],
  );

  const trendPoints = useMemo(
    () => getMockCollateralTrend(applied.startDate, applied.endDate, granularity),
    [applied.startDate, applied.endDate, granularity],
  );

  const handleDownloadExcel = () => {
    exportStatsExcel(`collateral-statistics_${applied.startDate}_${applied.endDate}`, [
      {
        name: 'Status by Item',
        headers: ['Item', 'Count'],
        rows: MOCK_COLLATERAL_ITEMS.map((r) => [r.label, r.displayLabel ?? r.value]),
      },
    ]);
  };

  return (
    <div className={styles.page}>
      <StatsPageHeader title="Collateral Statistics" />

      <StatsFilterBar
        draft={draft}
        appliedEndDate={applied.endDate}
        onDraftChange={setDraft}
        onSearch={applySearch}
        onDownloadExcel={handleDownloadExcel}
      />

      <div className={styles.twoColGrid}>
        <DualLineChart
          title={`${granularityPrefix(granularity)} Posted and Sold Collateral`}
          primaryLabel="Posted Collateral"
          secondaryLabel="Sold Collateral"
          points={trendPoints}
        />
        <HorizontalBarChart
          title="Count by Item"
          items={MOCK_COLLATERAL_ITEMS}
          showApprovalLegend
        />
      </div>

      <StatsTable
        title="Status by Item"
        columns={COLLATERAL_STATUS_COLUMNS}
        rows={MOCK_COLLATERAL_ITEMS}
        rowKey={(r) => r.label}
      />
    </div>
  );
}
