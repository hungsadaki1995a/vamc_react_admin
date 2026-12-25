import type {
  ChartGranularity,
  DualLinePoint,
  HorizontalBarItem,
  StackedBarPoint,
  Top10UsageRow,
  ValueBarGroup,
  ViewByMode,
} from './statistics.types';
import { buildTimeBuckets, formatNumber } from './statistics-utils';

// Deterministic pseudo-random helper so mock charts stay stable per period.
function seededFactor(seed: number): number {
  const x = Math.sin(seed * 9301 + 49297) * 233280;
  return x - Math.floor(x);
}

// ── Screen 1: System Statistics (VPA08010001) ────────────────────────────────

export interface SystemStatusRow {
  type: string;
  item: string;
  count: number;
}

const FIGMA_SYSTEM_MONTHLY: [number, number, number][] = [
  [27, 5, 8], // 40
  [28, 6, 8], // 42
  [30, 6, 9], // 45
  [31, 6, 10], // 47
  [29, 6, 9], // 44
  [35, 6, 11], // 52
  [38, 7, 12], // 57
];

export function getMockSystemRegistrations(
  startDate: string,
  endDate: string,
  granularity: ChartGranularity,
): StackedBarPoint[] {
  const buckets = buildTimeBuckets(startDate, endDate, granularity);

  if (granularity === 'monthly' && buckets.length === FIGMA_SYSTEM_MONTHLY.length) {
    return buckets.map((b, idx) => {
      const [individual, foreigner, organization] = FIGMA_SYSTEM_MONTHLY[idx];
      return { ...b, individual, foreigner, organization };
    });
  }

  const scale = granularity === 'daily' ? 0.08 : granularity === 'yearly' ? 11.5 : 1;
  return buckets.map((b, idx) => {
    const f = seededFactor(idx + buckets.length * 3);
    const individual = Math.max(1, Math.round((26 + idx * 1.4 + f * 8) * scale));
    const foreigner = Math.max(1, Math.round((5 + f * 3) * scale));
    const organization = Math.max(1, Math.round((8 + idx * 0.4 + f * 4) * scale));
    return { ...b, individual, foreigner, organization };
  });
}

export const MOCK_SYSTEM_STATUS_ROWS: SystemStatusRow[] = [
  { type: 'Customers', item: 'Individual', count: 841 },
  { type: 'Customers', item: 'Foreigner', count: 196 },
  { type: 'Customers', item: 'Organization', count: 297 },
  { type: 'Member Status', item: 'Pending Approval', count: 18 },
  { type: 'Member Status', item: 'Active', count: 1266 },
  { type: 'Member Status', item: 'Locked', count: 4 },
  { type: 'Member Grade', item: 'Temporary Member', count: 237 },
  { type: 'Member Grade', item: 'General Member', count: 785 },
  { type: 'Member Grade', item: 'Full Member', count: 312 },
  { type: 'Posts', item: 'Notices', count: 112 },
  { type: 'Posts', item: '1:1 Inquiry', count: 204 },
  { type: 'Posts', item: 'FAQ', count: 38 },
  { type: 'Posts', item: 'Auction Notice', count: 14 },
  { type: 'Appraisal Files', item: 'NPL Appraisal File', count: 1102 },
  { type: 'Appraisal Files', item: 'Collateral Appraisal File', count: 1540 },
];

// ── Screen 2: NPL Info Statistics (VPA08020001) ──────────────────────────────

const FIGMA_NPL_MONTHLY: [number, number][] = [
  [48, 12],
  [54, 14],
  [66, 17],
  [60, 20],
  [76, 19],
  [83, 25],
  [90, 27],
];

const FIGMA_NPL_DAILY_7: [number, number][] = [
  [3, 1],
  [4, 0],
  [2, 1],
  [5, 1],
  [3, 0],
  [4, 2],
  [6, 1],
];

