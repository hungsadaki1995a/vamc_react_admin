import { useQueries } from '@tanstack/react-query';
import { useApiQuery } from '@/hooks/use-api-query';
import { AUTHRT_ALL, AUTHRT_WRITE } from '@/hooks/use-menu-permission';
import { useAuthStore } from '@/stores/auth-store';
import { useMenuStore } from '@/stores/menu-store';
import { findMenuByKey } from '@/utils/menu-utils';
import { approverStepOf, getApprovalDetail, getApprovalInbox } from '@/api/common/approval-api';
import type { ApprovalDetail, ApprovalInboxItem } from '@/api/common/approval-api';
import { APPROVAL_KEYS } from '../_shared/use-approval';
import { approvalDocumentOf } from './approval-documents';
import type { ApprovalDocument } from './approval-documents';

// Data hooks of Approval Management (VPA10000001) — the screen never calls the API itself.
//
// The screen is meant to list every approval item to anyone who may open this menu, while only the assigned
// approver decides one.
//
// TODO(schema): the backend has no list of all approvals. GET /approvals/inbox only answers the sessions waiting
// for the signed-in employee, so other approvers' items and decided ones (Rejected, Approved) cannot be listed,
// and there is no search by date, document or business type: the screen reads the whole inbox and filters it
// here. Replace `useApprovalList` when a list endpoint exists; it must send each row's approver.

/** Largest page the backend accepts. */
const PAGE = 100;

async function getWholeInbox() {
  const items: ApprovalInboxItem[] = [];
  for (let page = 1; ; page++) {
    const response = await getApprovalInbox({}, { page, size: PAGE });
    if (!response.success || !response.data) return { ...response, success: false, data: null };
    items.push(...response.data.content);
    if (page >= response.data.totalPages || !response.data.content.length) {
      return { ...response, data: items };
    }
  }
}

async function readDetail(atrzHstryId: string): Promise<ApprovalDetail> {
  const response = await getApprovalDetail(atrzHstryId);
  if (!response.success || !response.data) throw new Error(response.message);
  return response.data;
}

export interface ApprovalListItem extends ApprovalDocument {
  item: ApprovalInboxItem;
  /** Member name, application / contract number, NPL / collateral code or notice number. */
  subject?: string;
  /** Assigned approver of the request. */
  approverEmpNo?: string;
  approverName?: string;
}

/** Approval requests of the design that wait for the signed-in employee as approver. */
export function useApprovalList() {
  const me = useAuthStore((s) => s.user);
  const inbox = useApiQuery<ApprovalInboxItem[]>([...APPROVAL_KEYS.inbox, 'all'], getWholeInbox, {
    staleTime: 0,
    gcTime: 0,
    refetchOnMount: 'always',
  });

  // Earlier steps (receiver, officer) also sit in the inbox; they are not approval requests yet.
  const listed = (inbox.data ?? []).flatMap((item) => {
    const document = approvalDocumentOf(item.atrzProcCd);
    return document && item.nowStpNo === approverStepOf(item.atrzProcCd)
      ? [{ item, ...document }]
      : [];
  });

  // The inbox sends no member name: read it from the session of each member row.
  const members = listed.filter((row) => row.business === 'member');
  const details = useQueries({
    queries: members.map(({ item }) => ({
      queryKey: APPROVAL_KEYS.detail(item.atrzHstryId),
      queryFn: () => readDetail(item.atrzHstryId),
      staleTime: 0,
      refetchOnMount: 'always' as const,
    })),
  });
  const memberNames = new Map(
    members.map(({ item }, i) => [item.atrzHstryId, details[i]?.data?.target?.mbrNm]),
  );

  const rows: ApprovalListItem[] = listed.map((row) => {
    const { item } = row;
    const subject =
      row.business === 'member'
        ? memberNames.get(item.atrzHstryId)
        : row.business === 'npl' || row.business === 'auction'
          ? item.atrzTrgtId
          : item.srvcCtrtNo || item.srvcAplyNo;
    // An inbox item at the approver step is assigned to the signed-in employee.
    return { ...row, subject, approverEmpNo: me?.usrId, approverName: me?.usrNm };
  });

  return { rows, isFetching: inbox.isFetching, refetch: inbox.refetch };
}

/**
 * A decision is checked against the menu that owns the target (e.g. A05010200), not against this screen, whose
 * menu is usually read-only. An item without such a menu is left to the server's check.
 */
export function useCanDecide(): (menuCd?: string) => boolean {
  const serverMenus = useMenuStore((s) => s.serverMenus);
  return (menuCd) => {
    if (!menuCd) return true;
    const permType = findMenuByKey(serverMenus, menuCd)?.permType;
    return permType === AUTHRT_WRITE || permType === AUTHRT_ALL;
  };
}
