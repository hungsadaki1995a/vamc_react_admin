// Admin Home Dashboard API — DashboardController (/api/v1/dashboard/statistics, /api/v1/dashboard/tasks), screen VPA01000001.

import dayjs from 'dayjs';
import { apiGet } from '@/api/common/api-utils';
import type { ApiResponse } from '@/lib/api/types';

const BASE = '/api/v1/dashboard';

/** Raw card item returned by GET /api/v1/dashboard/statistics. */
export interface DashboardStatCardDto {
  cardCd: 'TOTAL_MEMBERS' | 'FULL_MEMBERS' | 'POSTED_NPLS' | 'TOTAL_NPL_AMOUNT' | string;
  cardNm: string;
  value: number | null;
  menuCd: string;
  accessible: boolean;
}

export interface DashboardMonthlyRegDto {
  month: string; // YYYY-MM
  individual: number;
  foreigner: number;
  organization: number;
  total: number;
}

export interface DashboardMonthlyNplDto {
  month: string; // YYYY-MM
  posted: number;
  sold: number;
}

export interface DashboardRankItemDto {
  code: string;
  name: string;
  count: number;
}

export interface DashboardRankBlockDto {
  menuCd: string;
  accessible: boolean;
  items: DashboardRankItemDto[];
}

/** Response body of GET /api/v1/dashboard/statistics. */
export interface DashboardStatisticsDto {
  aggregated: boolean;
  asOfDt?: string | null; // YYYY-MM-DD
  delayed?: boolean;
  estimated?: boolean;
  cards?: DashboardStatCardDto[];
  monthlyRegistrations?: DashboardMonthlyRegDto[];
  monthlyNpls?: DashboardMonthlyNplDto[];
  nplItems?: DashboardRankBlockDto | null;
  topInstitutions?: DashboardRankBlockDto | null;
}

/** Raw task item returned by GET /api/v1/dashboard/tasks. */
export interface DashboardTaskItemDto {
  roleCd: 'STAFF' | 'APPROVER' | 'UNASSIGNED' | string;
  roleNm: string;
  taskCd: string;
  taskNm: string;
  businessTypeNm?: string | null;
  count: number;
  menuCd: string;
  listParams?: Record<string, string>;
}

/** Response body of GET /api/v1/dashboard/tasks. */
export interface DashboardTasksDto {
  retrievedAt?: string | null;
  items?: DashboardTaskItemDto[];
}

/** Aggregation availability state for Blocks 1–8 (per VPA01000001 Exception States). */
export type DashboardAggregationState = 'ready' | 'before_aggregation' | 'delayed';

/** Target statistics screen code for KPI cards and chart header links. */
export type DashboardStatsMenuCode = 'A08010000' | 'A08020000' | 'A08040000' | 'A08050000';

export interface DashboardKpiItem {
  id: 'totalMembers' | 'fullMembers' | 'postedNpls' | 'totalNplAmount';
  label: string;
  /** Null when statistics have never been aggregated (renders "-"). */
  value: number | null;
  unit: string;
  targetMenuCode: DashboardStatsMenuCode;
  targetComponentKey: string;
  /** Server-reported permission for the target statistics menu. */
  accessible: boolean;
}

export interface MonthlyRegistrationPoint {
  /** Short x-axis label, e.g. "07". */
  monthLabel: string;
  /** Tooltip title in MM-YYYY format, e.g. "11-2026". */
  tooltipMonth: string;
  individual: number;
  foreigner: number;
  organization: number;
}

export interface MonthlyNplTrendPoint {
  /** Short x-axis label, e.g. "07". */
  monthLabel: string;
  /** Tooltip title in MM-YYYY format, e.g. "11-2026". */
  tooltipMonth: string;
  postedNpls: number;
  soldNpls: number;
}

export interface HorizontalRankItem {
  id: string;
  label: string;
  count: number;
}

/** Role badge classification for My Pending Tasks (Block 9). */
export type PendingTaskRole = 'STAFF_IN_CHARGE' | 'APPROVER' | 'UNASSIGNED';

export interface PendingTaskItem {
  id: string;
  role: PendingTaskRole;
  /** Localized role badge label from server. */
  roleLabel?: string;
  /** Label shown on the Home chip. */
  label: string;
  /** Canonical task name for fallback tab title. */
  specTaskName: string;
  /** Tooltip text. */
  displayCondition: string;
  count: number;
  /** IA menu code used for permission check and tab navigation. */
  targetMenuCode: string;
  /** Fallback componentRegistry key when the server menu tree does not carry menuCode. */
  targetComponentKey: string;
  /** Filter parameters passed directly to the destination list tab. */
  targetParams?: Record<string, unknown>;
}

