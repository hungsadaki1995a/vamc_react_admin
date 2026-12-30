import { useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import type {
  OnlineAuctionStatsDto,
  PlatformUsageViewBy,
  SpecialBondRatioDto,
} from '@/api/statistics/statistics-api';
import LoadingSpinner from '@/components/common/loading/LoadingSpinner';
import StatsFilterBar from '../_shared/StatsFilterBar';
import StatsLoadError from '../_shared/StatsLoadError';
import StatsPageHeader from '../_shared/StatsPageHeader';
import StatsTable from '../_shared/StatsTable';
import GroupedHorizontalBarChart from '../_shared/charts/GroupedHorizontalBarChart';
import { useStatisticsFilterStore } from '../_shared/statistics-filter-store';
import type { StatsTableColumn, Top10UsageRow, ViewByMode } from '../_shared/statistics.types';
import { formatNumber, formatPercent } from '../_shared/statistics-utils';
import {
  useDisplayedPeriod,
  useDownloadPlatformUsageExcel,
  usePlatformUsageStatistics,
} from '../_shared/use-statistics';
import styles from '../_shared/statistics.module.scss';

const VIEW_BY_KEYS: Record<
  ViewByMode,
  { apiValue: PlatformUsageViewBy; colKey: string; tableKey: string }
> = {
  institution: {
    apiValue: 'INSTITUTION',
    colKey: 'statistics.columns.institution',
    tableKey: 'statistics.tables.statusByInstitution',
  },
  province: {
    apiValue: 'PROVINCE',
    colKey: 'statistics.columns.province',
    tableKey: 'statistics.tables.statusByProvince',
  },
  district: {
    apiValue: 'DISTRICT',
    colKey: 'statistics.columns.district',
    tableKey: 'statistics.tables.statusByDistrict',
  },
};

const EMPTY_SPECIAL_BOND: SpecialBondRatioDto = {
  vamcNplCount: 0,
  listedCount: 0,
  ratio: 0,
};

const EMPTY_AUCTION: OnlineAuctionStatsDto = {
  noticeCount: 0,
  wonCount: 0,
  failedDiscontinuedCount: 0,
};

/** Platform Usage Status - List (VPA08050001). */
export default function PlatformUsageStatusPage() {
  const { t } = useTranslation();
  const applied = useStatisticsFilterStore((s) => s.applied);
  const setDraft = useStatisticsFilterStore((s) => s.setDraft);
  const draftViewBy = useStatisticsFilterStore((s) => s.draftViewBy);
  const appliedViewBy = useStatisticsFilterStore((s) => s.appliedViewBy);
  const setDraftViewBy = useStatisticsFilterStore((s) => s.setDraftViewBy);
  const applyPlatformUsageSearch = useStatisticsFilterStore((s) => s.applyPlatformUsageSearch);

  const metaKeys = VIEW_BY_KEYS[appliedViewBy];
  const query = useMemo(
    () => ({
      fromDt: applied.startDate,
      toDt: applied.endDate,
      viewBy: metaKeys.apiValue,
    }),
    [applied.startDate, applied.endDate, metaKeys.apiValue],
  );
  const { data, error, isError, isFetching, isPlaceholderData, refetch } =
    usePlatformUsageStatistics(query);
  const downloadExcel = useDownloadPlatformUsageExcel();
  const period = useDisplayedPeriod(isPlaceholderData ? null : data?.period);

  const colTitle = t(metaKeys.colKey as never) as unknown as string;
  const tableTitle = t(metaKeys.tableKey as never) as unknown as string;

  const top10Rows = useMemo<Top10UsageRow[]>(
    () =>
      (data?.top10 ?? []).map((r) => ({
        name: r.rowNm,
        nplCount: r.nplCount ?? 0,
        outstandingPrincipalVnd: r.outstandingPrincipal ?? 0,
        collateralCount: r.collateralCount ?? 0,
        appraisedCollateralValueVnd: r.appraisedCollateralValue ?? 0,
      })),
    [data?.top10],
  );

  const tableRows = useMemo<Top10UsageRow[]>(
    () =>
      (data?.rows ?? []).map((r) => ({
        name: r.rowNm,
        nplCount: r.nplCount ?? 0,
        outstandingPrincipalVnd: r.outstandingPrincipal ?? 0,
        collateralCount: r.collateralCount ?? 0,
        appraisedCollateralValueVnd: r.appraisedCollateralValue ?? 0,
      })),
    [data?.rows],
  );

  const specialBondRow = data?.specialBond ?? EMPTY_SPECIAL_BOND;
  const auctionRow = data?.auction ?? EMPTY_AUCTION;

  const specialBondsColumns = useMemo<StatsTableColumn<SpecialBondRatioDto>[]>(
    () => [
      {
        key: 'vamcAssetNpls',
        title: t('statistics.columns.vamcAssetNpls'),
        align: 'right',
        render: (r) => formatNumber(r.vamcNplCount),
      },
      {
        key: 'ofWhichListed',
        title: t('statistics.columns.ofWhichListed'),
        align: 'right',
        render: (r) => formatNumber(r.listedCount),
      },
      {
        key: 'ratio',
        title: t('statistics.columns.ratio'),
        align: 'right',
        render: (r) => formatPercent(r.ratio),
      },
    ],
    [t],
  );

  const onlineAuctionColumns = useMemo<StatsTableColumn<OnlineAuctionStatsDto>[]>(
    () => [
      {
        key: 'notices',
        title: t('statistics.columns.notices'),
        align: 'right',
        render: (r) => formatNumber(r.noticeCount),
      },
      {
        key: 'won',
        title: t('statistics.columns.won'),
        align: 'right',
        render: (r) => formatNumber(r.wonCount),
      },
      {
        key: 'failedDiscontinued',
        title: t('statistics.columns.failedDiscontinued'),
        align: 'right',
        render: (r) => formatNumber(r.failedDiscontinuedCount),
      },
    ],
    [t],
  );

  const mainColumns = useMemo<StatsTableColumn<Top10UsageRow>[]>(
    () => [
      { key: 'name', title: colTitle, align: 'left', render: (r) => r.name },
      {
        key: 'nplCount',
        title: t('statistics.columns.nplCount'),
        align: 'right',
        render: (r) => formatNumber(r.nplCount),
      },
      {
        key: 'outstandingPrincipalVnd',
        title: t('statistics.columns.outstandingPrincipalVnd'),
        align: 'right',
        render: (r) => formatNumber(r.outstandingPrincipalVnd),
      },
      {
        key: 'collateralCount',
        title: t('statistics.columns.collateralCount'),
        align: 'right',
        render: (r) => formatNumber(r.collateralCount),
      },
      {
        key: 'appraisedCollateralValueVnd',
        title: t('statistics.columns.appraisedCollateralValueVnd'),
        align: 'right',
        render: (r) => formatNumber(r.appraisedCollateralValueVnd),
      },
    ],
    [colTitle, t],
  );

  const asOfDate = data?.period?.asOfDt || applied.endDate;

  const handleSearch = () => {
    applyPlatformUsageSearch();
    void refetch();
  };

  const handleDownloadExcel = () => {
    downloadExcel.mutate(query);
  };

  return (
    <div className={styles.page}>
      <StatsPageHeader title={t('statistics.screens.platformUsage')} />

      <StatsFilterBar
        draft={period}
        appliedEndDate={asOfDate}
        dataStartDate={data?.period?.dataStartDt}
        minEndDate={data?.period?.minToDt}
        onDraftChange={setDraft}
        onSearch={handleSearch}
        onDownloadExcel={handleDownloadExcel}
        viewBy={draftViewBy}
        onViewByChange={setDraftViewBy}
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
            <GroupedHorizontalBarChart title={t('statistics.charts.top10Usage')} rows={top10Rows} />

            <StatsTable
              title={tableTitle}
              columns={mainColumns}
              rows={tableRows}
              rowKey={(r) => r.name}
            />

            <div className={styles.twoColGrid}>
              <StatsTable
                title={t('statistics.tables.specialBondsRatio')}
                columns={specialBondsColumns}
                rows={[specialBondRow]}
                rowKey={() => 'special-bonds'}
              />
              <StatsTable
                title={t('statistics.tables.onlineAuction')}
                columns={onlineAuctionColumns}
                rows={[auctionRow]}
                rowKey={() => 'online-auction'}
              />
            </div>
          </>
        )}
      </LoadingSpinner>
    </div>
  );
}
