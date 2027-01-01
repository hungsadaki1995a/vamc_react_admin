import { useApiAction } from '@/hooks/use-api-action';
import {
  approveMemberApplication,
  assignMemberOfficer,
  rejectMemberApplication,
  resubmitPaperApplication,
} from '@/api/member/member-approval-api';

// Data hooks of the member sign-up review in Edit Member (VPA030100P01) — the popup never calls the API itself.

/** Every write changes the member row and its detail, which `use-members.ts` caches under these keys. */
const AFTER_WRITE = [['members'], ['memberDetail']];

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

/** Corrected documents saved in Edit Member: a rejected paper application waits for approval again. */
export function useResubmitPaperApplication() {
  return useApiAction(
    ({ mbrNo, files }: { mbrNo: string; files: File[] }) => resubmitPaperApplication(mbrNo, files),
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
