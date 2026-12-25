import { useMemo } from 'react';
import StatsFilterBar from '../_shared/StatsFilterBar';
import StatsPageHeader from '../_shared/StatsPageHeader';
import StatsTable from '../_shared/StatsTable';
import SingleLineChart from '../_shared/charts/SingleLineChart';
import StackedBarChart from '../_shared/charts/StackedBarChart';
import { exportStatsExcel } from '../_shared/statistics-excel';
import { useStatisticsFilterStore } from '../_shared/statistics-filter-store';
import {
  MOCK_SYSTEM_STATUS_ROWS,
  getMockSystemRegistrations,
  type SystemStatusRow,
} from '../_shared/statistics-mock';
import type { StatsTableColumn } from '../_shared/statistics.types';
import { formatNumber, granularityPrefix, resolveGranularity } from '../_shared/statistics-utils';
import styles from '../_shared/statistics.module.scss';

const SYSTEM_STATUS_COLUMNS: StatsTableColumn<SystemStatusRow>[] = [
  { key: 'type', title: 'Type', align: 'left', render: (r) => r.type },
  { key: 'item', title: 'Item', align: 'left', render: (r) => r.item },
  { key: 'count', title: 'Count', align: 'right', render: (r) => formatNumber(r.count) },
];

/** System Statistics - List (VPA08010001). */
export default function SystemStatisticsPage() {
  const draft = useStatisticsFilterStore((s) => s.draft);
  const applied = useStatisticsFilterStore((s) => s.applied);
  const setDraft = useStatisticsFilterStore((s) => s.setDraft);
  const applySearch = useStatisticsFilterStore((s) => s.applySearch);

  const granularity = useMemo(
    () => resolveGranularity(applied.startDate, applied.endDate),
    [applied.startDate, applied.endDate],
  );

  const registrationPoints = useMemo(
    () => getMockSystemRegistrations(applied.startDate, applied.endDate, granularity),
    [applied.startDate, applied.endDate, granularity],
  );

  const chartTitle = `${granularityPrefix(granularity)} User Registrations`;

  const handleDownloadExcel = () => {
    exportStatsExcel(`system-statistics_${applied.startDate}_${applied.endDate}`, [
      {
        name: 'System Status',
        headers: ['Type', 'Item', 'Count'],
        rows: MOCK_SYSTEM_STATUS_ROWS.map((r) => [r.type, r.item, r.count]),
      },
      {
        name: 'User Registrations',
        headers: ['Period', 'Individual', 'Foreigner', 'Organization', 'Total'],
        rows: registrationPoints.map((p) => [
          p.tooltipPeriod,
          p.individual,
          p.foreigner,
          p.organization,
          p.individual + p.foreigner + p.organization,
        ]),
      },
    ]);
  };

  return (
    <div className={styles.page}>
      <StatsPageHeader title="System Statistics" />

      <StatsFilterBar
        draft={draft}
        appliedEndDate={applied.endDate}
        onDraftChange={setDraft}
        onSearch={applySearch}
        onDownloadExcel={handleDownloadExcel}
      />

      {granularity === 'monthly' ? (
        <StackedBarChart title={chartTitle} points={registrationPoints} />
      ) : (
        <SingleLineChart title={chartTitle} points={registrationPoints} />
      )}

      <StatsTable
        title="System Status"
        columns={SYSTEM_STATUS_COLUMNS}
        rows={MOCK_SYSTEM_STATUS_ROWS}
        rowKey={(r) => `${r.type}-${r.item}`}
      />
    </div>
  );
}
