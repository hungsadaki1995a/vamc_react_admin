import { keepPreviousData } from '@tanstack/react-query';
import { useApiQuery } from '@/hooks/use-api-query';
import { useApiAction, useApiDownload } from '@/hooks/use-api-action';
import {
  changeTradeApplicationOfficer,
  downloadTradeApplicationsExcel,
  getTradeApplication,
  getTradeApplicationReport,
  getTradeApplications,
  receiptTradeApplication,
  requestTradeApplicationApproval,
} from '@/api/trade/trade-api';
import type {
  TradeAppKind,
  TradeApplicationDetail,
  TradeApplicationListItem,
  TradeApplicationReport,
  TradeApplicationSearch,
} from '@/api/trade/trade-api';
import type { ApprovalRequestBody } from '@/api/common/approval-api';
import type { PageQuery, PageResponse } from '@/api/common/api-utils';

// Data hooks of the trade application board — the board never calls the API itself.

export const TRADE_APPLICATION_KEYS = {
  all: ['trade', 'applications'] as const,
  lists: ['trade', 'applications', 'list'] as const,
  list: (
    kind: TradeAppKind,
    search: TradeApplicationSearch,
    page: number,
    size: number,
    sort?: Pick<PageQuery, 'sortBy' | 'sortDirection'>,
  ) => ['trade', 'applications', 'list', kind, search, page, size, sort] as const,
  details: ['trade', 'applications', 'detail'] as const,
  detail: (kind: TradeAppKind, id: string | null) =>
    ['trade', 'applications', 'detail', kind, id] as const,
  report: (kind: TradeAppKind, id: string | null) =>
    ['trade', 'applications', 'report', kind, id] as const,
};

/** A write changes the row, the detail and the approval inbox (common approval hooks). */
export const AFTER_WRITE = [TRADE_APPLICATION_KEYS.all, ['approval']];

/** Paged service application list of one kind. */
export function useTradeApplications(
  kind: TradeAppKind,
  search: TradeApplicationSearch,
  page: number,
  size: number,
  sort?: Pick<PageQuery, 'sortBy' | 'sortDirection'>,
) {
  return useApiQuery<PageResponse<TradeApplicationListItem>>(
    TRADE_APPLICATION_KEYS.list(kind, search, page, size, sort),
    () => getTradeApplications(kind, search, page, size, sort),
    { placeholderData: keepPreviousData },
  );
}

/** One service application; skipped while `id` is empty. `fresh` reads it again on mount even when cached. */
export function useTradeApplication(kind: TradeAppKind, id: string | null, fresh = false) {
  return useApiQuery<TradeApplicationDetail>(
    TRADE_APPLICATION_KEYS.detail(kind, id),
    () => getTradeApplication(kind, id as string),
    { enabled: !!id, refetchOnMount: fresh ? 'always' : true },
  );
}

/** Printed application form report data (VPA020600P01); skipped while `id` is empty. */
export function useTradeApplicationReport(kind: TradeAppKind, id: string | null) {
  return useApiQuery<TradeApplicationReport>(
    TRADE_APPLICATION_KEYS.report(kind, id),
    () => getTradeApplicationReport(kind, id as string),
    { enabled: !!id },
  );
}

export interface TradeApplicationOfficerVariables {
  kind: TradeAppKind;
  id: string;
  tkcgEmpNo: string;
}

/** I7 / M7: receipt with the officer in charge (RCPT → PRCS). */
export function useReceiptTradeApplication() {
  return useApiAction(
    ({ kind, id, tkcgEmpNo }: TradeApplicationOfficerVariables) =>
      receiptTradeApplication(kind, id, tkcgEmpNo),
    {
      invalidate: AFTER_WRITE,
    },
  );
}

/** Officer change (PUT /{id}/officer). */
export function useChangeTradeApplicationOfficer() {
  return useApiAction(
    ({ kind, id, tkcgEmpNo }: TradeApplicationOfficerVariables) =>
      changeTradeApplicationOfficer(kind, id, tkcgEmpNo),
    { invalidate: AFTER_WRITE },
  );
}

/** I11-3: the officer asks for the receipt approval. */
export function useRequestTradeApplicationApproval() {
  return useApiAction(
    ({ kind, id, body }: { kind: TradeAppKind; id: string; body: ApprovalRequestBody }) =>
      requestTradeApplicationApproval(kind, id, body),
    { invalidate: AFTER_WRITE },
  );
}

export interface DownloadTradeApplicationsExcelVariables {
  kind: TradeAppKind;
  search: TradeApplicationSearch;
}

export function useDownloadTradeApplicationsExcel() {
  return useApiDownload(({ kind, search }: DownloadTradeApplicationsExcelVariables) =>
    downloadTradeApplicationsExcel(kind, search as Record<string, unknown>),
  );
}