export function getMockNplTrend(
  startDate: string,
  endDate: string,
  granularity: ChartGranularity,
): DualLinePoint[] {
  const buckets = buildTimeBuckets(startDate, endDate, granularity);

  if (granularity === 'daily' && buckets.length === FIGMA_NPL_DAILY_7.length) {
    return buckets.map((b, idx) => ({
      ...b,
      primary: FIGMA_NPL_DAILY_7[idx][0],
      secondary: FIGMA_NPL_DAILY_7[idx][1],
    }));
  }

  if (granularity === 'monthly' && buckets.length === FIGMA_NPL_MONTHLY.length) {
    return buckets.map((b, idx) => ({
      ...b,
      primary: FIGMA_NPL_MONTHLY[idx][0],
      secondary: FIGMA_NPL_MONTHLY[idx][1],
    }));
  }

  if (granularity === 'daily') {
    return buckets.map((b, idx) => {
      const f = seededFactor(idx + 17);
      const primary = Math.max(1, Math.round(2 + f * 5 + (idx % 3 === 0 ? 1 : 0)));
      const secondary = Math.max(0, Math.round(f * 2.4));
      return { ...b, primary, secondary };
    });
  }

  const scale = granularity === 'yearly' ? 11.2 : 1;
  return buckets.map((b, idx) => {
    const f = seededFactor(idx + 17);
    const primary = Math.max(1, Math.round((56 + idx * 4.5 + (f - 0.3) * 14) * scale));
    const secondary = Math.max(1, Math.round((15 + idx * 1.6 + (f - 0.3) * 5) * scale));
    return { ...b, primary, secondary };
  });
}

export const MOCK_NPL_ITEMS: HorizontalBarItem[] = [
  { label: 'Featured NPLs', value: 24 },
  { label: 'Unsecured NPLs', value: 310 },
  { label: 'NPLs Scheduled for Sale', value: 215 },
  { label: 'NPLs with Appraisal File', value: 1102 },
  { label: 'NPLs with Proposed Sale Price', value: 1870 },
  { label: 'Posted NPLs', value: 640 },
  { label: 'Sold NPLs', value: 490 },
  { label: 'Processed NPLs', value: 96 },
  { label: 'TP Processed NPLs', value: 31 },
  { label: 'Posting Expired NPLs', value: 320 },
  {
    label: 'Unapproved / Approved NPLs',
    value: 2388,
    splitValue: 42,
    displayLabel: `${formatNumber(42)} / ${formatNumber(2388)}`,
  },
];

// ── Screen 3: Collateral Statistics (VPA08030001) ────────────────────────────

const FIGMA_COLLATERAL_MONTHLY: [number, number][] = [
  [76, 21],
  [81, 23],
  [85, 25],
  [90, 26],
  [88, 26],
  [96, 29],
  [104, 31],
];

export function getMockCollateralTrend(
  startDate: string,
  endDate: string,
  granularity: ChartGranularity,
): DualLinePoint[] {
  const buckets = buildTimeBuckets(startDate, endDate, granularity);

  if (granularity === 'monthly' && buckets.length === FIGMA_COLLATERAL_MONTHLY.length) {
    return buckets.map((b, idx) => ({
      ...b,
      primary: FIGMA_COLLATERAL_MONTHLY[idx][0],
      secondary: FIGMA_COLLATERAL_MONTHLY[idx][1],
    }));
  }

  const scale = granularity === 'daily' ? 0.06 : granularity === 'yearly' ? 11.4 : 1;
  return buckets.map((b, idx) => {
    const f = seededFactor(idx + 31);
    const primary = Math.max(1, Math.round((74 + idx * 4 + f * 10) * scale));
    const secondary = Math.max(1, Math.round((20 + idx * 1.4 + f * 4) * scale));
    return { ...b, primary, secondary };
  });
}

export const MOCK_COLLATERAL_ITEMS: HorizontalBarItem[] = [
  { label: 'Assets Proposed for Sale', value: 260 },
  { label: 'Assets with Proposed Sale Price', value: 2010 },
  { label: 'Posted', value: 780 },
  { label: 'Sold', value: 530 },
  { label: 'Processed', value: 110 },
  { label: 'TP Processed', value: 40 },
  { label: 'Posting Expired', value: 350 },
  { label: 'Featured Collateral', value: 30 },
  { label: 'Assets with Appraisal File', value: 1540 },
  { label: 'Assets with Photos', value: 1320 },
  {
    label: 'Unapproved / Approved',
    value: 2935,
    splitValue: 55,
    displayLabel: `${formatNumber(55)} / ${formatNumber(2935)}`,
  },
];

