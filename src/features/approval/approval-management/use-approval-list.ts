import { keepPreviousData } from '@tanstack/react-query';
import type { PageQuery, PageResponse } from '@/api/common/api-utils';
import { getApprovals } from '@/api/common/approval-api';
import type { ApprovalListRow, ApprovalListSearch } from '@/api/common/approval-api';
import { useApiQuery } from '@/hooks/use-api-query';
import { AUTHRT_ALL, AUTHRT_WRITE } from '@/hooks/use-menu-permission';
import { useLocaleStore } from '@/stores/locale-store';
import { useMenuStore } from '@/stores/menu-store';
import { findMenuByKey } from '@/utils/menu-utils';
import { APPROVAL_KEYS } from '../_shared/use-approval';
import { approvalDocumentOf } from './approval-documents';
import type { ApprovalDocument, BusinessType } from './approval-documents';

// Data hooks of Approval Management (VPA10000001) — GET /api/v1/approvals.

export interface ApprovalListItem extends ApprovalDocument {
  item: ApprovalListRow;
  /** Member name, application / contract number, NPL / collateral code or notice number. */
  subject?: string;
  /** Assigned approver of the request. */
  approverEmpNo?: string;
  approverName?: string;
  /** Session status code (INPROGRESS / COMPLETED / REJECTED). */
  status: string;
  /** Localized status label from server, if provided. */
  statusLabel?: string;
  /** Localized document name from server, if provided. */
  documentName?: string;
  /** Localized business type label from server, if provided. */
  businessName?: string;
  /** Decision timestamp (ISO), present for COMPLETED / REJECTED rows. */
  decidedAt?: string;
  /** Whether the signed-in employee can decide this row right now. */
  approvable?: boolean;
}

const EMPTY_PAGE: PageResponse<ApprovalListRow> = {
  content: [],
  page: 1,
  size: 20,
  totalElements: 0,
  totalPages: 0,
};

function toBusinessType(raw?: string | null): BusinessType {
  const normalized = (raw ?? '').toLowerCase();
  if (
    normalized === 'member' ||
    normalized === 'npl' ||
    normalized === 'purchase' ||
    normalized === 'sale' ||
    normalized === 'consulting' ||
    normalized === 'auction'
  ) {
    return normalized;
  }
  return 'member';
}

/** Server-filtered, paginated approval list (VPA10000001). */
export function useApprovalList(search: ApprovalListSearch, query: PageQuery) {
  const locale = useLocaleStore((s) => s.locale);
  const result = useApiQuery<PageResponse<ApprovalListRow>>(
    [...APPROVAL_KEYS.all, 'list', locale, search, query],
    () => getApprovals(search, query),
    {
      placeholderData: keepPreviousData,
      staleTime: 0,
      refetchOnMount: 'always',
    },
  );

  const pageData = result.data ?? EMPTY_PAGE;
  const rows: ApprovalListItem[] = pageData.content.map((item) => {
    const doc = approvalDocumentOf(item.atrzProcCd);
    const business = doc?.business ?? toBusinessType(item.businessType);
    const document = doc?.document ?? 'applicationReceipt';
    const subject = item.subject || item.srvcCtrtNo || item.srvcAplyNo || item.atrzTrgtId;
    return {
      item,
      business,
      document,
      subject,
      approverEmpNo: item.approverEmpNo,
      approverName: item.approverEmpNm,
      status: item.atrzSttsCd || 'INPROGRESS',
      statusLabel: item.atrzSttsNm,
      documentName: item.documentNm,
      businessName: item.businessTypeNm,
      decidedAt: item.decidedAt,
      approvable: item.approvable,
    };
  });

  return {
    rows,
    total: pageData.totalElements,
    page: pageData.page || query.page,
    isFetching: result.isFetching,
    refetch: result.refetch,
  };
}

/**
 * Fallback menu permission check when a row omits `approvable`.
 */
export function useCanDecide(): (menuCd?: string) => boolean {
  const serverMenus = useMenuStore((s) => s.serverMenus);
  return (menuCd) => {
    if (!menuCd) return true;
    const permType = findMenuByKey(serverMenus, menuCd)?.permType;
    return permType === AUTHRT_WRITE || permType === AUTHRT_ALL;
  };
}