export interface DashboardHomeData {
  aggregationState: DashboardAggregationState;
  /** Formatted "DD-MM-YYYY 24:00" or null before first aggregation. */
  asOfTimestamp: string | null;
  kpis: DashboardKpiItem[];
  monthlyUserRegistrations: MonthlyRegistrationPoint[];
  monthlyPostedAndSoldNpls: MonthlyNplTrendPoint[];
  nplInfoCountByItem: HorizontalRankItem[];
  top5CreditInstitutions: HorizontalRankItem[];
  systemStatsAccessible: boolean;
  nplStatsAccessible: boolean;
  platformUsageAccessible: boolean;
  /** Formatted "DD-MM-YYYY HH:MM" captured when the screen opens (no auto-refresh). */
  pendingTasksRetrievedAt: string;
  pendingTasks: PendingTaskItem[];
}

const CARD_META: Record<
  string,
  {
    id: DashboardKpiItem['id'];
    defaultLabel: string;
    unit: string;
    targetMenuCode: DashboardStatsMenuCode;
    targetComponentKey: string;
    divisor?: number;
  }
> = {
  TOTAL_MEMBERS: {
    id: 'totalMembers',
    defaultLabel: 'Total Members',
    unit: 'members',
    targetMenuCode: 'A08010000',
    targetComponentKey: 'SystemStatistics',
  },
  FULL_MEMBERS: {
    id: 'fullMembers',
    defaultLabel: 'Full Members',
    unit: 'members',
    targetMenuCode: 'A08010000',
    targetComponentKey: 'SystemStatistics',
  },
  POSTED_NPLS: {
    id: 'postedNpls',
    defaultLabel: 'Posted NPLs',
    unit: 'NPLs',
    targetMenuCode: 'A08020000',
    targetComponentKey: 'NplInfoStatistics',
  },
  TOTAL_NPL_AMOUNT: {
    id: 'totalNplAmount',
    defaultLabel: 'Total NPL Amount',
    unit: 'tỷ VND',
    targetMenuCode: 'A08040000',
    targetComponentKey: 'ValueStatistics',
    divisor: 1_000_000_000,
  },
};

const CARD_ORDER = ['TOTAL_MEMBERS', 'FULL_MEMBERS', 'POSTED_NPLS', 'TOTAL_NPL_AMOUNT'] as const;

const MENU_COMPONENT_FALLBACK: Record<string, string> = {
  A03010000: 'MemberList',
  A04020000: 'NplManagement',
  A05010100: 'PurchaseApplicationManagement',
  A05010200: 'SaleApplicationManagement',
  A05010300: 'ConsultingApplicationManagement',
  A05020100: 'PurchaseContractManagement',
  A05020200: 'SaleContractManagement',
  A05020300: 'ConsultingContractManagement',
  A06050100: 'AuctionManagement',
  A06050200: 'BidderManagement',
  A06050300: 'LiveAuctionManagement',
  A07030300: 'OnlineAuctionNoticeManagement',
  A07040000: 'InquiryManagement',
  A10000000: 'ApprovalManagement',
};

function formatAsOf(asOfDt?: string | null): string | null {
  if (!asOfDt) return null;
  const parsed = dayjs(asOfDt);
  return parsed.isValid() ? `${parsed.format('DD-MM-YYYY')} 24:00` : `${asOfDt} 24:00`;
}

function formatMonthParts(month: string): { monthLabel: string; tooltipMonth: string } {
  const [yyyy, mm] = month.split('-');
  if (yyyy && mm) {
    return { monthLabel: mm, tooltipMonth: `${mm}-${yyyy}` };
  }
  return { monthLabel: month, tooltipMonth: month };
}

function formatRetrievedAt(retrievedAt?: string | null): string {
  if (!retrievedAt) return dayjs().format('DD-MM-YYYY HH:mm');
  const parsed = dayjs(retrievedAt);
  return parsed.isValid() ? parsed.format('DD-MM-YYYY HH:mm') : retrievedAt;
}

function mapRole(roleCd: string): PendingTaskRole {
  if (roleCd === 'APPROVER') return 'APPROVER';
  if (roleCd === 'UNASSIGNED') return 'UNASSIGNED';
  return 'STAFF_IN_CHARGE';
}

export const getDashboardStatistics = () => apiGet<DashboardStatisticsDto>(`${BASE}/statistics`);

export const getDashboardTasks = () => apiGet<DashboardTasksDto>(`${BASE}/tasks`);