// ── Screen 4: Value Statistics (VPA08040001) ─────────────────────────────────

export interface ValueItemRow {
  type: 'NPL Value' | 'Collateral Value';
  item: string;
  amountVnd: number;
}

const FIGMA_VALUE_MONTHLY: [number, number][] = [
  [5420, 790],
  [5710, 845],
  [6010, 910],
  [6290, 965],
  [6480, 1020],
  [6770, 1090],
  [7360, 1180],
];

export function getMockValueTrend(
  startDate: string,
  endDate: string,
  granularity: ChartGranularity,
): DualLinePoint[] {
  const buckets = buildTimeBuckets(startDate, endDate, granularity);

  if (granularity === 'monthly' && buckets.length === FIGMA_VALUE_MONTHLY.length) {
    return buckets.map((b, idx) => ({
      ...b,
      primary: FIGMA_VALUE_MONTHLY[idx][0],
      secondary: FIGMA_VALUE_MONTHLY[idx][1],
    }));
  }

  return buckets.map((b, idx) => {
    const progress = buckets.length > 1 ? idx / (buckets.length - 1) : 1;
    const f = seededFactor(idx + 53);
    const primary = Math.round(5200 + progress * 2160 + (f - 0.5) * 140);
    const secondary = Math.round(760 + progress * 420 + (f - 0.5) * 40);
    return { ...b, primary, secondary };
  });
}

export const MOCK_VALUE_BAR_GROUPS: ValueBarGroup[] = [
  {
    groupTitle: 'NPL Value',
    items: [
      { label: 'Outstanding Principal', value: 4820 },
      { label: 'Off-Balance Outstanding Principal', value: 610 },
      { label: 'Total Unpaid Interest and Fees', value: 1930 },
      { label: 'Unsecured NPL Outstanding Principal', value: 720 },
      { label: 'Unsecured Unpaid Interest and Fees', value: 280 },
      { label: 'Total NPL Amount', value: 7360 },
      { label: 'Sold / Processed NPL Total', value: 1180 },
      { label: 'Sold / Processed Unsecured Total', value: 190 },
      { label: 'TP Processed NPL Total', value: 240 },
    ],
  },
  {
    groupTitle: 'Collateral Value',
    items: [
      { label: 'Total Collateral Value', value: 6930 },
      { label: 'Collateral Value Linked to NPLs', value: 6410 },
      { label: 'Proposed for Sale Collateral Value', value: 980 },
      { label: 'Sold / Processed Value', value: 1460 },
      { label: 'Featured Collateral Value', value: 210 },
      { label: 'Posting Expired Value', value: 1090 },
      { label: 'TP Processed Value', value: 300 },
    ],
  },
];

export const MOCK_VALUE_TABLE_ROWS: ValueItemRow[] = [
  { type: 'NPL Value', item: 'Outstanding Principal', amountVnd: 4_820_600_000_000 },
  { type: 'NPL Value', item: 'Off-Balance Outstanding Principal', amountVnd: 610_200_000_000 },
  { type: 'NPL Value', item: 'Total Unpaid Interest and Fees', amountVnd: 1_930_400_000_000 },
  { type: 'NPL Value', item: 'Unsecured NPL Outstanding Principal', amountVnd: 720_100_000_000 },
  {
    type: 'NPL Value',
    item: 'Unsecured NPL Total Unpaid Interest and Fees',
    amountVnd: 280_300_000_000,
  },
  { type: 'NPL Value', item: 'Total NPL Amount', amountVnd: 7_361_200_000_000 },
  { type: 'NPL Value', item: 'Sold / Processed NPL Total', amountVnd: 1_180_500_000_000 },
  { type: 'NPL Value', item: 'Sold / Processed Unsecured NPL Total', amountVnd: 190_800_000_000 },
  { type: 'NPL Value', item: 'TP Processed NPL Total', amountVnd: 240_600_000_000 },
  { type: 'Collateral Value', item: 'Total Collateral Value', amountVnd: 6_930_100_000_000 },
  {
    type: 'Collateral Value',
    item: 'Collateral Value Linked to NPLs',
    amountVnd: 6_410_700_000_000,
  },
  {
    type: 'Collateral Value',
    item: 'Proposed for Sale Collateral Value',
    amountVnd: 980_400_000_000,
  },
  { type: 'Collateral Value', item: 'Sold / Processed Value', amountVnd: 1_460_900_000_000 },
  { type: 'Collateral Value', item: 'Featured Collateral Value', amountVnd: 210_300_000_000 },
  { type: 'Collateral Value', item: 'Posting Expired Value', amountVnd: 1_090_200_000_000 },
  { type: 'Collateral Value', item: 'TP Processed Value', amountVnd: 300_500_000_000 },
];

