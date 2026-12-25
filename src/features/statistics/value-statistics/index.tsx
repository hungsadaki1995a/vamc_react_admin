import { useMemo } from 'react';
import StatsFilterBar from '../_shared/StatsFilterBar';
import StatsPageHeader from '../_shared/StatsPageHeader';
import StatsTable from '../_shared/StatsTable';
import DualLineChart from '../_shared/charts/DualLineChart';
import HorizontalBarChart from '../_shared/charts/HorizontalBarChart';
import { exportStatsExcel } from '../_shared/statistics-excel';
import { useStatisticsFilterStore } from '../_shared/statistics-filter-store';
import {
  MOCK_VALUE_BAR_GROUPS,
  MOCK_VALUE_TABLE_ROWS,
  getMockValueTrend,
  type ValueItemRow,
} from '../_shared/statistics-mock';
import type { StatsTableColumn } from '../_shared/statistics.types';
import { formatNumber, granularityPrefix, resolveGranularity } from '../_shared/statistics-utils';
import styles from '../_shared/statistics.module.scss';

const VALUE_TABLE_COLUMNS: StatsTableColumn<ValueItemRow>[] = [
  { key: 'type', title: 'Type', align: 'left', render: (r) => r.type },
  { key: 'item', title: 'Item', align: 'left', render: (r) => r.item },
  {
    key: 'amountVnd',
    title: 'Amount (VND)',
    align: 'right',
    render: (r) => formatNumber(r.amountVnd),
  },
];

/** Value Statistics - List (VPA08040001). */
export default function ValueStatisticsPage() {
  const draft = useStatisticsFilterStore((s) => s.draft);
  const applied = useStatisticsFilterStore((s) => s.applied);
  const setDraft = useStatisticsFilterStore((s) => s.setDraft);
  const applySearch = useStatisticsFilterStore((s) => s.applySearch);

  const granularity = useMemo(
    () => resolveGranularity(applied.startDate, applied.endDate),
    [applied.startDate, applied.endDate],
  );

  const trendPoints = useMemo(
    () => getMockValueTrend(applied.startDate, applied.endDate, granularity),
    [applied.startDate, applied.endDate, granularity],
  );

  const handleDownloadExcel = () => {
    exportStatsExcel(`value-statistics_${applied.startDate}_${applied.endDate}`, [
      {
        name: 'Amount by Item',
        headers: ['Type', 'Item', 'Amount (VND)'],
        rows: MOCK_VALUE_TABLE_ROWS.map((r) => [r.type, r.item, r.amountVnd]),
      },
    ]);
  };

  return (
    <div className={styles.page}>
      <StatsPageHeader title="Value Statistics" />

      <StatsFilterBar
        draft={draft}
        appliedEndDate={applied.endDate}
        onDraftChange={setDraft}
        onSearch={applySearch}
        onDownloadExcel={handleDownloadExcel}
      />

      <div className={styles.twoColGrid}>
        <DualLineChart
          title={`${granularityPrefix(granularity)} Total NPL Amount, Sold / Processed NPL Total`}
          subtitle="Unit: tỷ VND"
          primaryLabel="Total NPL Amount"
          secondaryLabel="Sold / Processed NPL Total"
          unitSuffix="tỷ VND"
          points={trendPoints}
        />
        <HorizontalBarChart
          title="Amount by Value Item"
          subtitle="(tỷ VND)"
          groups={MOCK_VALUE_BAR_GROUPS}
          unitSuffix="tỷ VND"
        />
      </div>

      <StatsTable
        title="Amount by Item"
        columns={VALUE_TABLE_COLUMNS}
        rows={MOCK_VALUE_TABLE_ROWS}
        rowKey={(r) => `${r.type}-${r.item}`}
      />
    </div>
  );
}
