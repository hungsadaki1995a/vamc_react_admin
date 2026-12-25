import { useMemo } from 'react';
import StatsFilterBar from '../_shared/StatsFilterBar';
import StatsPageHeader from '../_shared/StatsPageHeader';
import StatsTable from '../_shared/StatsTable';
import GroupedHorizontalBarChart from '../_shared/charts/GroupedHorizontalBarChart';
import { exportStatsExcel } from '../_shared/statistics-excel';
import { useStatisticsFilterStore } from '../_shared/statistics-filter-store';
import {
  MOCK_ONLINE_AUCTION_ROW,
  MOCK_SPECIAL_BONDS_ROW,
  getMockPlatformUsageRows,
  type OnlineAuctionRow,
  type SpecialBondsRow,
} from '../_shared/statistics-mock';
import type { StatsTableColumn, Top10UsageRow, ViewByMode } from '../_shared/statistics.types';
import { formatNumber, formatPercent } from '../_shared/statistics-utils';
import styles from '../_shared/statistics.module.scss';

const VIEW_BY_LABELS: Record<ViewByMode, { colTitle: string; tableTitle: string }> = {
  institution: {
    colTitle: 'Credit Institution',
    tableTitle: 'Status by Credit Institution',
  },
  province: {
    colTitle: 'Province / City',
    tableTitle: 'Status by Province / City',
  },
  district: {
    colTitle: 'District',
    tableTitle: 'Status by District',
  },
};

const SPECIAL_BONDS_COLUMNS: StatsTableColumn<SpecialBondsRow>[] = [
  {
    key: 'vamcAssetNpls',
    title: 'VAMC Asset NPLs',
    align: 'right',
    render: (r) => formatNumber(r.vamcAssetNpls),
  },
  {
    key: 'ofWhichListed',
    title: 'Of Which Listed',
    align: 'right',
    render: (r) => formatNumber(r.ofWhichListed),
  },
  {
    key: 'ratio',
    title: 'Ratio',
    align: 'right',
    render: (r) => formatPercent(r.ratio),
  },
];

const ONLINE_AUCTION_COLUMNS: StatsTableColumn<OnlineAuctionRow>[] = [
  { key: 'notices', title: 'Notices', align: 'right', render: (r) => formatNumber(r.notices) },
  { key: 'won', title: 'Won', align: 'right', render: (r) => formatNumber(r.won) },
  {
    key: 'failedDiscontinued',
    title: 'Failed, Discontinued',
    align: 'right',
    render: (r) => formatNumber(r.failedDiscontinued),
  },
];

/** Platform Usage Status - List (VPA08050001). */
export default function PlatformUsageStatusPage() {
  const draft = useStatisticsFilterStore((s) => s.draft);
  const applied = useStatisticsFilterStore((s) => s.applied);
  const setDraft = useStatisticsFilterStore((s) => s.setDraft);
  const draftViewBy = useStatisticsFilterStore((s) => s.draftViewBy);
  const appliedViewBy = useStatisticsFilterStore((s) => s.appliedViewBy);
  const setDraftViewBy = useStatisticsFilterStore((s) => s.setDraftViewBy);
  const handleSearch = useStatisticsFilterStore((s) => s.applyPlatformUsageSearch);

  const usageRows = useMemo(() => getMockPlatformUsageRows(appliedViewBy), [appliedViewBy]);
  const meta = VIEW_BY_LABELS[appliedViewBy];

  const mainColumns = useMemo<StatsTableColumn<Top10UsageRow>[]>(
    () => [
      { key: 'name', title: meta.colTitle, align: 'left', render: (r) => r.name },
      {
        key: 'nplCount',
        title: 'NPL Count',
        align: 'right',
        render: (r) => formatNumber(r.nplCount),
      },
      {
        key: 'outstandingPrincipalVnd',
        title: 'Outstanding Principal (VND)',
        align: 'right',
        render: (r) => formatNumber(r.outstandingPrincipalVnd),
      },
      {
        key: 'collateralCount',
        title: 'Collateral Count',
        align: 'right',
        render: (r) => formatNumber(r.collateralCount),
      },
      {
        key: 'appraisedCollateralValueVnd',
        title: 'Appraised Collateral Value (VND)',
        align: 'right',
        render: (r) => formatNumber(r.appraisedCollateralValueVnd),
      },
    ],
    [meta.colTitle],
  );

  const handleDownloadExcel = () => {
    // Figma VPA08050001: export all 3 tables on screen, one per Excel sheet.
    exportStatsExcel(`platform-usage-status_${applied.startDate}_${applied.endDate}`, [
      {
        name: meta.tableTitle,
        headers: [
          meta.colTitle,
          'NPL Count',
          'Outstanding Principal (VND)',
          'Collateral Count',
          'Appraised Collateral Value (VND)',
        ],
        rows: usageRows.map((r) => [
          r.name,
          r.nplCount,
          r.outstandingPrincipalVnd,
          r.collateralCount,
          r.appraisedCollateralValueVnd,
        ]),
      },
      {
        name: 'Special Bonds Ratio',
        headers: ['VAMC Asset NPLs', 'Of Which Listed', 'Ratio'],
        rows: [
          [
            MOCK_SPECIAL_BONDS_ROW.vamcAssetNpls,
            MOCK_SPECIAL_BONDS_ROW.ofWhichListed,
            formatPercent(MOCK_SPECIAL_BONDS_ROW.ratio),
          ],
        ],
      },
      {
        name: 'Online Auction',
        headers: ['Notices', 'Won', 'Failed, Discontinued'],
        rows: [
          [
            MOCK_ONLINE_AUCTION_ROW.notices,
            MOCK_ONLINE_AUCTION_ROW.won,
            MOCK_ONLINE_AUCTION_ROW.failedDiscontinued,
          ],
        ],
      },
    ]);
  };

  return (
    <div className={styles.page}>
      <StatsPageHeader title="Platform Usage Status" />

      <StatsFilterBar
        draft={draft}
        appliedEndDate={applied.endDate}
        onDraftChange={setDraft}
        onSearch={handleSearch}
        onDownloadExcel={handleDownloadExcel}
        viewBy={draftViewBy}
        onViewByChange={setDraftViewBy}
      />

      <GroupedHorizontalBarChart title="Top 10 by NPL and Collateral Count" rows={usageRows} />

      <StatsTable
        title={meta.tableTitle}
        columns={mainColumns}
        rows={usageRows}
        rowKey={(r) => r.name}
      />

      <div className={styles.twoColGrid}>
        <StatsTable
          title="Platform Posting Ratio of Special Bonds"
          columns={SPECIAL_BONDS_COLUMNS}
          rows={[MOCK_SPECIAL_BONDS_ROW]}
          rowKey={() => 'special-bonds'}
        />
        <StatsTable
          title="Online Auction"
          columns={ONLINE_AUCTION_COLUMNS}
          rows={[MOCK_ONLINE_AUCTION_ROW]}
          rowKey={() => 'online-auction'}
        />
      </div>
    </div>
  );
}