// ── Screen 5: Platform Usage Status (VPA08050001) ────────────────────────────

const MOCK_USAGE_BY_INSTITUTION: Top10UsageRow[] = [
  {
    name: 'VAMC',
    nplCount: 1240,
    outstandingPrincipalVnd: 2_480_500_000_000,
    collateralCount: 1890,
    appraisedCollateralValueVnd: 3_120_400_000_000,
  },
  {
    name: 'Agribank',
    nplCount: 410,
    outstandingPrincipalVnd: 745_200_000_000,
    collateralCount: 520,
    appraisedCollateralValueVnd: 980_600_000_000,
  },
  {
    name: 'BIDV',
    nplCount: 322,
    outstandingPrincipalVnd: 612_800_000_000,
    collateralCount: 401,
    appraisedCollateralValueVnd: 815_300_000_000,
  },
  {
    name: 'Vietinbank',
    nplCount: 280,
    outstandingPrincipalVnd: 520_400_000_000,
    collateralCount: 330,
    appraisedCollateralValueVnd: 690_200_000_000,
  },
  {
    name: 'Sacombank',
    nplCount: 198,
    outstandingPrincipalVnd: 390_100_000_000,
    collateralCount: 240,
    appraisedCollateralValueVnd: 510_700_000_000,
  },
  {
    name: 'SHB',
    nplCount: 150,
    outstandingPrincipalVnd: 285_600_000_000,
    collateralCount: 171,
    appraisedCollateralValueVnd: 374_900_000_000,
  },
  {
    name: 'VPBank',
    nplCount: 121,
    outstandingPrincipalVnd: 218_400_000_000,
    collateralCount: 160,
    appraisedCollateralValueVnd: 302_500_000_000,
  },
  {
    name: 'MB',
    nplCount: 88,
    outstandingPrincipalVnd: 164_900_000_000,
    collateralCount: 110,
    appraisedCollateralValueVnd: 229_100_000_000,
  },
  {
    name: 'ACB',
    nplCount: 77,
    outstandingPrincipalVnd: 141_300_000_000,
    collateralCount: 90,
    appraisedCollateralValueVnd: 188_400_000_000,
  },
  {
    name: 'TPBank',
    nplCount: 51,
    outstandingPrincipalVnd: 96_800_000_000,
    collateralCount: 60,
    appraisedCollateralValueVnd: 132_000_000_000,
  },
];

const MOCK_USAGE_BY_PROVINCE: Top10UsageRow[] = [
  {
    name: 'TP. Hồ Chí Minh',
    nplCount: 820,
    outstandingPrincipalVnd: 1_890_400_000_000,
    collateralCount: 1150,
    appraisedCollateralValueVnd: 2_410_800_000_000,
  },
  {
    name: 'Hà Nội',
    nplCount: 760,
    outstandingPrincipalVnd: 1_650_200_000_000,
    collateralCount: 1040,
    appraisedCollateralValueVnd: 2_180_500_000_000,
  },
  {
    name: 'Hải Phòng',
    nplCount: 210,
    outstandingPrincipalVnd: 410_300_000_000,
    collateralCount: 290,
    appraisedCollateralValueVnd: 560_100_000_000,
  },
  {
    name: 'Đà Nẵng',
    nplCount: 180,
    outstandingPrincipalVnd: 365_900_000_000,
    collateralCount: 240,
    appraisedCollateralValueVnd: 495_400_000_000,
  },
  {
    name: 'Cần Thơ',
    nplCount: 120,
    outstandingPrincipalVnd: 230_500_000_000,
    collateralCount: 160,
    appraisedCollateralValueVnd: 318_200_000_000,
  },
  {
    name: 'Bình Dương',
    nplCount: 104,
    outstandingPrincipalVnd: 198_700_000_000,
    collateralCount: 138,
    appraisedCollateralValueVnd: 274_600_000_000,
  },
  {
    name: 'Đồng Nai',
    nplCount: 92,
    outstandingPrincipalVnd: 175_200_000_000,
    collateralCount: 122,
    appraisedCollateralValueVnd: 241_900_000_000,
  },
  {
    name: 'Quảng Ninh',
    nplCount: 78,
    outstandingPrincipalVnd: 149_100_000_000,
    collateralCount: 102,
    appraisedCollateralValueVnd: 205_300_000_000,
  },
  {
    name: 'Khánh Hòa',
    nplCount: 64,
    outstandingPrincipalVnd: 122_400_000_000,
    collateralCount: 86,
    appraisedCollateralValueVnd: 168_700_000_000,
  },
  {
    name: 'No Region',
    nplCount: 52,
    outstandingPrincipalVnd: 94_300_000_000,
    collateralCount: 0,
    appraisedCollateralValueVnd: 0,
  },
];

