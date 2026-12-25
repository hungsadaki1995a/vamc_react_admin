import { useMemo } from 'react';
import StatsFilterBar from '../_shared/StatsFilterBar';
import StatsPageHeader from '../_shared/StatsPageHeader';
import StatsTable from '../_shared/StatsTable';
import DualLineChart from '../_shared/charts/DualLineChart';
import HorizontalBarChart from '../_shared/charts/HorizontalBarChart';
import { exportStatsExcel } from '../_shared/statistics-excel';
import { useStatisticsFilterStore } from '../_shared/statistics-filter-store';
import { MOCK_NPL_ITEMS, getMockNplTrend } from '../_shared/statistics-mock';
import type { HorizontalBarItem, StatsTableColumn } from '../_shared/statistics.types';
import { formatNumber, granularityPrefix, resolveGranularity } from '../_shared/statistics-utils';
import styles from '../_shared/statistics.module.scss';

const NPL_STATUS_COLUMNS: StatsTableColumn<HorizontalBarItem>[] = [
  { key: 'item', title: 'Item', align: 'left', render: (r) => r.label },
  {
    key: 'count',
    title: 'Count',
    align: 'right',
    render: (r) => r.displayLabel ?? formatNumber(r.value),
  },
];

/** NPL Info Statistics - List (VPA08020001). */
export default function NplInfoStatisticsPage() {
  const draft = useStatisticsFilterStore((s) => s.draft);
  const applied = useStatisticsFilterStore((s) => s.applied);
  const setDraft = useStatisticsFilterStore((s) => s.setDraft);
  const applySearch = useStatisticsFilterStore((s) => s.applySearch);

  const granularity = useMemo(
    () => resolveGranularity(applied.startDate, applied.endDate),
    [applied.startDate, applied.endDate],
  );

  const trendPoints = useMemo(
    () => getMockNplTrend(applied.startDate, applied.endDate, granularity),
    [applied.startDate, applied.endDate, granularity],
  );

  const handleDownloadExcel = () => {
    exportStatsExcel(`npl-info-statistics_${applied.startDate}_${applied.endDate}`, [
      {
        name: 'Status by Item',
        headers: ['Item', 'Count'],
        rows: MOCK_NPL_ITEMS.map((r) => [r.label, r.displayLabel ?? r.value]),
      },
    ]);
  };

  return (
    <div className={styles.page}>
      <StatsPageHeader title="NPL Info Statistics" />

      <StatsFilterBar
        draft={draft}
        appliedEndDate={applied.endDate}
        onDraftChange={setDraft}
        onSearch={applySearch}
        onDownloadExcel={handleDownloadExcel}
      />

      <div className={styles.twoColGrid}>
        <DualLineChart
          title={`${granularityPrefix(granularity)} Posted and Sold NPLs`}
          primaryLabel="Posted NPLs"
          secondaryLabel="Sold NPLs"
          points={trendPoints}
        />
        <HorizontalBarChart title="Count by Item" items={MOCK_NPL_ITEMS} showApprovalLegend />
      </div>

      <StatsTable
        title="Status by Item"
        columns={NPL_STATUS_COLUMNS}
        rows={MOCK_NPL_ITEMS}
        rowKey={(r) => r.label}
      />
    </div>
  );
}
