// Statistics API — StatisticsController (/api/v1/statistics/*), screens VPA08010001–VPA08050001.

import { apiGet, cleanParams, downloadListExcel } from '@/api/common/api-utils';

const BASE = '/api/v1/statistics';

export type StatsChartUnit = 'DAY' | 'MONTH' | 'YEAR';
export type PlatformUsageViewBy = 'INSTITUTION' | 'PROVINCE' | 'DISTRICT';

export interface StatisticsPeriodQuery {
  /** yyyy-MM-dd */
  fromDt?: string;
  /** yyyy-MM-dd */
  toDt?: string;
}

export interface PlatformUsageQuery extends StatisticsPeriodQuery {
  viewBy?: PlatformUsageViewBy;
}

export interface StatisticsPeriodMeta {
  aggregated: boolean;
  fromDt?: string | null;
  toDt?: string | null;
  asOfDt?: string | null;
  statsDt?: string | null;
  dataStartDt?: string | null;
  /** Earliest `toDt` the server accepts (first closed day); null before the first aggregation. */
  minToDt?: string | null;
  chartUnit?: StatsChartUnit | null;
  estimated?: boolean;
}

// ── 1. System Statistics (VPA08010001) ────────────────────────────────────────

export interface SystemSeriesPointDto {
  period: string;
  individualCount: number;
  foreignerCount: number;
  organizationCount: number;
  totalCount: number;
}

export interface SystemStatusItemDto {
  typeCd: string;
  typeNm: string;
  itemCd: string;
  itemNm: string;
  count: number;
}

export interface SystemStatisticsResponse {
  period: StatisticsPeriodMeta;
  series: SystemSeriesPointDto[];
  items: SystemStatusItemDto[];
}

// ── 2. NPL Info Statistics (VPA08020001) & 3. Collateral Statistics (VPA08030001)

export interface PostedSoldSeriesPointDto {
  period: string;
  postedCount: number;
  soldCount: number;
}

export interface StatusCountItemDto {
  itemCd: string;
  itemNm: string;
  count: number;
  /** Present on itemCd === 'APPROVAL' (Unapproved / Approved split bar). */
  unapprovedCount?: number | null;
}

export interface NplStatisticsResponse {
  period: StatisticsPeriodMeta;
  series: PostedSoldSeriesPointDto[];
  items: StatusCountItemDto[];
}

export interface CollateralStatisticsResponse {
  period: StatisticsPeriodMeta;
  series: PostedSoldSeriesPointDto[];
  items: StatusCountItemDto[];
}

// ── 4. Value Statistics (VPA08040001) ─────────────────────────────────────────

export interface ValueSeriesPointDto {
  period: string;
  /** Full VND; divide by 1e9 for billion VND charts. */
  totalNplAmt: number;
  /** Full VND; divide by 1e9 for billion VND charts. */
  soldProcessedNplAmt: number;
}

export interface ValueStatusItemDto {
  groupCd: 'NPL' | 'COLLATERAL' | string;
  groupNm: string;
  itemCd: string;
  itemNm: string;
  /** Full VND. */
  amount: number;
}

export interface ValueStatisticsResponse {
  period: StatisticsPeriodMeta;
  crncCd?: string;
  noRateCount?: number;
  noRateCollateralCount?: number;
  series: ValueSeriesPointDto[];
  items: ValueStatusItemDto[];
}

// ── 5. Platform Usage Status (VPA08050001) ────────────────────────────────────

export interface PlatformUsageRowDto {
  rowCd: string;
  rowNm: string;
  nplCount: number;
  outstandingPrincipal: number;
  collateralCount: number;
  appraisedCollateralValue: number;
}

export interface SpecialBondRatioDto {
  vamcNplCount: number;
  listedCount: number;
  ratio: number;
}

export interface OnlineAuctionStatsDto {
  noticeCount: number;
  wonCount: number;
  failedDiscontinuedCount: number;
}

export interface PlatformUsageResponse {
  period: StatisticsPeriodMeta;
  viewBy: PlatformUsageViewBy;
  top10: PlatformUsageRowDto[];
  rows: PlatformUsageRowDto[];
  specialBond?: SpecialBondRatioDto | null;
  auction?: OnlineAuctionStatsDto | null;
}

// ── API Functions ─────────────────────────────────────────────────────────────

export const getSystemStatistics = (query: StatisticsPeriodQuery) =>
  apiGet<SystemStatisticsResponse>(`${BASE}/system`, cleanParams(query));

export const downloadSystemStatisticsExcel = (query: StatisticsPeriodQuery) =>
  downloadListExcel(`${BASE}/system/excel`, 'System Statistics', query);

export const getNplStatistics = (query: StatisticsPeriodQuery) =>
  apiGet<NplStatisticsResponse>(`${BASE}/npl`, cleanParams(query));

export const downloadNplStatisticsExcel = (query: StatisticsPeriodQuery) =>
  downloadListExcel(`${BASE}/npl/excel`, 'NPL Info Statistics', query);

export const getCollateralStatistics = (query: StatisticsPeriodQuery) =>
  apiGet<CollateralStatisticsResponse>(`${BASE}/collateral`, cleanParams(query));

export const downloadCollateralStatisticsExcel = (query: StatisticsPeriodQuery) =>
  downloadListExcel(`${BASE}/collateral/excel`, 'Collateral Statistics', query);

export const getValueStatistics = (query: StatisticsPeriodQuery) =>
  apiGet<ValueStatisticsResponse>(`${BASE}/value`, cleanParams(query));

export const downloadValueStatisticsExcel = (query: StatisticsPeriodQuery) =>
  downloadListExcel(`${BASE}/value/excel`, 'Value Statistics', query);

export const getPlatformUsageStatistics = (query: PlatformUsageQuery) =>
  apiGet<PlatformUsageResponse>(`${BASE}/platform-usage`, cleanParams(query));

export const downloadPlatformUsageExcel = (query: PlatformUsageQuery) =>
  downloadListExcel(`${BASE}/platform-usage/excel`, 'Platform Usage Status', query);