const MOCK_USAGE_BY_DISTRICT: Top10UsageRow[] = [
  {
    name: 'Quận 1',
    nplCount: 140,
    outstandingPrincipalVnd: 412_500_000_000,
    collateralCount: 190,
    appraisedCollateralValueVnd: 560_200_000_000,
  },
  {
    name: 'Ba Đình',
    nplCount: 120,
    outstandingPrincipalVnd: 358_400_000_000,
    collateralCount: 170,
    appraisedCollateralValueVnd: 482_900_000_000,
  },
  {
    name: 'Hải Châu',
    nplCount: 90,
    outstandingPrincipalVnd: 215_300_000_000,
    collateralCount: 120,
    appraisedCollateralValueVnd: 294_100_000_000,
  },
  {
    name: 'Ngô Quyền',
    nplCount: 70,
    outstandingPrincipalVnd: 168_200_000_000,
    collateralCount: 95,
    appraisedCollateralValueVnd: 231_600_000_000,
  },
  {
    name: 'Ninh Kiều',
    nplCount: 60,
    outstandingPrincipalVnd: 142_700_000_000,
    collateralCount: 80,
    appraisedCollateralValueVnd: 194_500_000_000,
  },
  {
    name: 'Cầu Giấy',
    nplCount: 55,
    outstandingPrincipalVnd: 131_800_000_000,
    collateralCount: 74,
    appraisedCollateralValueVnd: 178_300_000_000,
  },
  {
    name: 'Quận 3',
    nplCount: 48,
    outstandingPrincipalVnd: 118_900_000_000,
    collateralCount: 66,
    appraisedCollateralValueVnd: 162_400_000_000,
  },
  {
    name: 'Hoàn Kiếm',
    nplCount: 44,
    outstandingPrincipalVnd: 112_300_000_000,
    collateralCount: 58,
    appraisedCollateralValueVnd: 149_800_000_000,
  },
  {
    name: 'Quận 7',
    nplCount: 39,
    outstandingPrincipalVnd: 96_400_000_000,
    collateralCount: 52,
    appraisedCollateralValueVnd: 131_200_000_000,
  },
  {
    name: 'No Region',
    nplCount: 31,
    outstandingPrincipalVnd: 68_500_000_000,
    collateralCount: 0,
    appraisedCollateralValueVnd: 0,
  },
];

export function getMockPlatformUsageRows(viewBy: ViewByMode): Top10UsageRow[] {
  if (viewBy === 'province') return MOCK_USAGE_BY_PROVINCE;
  if (viewBy === 'district') return MOCK_USAGE_BY_DISTRICT;
  return MOCK_USAGE_BY_INSTITUTION;
}

export interface SpecialBondsRow {
  vamcAssetNpls: number;
  ofWhichListed: number;
  ratio: number;
}

export interface OnlineAuctionRow {
  notices: number;
  won: number;
  failedDiscontinued: number;
}

export const MOCK_SPECIAL_BONDS_ROW: SpecialBondsRow = {
  vamcAssetNpls: 1240,
  ofWhichListed: 310,
  ratio: 25.0,
};

export const MOCK_ONLINE_AUCTION_ROW: OnlineAuctionRow = {
  notices: 14,
  won: 9,
  failedDiscontinued: 5,
};