export const getDashboardHome = async (): Promise<ApiResponse<DashboardHomeData>> => {
  const [statsRes, tasksRes] = await Promise.all([getDashboardStatistics(), getDashboardTasks()]);

  if (!statsRes.success || !statsRes.data) {
    return {
      success: false,
      status: statsRes.status,
      message: statsRes.message || 'Failed to load dashboard statistics.',
      data: null,
    };
  }

  const stats = statsRes.data;
  const tasks = tasksRes.success && tasksRes.data ? tasksRes.data : null;

  const aggregationState: DashboardAggregationState = !stats.aggregated
    ? 'before_aggregation'
    : stats.delayed
      ? 'delayed'
      : 'ready';

  const cardByCode = new Map((stats.cards ?? []).map((card) => [card.cardCd, card]));
  const kpis: DashboardKpiItem[] = CARD_ORDER.map((code) => {
    const meta = CARD_META[code];
    const dto = cardByCode.get(code);
    const rawValue = stats.aggregated && dto?.value != null ? dto.value : null;
    const value = rawValue !== null && meta.divisor ? rawValue / meta.divisor : rawValue;
    return {
      id: meta.id,
      label: dto?.cardNm || meta.defaultLabel,
      value,
      unit: meta.unit,
      targetMenuCode: (dto?.menuCd as DashboardStatsMenuCode) || meta.targetMenuCode,
      targetComponentKey: meta.targetComponentKey,
      accessible: dto?.accessible ?? false,
    };
  });

  const monthlyUserRegistrations: MonthlyRegistrationPoint[] = stats.aggregated
    ? (stats.monthlyRegistrations ?? []).map((pt) => {
        const { monthLabel, tooltipMonth } = formatMonthParts(pt.month);
        return {
          monthLabel,
          tooltipMonth,
          individual: pt.individual ?? 0,
          foreigner: pt.foreigner ?? 0,
          organization: pt.organization ?? 0,
        };
      })
    : [];

  const monthlyPostedAndSoldNpls: MonthlyNplTrendPoint[] = stats.aggregated
    ? (stats.monthlyNpls ?? []).map((pt) => {
        const { monthLabel, tooltipMonth } = formatMonthParts(pt.month);
        return {
          monthLabel,
          tooltipMonth,
          postedNpls: pt.posted ?? 0,
          soldNpls: pt.sold ?? 0,
        };
      })
    : [];

  const nplInfoCountByItem: HorizontalRankItem[] = stats.aggregated
    ? (stats.nplItems?.items ?? []).map((item) => ({
        id: item.code,
        label: item.name,
        count: item.count ?? 0,
      }))
    : [];

  const top5CreditInstitutions: HorizontalRankItem[] = stats.aggregated
    ? (stats.topInstitutions?.items ?? []).map((item) => ({
        id: item.code,
        label: item.name,
        count: item.count ?? 0,
      }))
    : [];

  const systemCard = cardByCode.get('TOTAL_MEMBERS') ?? cardByCode.get('FULL_MEMBERS');
  const systemStatsAccessible = systemCard?.accessible ?? false;
  const nplStatsAccessible = stats.nplItems?.accessible ?? false;
  const platformUsageAccessible = stats.topInstitutions?.accessible ?? false;

  const pendingTasks: PendingTaskItem[] = (tasks?.items ?? []).map((item, idx) => {
    const label = item.businessTypeNm ? `${item.taskNm} (${item.businessTypeNm})` : item.taskNm;
    return {
      id: `${item.roleCd}-${item.taskCd}-${item.menuCd}-${idx}`,
      role: mapRole(item.roleCd),
      roleLabel: item.roleNm,
      label,
      specTaskName: item.taskNm,
      displayCondition: label,
      count: item.count ?? 0,
      targetMenuCode: item.menuCd,
      targetComponentKey: MENU_COMPONENT_FALLBACK[item.menuCd] ?? item.menuCd,
      targetParams: item.listParams,
    };
  });

  return {
    success: true,
    status: statsRes.status ?? 200,
    message: statsRes.message || 'OK',
    data: {
      aggregationState,
      asOfTimestamp: stats.aggregated ? formatAsOf(stats.asOfDt) : null,
      kpis,
      monthlyUserRegistrations,
      monthlyPostedAndSoldNpls,
      nplInfoCountByItem,
      top5CreditInstitutions,
      systemStatsAccessible,
      nplStatsAccessible,
      platformUsageAccessible,
      pendingTasksRetrievedAt: formatRetrievedAt(tasks?.retrievedAt),
      pendingTasks,
    },
  };
};
