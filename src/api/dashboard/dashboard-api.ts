// Admin Home Dashboard API — DashboardController (/api/v1/dashboard/summary), screen VPA01000001.
// Backend `/api/v1/dashboard/summary` is currently provisional (returns myApprovals, members, homePosting)
// and Statistics endpoints (VPA08010001–VPA08050001) are not deployed yet.
// Hybrid adapter: fetches live `/api/v1/dashboard/summary` and overlays the verified member task counters
// onto the VPA01000001 v0.8 contract; falls back cleanly to mock data on network/permission errors.

import { apiGet } from '@/api/common/api-utils';
import type { ApiResponse } from '@/lib/api/types';
import { getMockDashboardHome } from '@/features/dashboard/dashboard/dashboard-mock';

const BASE = '/api/v1/dashboard';

/** Provisional response returned by GET /api/v1/dashboard/summary. */
export interface DashboardSummaryProvisional {
  myApprovals?: number;
  members?: {
    notReceived?: number;
    supplementRequested?: number;
    assignedToMe?: number;
  } | null;
  homePosting?: {
    nplPosted?: number;
    nplLive?: number;
    collateralPosted?: number;
    collateralLive?: number;
  } | null;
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
  /** Label shown on the Home chip. */
  label: string;
  /** Canonical task name from the My Pending Task Items (All) specification table. */
  specTaskName: string;
  /** Display condition from the specification table. */
  displayCondition: string;
  count: number;
  /** IA menu code used for permission check and tab navigation. */
  targetMenuCode: string;
  /** Fallback componentRegistry key when the server menu tree does not carry menuCode (e.g. dev mode). */
  targetComponentKey: string;
  /** Optional status filter parameters passed to the destination list tab. */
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
  /** Formatted "DD-MM-YYYY HH:MM" captured when the screen opens (no auto-refresh). */
  pendingTasksRetrievedAt: string;
  pendingTasks: PendingTaskItem[];
}

export const getDashboardSummaryProvisional = () =>
  apiGet<DashboardSummaryProvisional>(`${BASE}/summary`);

export const getDashboardHome = async (): Promise<ApiResponse<DashboardHomeData>> => {
  const base = getMockDashboardHome();

  try {
    const res = await getDashboardSummaryProvisional();
    if (res.success && res.data) {
      const members = res.data.members;
      const pendingTasks = base.pendingTasks.map((task) => {
        if (task.id === 'sic-check-signup-docs') {
          return { ...task, count: members ? (members.assignedToMe ?? 0) : 0 };
        }
        if (task.id === 'una-member-awaiting-staff') {
          return { ...task, count: members ? (members.notReceived ?? 0) : 0 };
        }
        return task;
      });

      return {
        success: true,
        status: res.status,
        message: res.message,
        data: { ...base, pendingTasks },
      };
    }
  } catch {
    // Keep mock fallback when the provisional endpoint is unreachable or unauthorized.
  }

  return {
    success: true,
    status: 200,
    message: 'OK',
    data: base,
  };
};
