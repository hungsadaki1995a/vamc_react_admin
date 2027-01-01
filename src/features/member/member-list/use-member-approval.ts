import { useApiQuery } from '@/hooks/use-api-query';
import { useApiAction } from '@/hooks/use-api-action';
import {
  approveMemberApplication,
  assignMemberOfficer,
  getMemberApprovalCandidates,
  rejectMemberApplication,
} from '@/api/member/member-approval-api';
import type { ApprovalCandidate } from '@/api/member/member-approval-api';

// Data hooks of the member sign-up review in Edit Member (VPA030100P01) — the popup never calls the API itself.

const MEMBER_APPROVAL_KEYS = {
  all: ['member', 'approval'] as const,
  candidates: (stpNo: number | null, atrzHstryId: string | null) =>
    ['member', 'approval', 'candidates', stpNo, atrzHstryId] as const,
};

/** Every write changes the member row and its detail, which `use-members.ts` caches under these keys. */
const AFTER_WRITE = [MEMBER_APPROVAL_KEYS.all, ['members'], ['memberDetail']];

/** Employees selectable for a step of the member's session; skipped while `stpNo` is null. */
export function useMemberApprovalCandidates(
  stpNo: number | null,
  atrzHstryId: string | null = null,
) {
  return useApiQuery<ApprovalCandidate[]>(
    MEMBER_APPROVAL_KEYS.candidates(stpNo, atrzHstryId),
    () => getMemberApprovalCandidates(stpNo as number, atrzHstryId),
    { enabled: stpNo !== null },
  );
}

/** Status Active of the Edit Member popup: the Staff in Charge approves the application. */
export function useApproveMemberApplication() {
  return useApiAction((mbrNo: string) => approveMemberApplication(mbrNo), {
    invalidate: AFTER_WRITE,
  });
}

/** Status Rejected of the Edit Member popup. */
export function useRejectMemberApplication() {
  return useApiAction(
    ({ mbrNo, reason }: { mbrNo: string; reason: string }) =>
      rejectMemberApplication(mbrNo, reason),
    { invalidate: AFTER_WRITE },
  );
}

export function useAssignMemberOfficer() {
  return useApiAction(
    ({ mbrNo, assigneeEmpNo }: { mbrNo: string; assigneeEmpNo: string }) =>
      assignMemberOfficer(mbrNo, assigneeEmpNo),
    { invalidate: AFTER_WRITE },
  );
}
