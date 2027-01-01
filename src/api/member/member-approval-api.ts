import { apiPost, apiPut } from '@/api/common/api-utils';
import { getApprovalCandidates } from '@/api/common/approval-api';

// Member sign-up API — MemberApprovalController (`/api/v1/members/{mbrNo}/…`), process PROC_MBR_JOIN, guard menu
// A03010000. Member Process (Figma v0.8): the Receiver assigns the Staff in Charge, who approves or rejects.

export const MEMBER_JOIN_PROCESS = 'PROC_MBR_JOIN';
/** Step whose employees can be assigned as Staff in Charge. */
export const MEMBER_JOIN_OFFICER_STEP = 2;

export interface ApprovalCandidate {
  empNo: string;
  empNm: string;
  jbpsNm?: string;
  roleNm?: string;
}

const member = (mbrNo: string) => `/api/v1/members/${encodeURIComponent(mbrNo)}`;

/**
 * Employees who can hold the given step of the member sign-up process. With `atrzHstryId` (a session in
 * progress) the server uses the roles snapshotted when the session started, the same roles it checks on
 * save, so editing the process mid-session does not shift the list.
 */
export const getMemberApprovalCandidates = (stpNo: number, atrzHstryId?: string | null) =>
  getApprovalCandidates({
    atrzProcCd: MEMBER_JOIN_PROCESS,
    stpNo,
    ...(atrzHstryId ? { atrzHstryId } : {}),
  });

/** Approve a pending sign-up: active at once, General Member, or Full Member with a registered payment. */
export const approveMemberApplication = (mbrNo: string) =>
  apiPost<unknown>(`${member(mbrNo)}/documents`, { documentsComplete: 'Y' });

/** Reject a pending sign-up with a reason: the applicant is mailed and re-applies to the same Staff in Charge. */
export const rejectMemberApplication = (mbrNo: string, supplementNote: string) =>
  apiPost<unknown>(`${member(mbrNo)}/supplement-request`, { supplementNote });

/**
 * Set the Staff in Charge. Works in every state except deleted: while none is assigned it needs the receipt role;
 * afterwards it changes the staff. The new staff gets an e-mail.
 */
export const assignMemberOfficer = (mbrNo: string, assigneeEmpNo: string) =>
  apiPut<unknown>(`${member(mbrNo)}/approvals/assignee`, { assigneeEmpNo });
