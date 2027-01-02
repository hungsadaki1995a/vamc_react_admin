import { apiPost, apiPut } from '@/api/common/api-utils';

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

/** Approve a pending sign-up: active at once, General Member, or Full Member with a registered payment. */
export const approveMemberApplication = (mbrNo: string) =>
  apiPost<unknown>(`${member(mbrNo)}/documents`, { documentsComplete: 'Y' });

/** Reject a pending sign-up with a reason: the applicant is mailed and re-applies to the same Staff in Charge. */
export const rejectMemberApplication = (mbrNo: string, supplementNote: string) =>
  apiPost<unknown>(`${member(mbrNo)}/supplement-request`, { supplementNote });

/**
 * Corrected documents of a rejected paper application: returns it to Pending Approval for the same Staff in Charge.
 * Refused for an application sent on the user web (MBR048): its applicant re-applies there.
 */
export const resubmitPaperApplication = (mbrNo: string, files: File[]) => {
  const body = new FormData();
  files.forEach((file) => body.append('files', file));
  return apiPost<unknown>(`${member(mbrNo)}/documents/files`, body);
};

/**
 * Set the Staff in Charge. Works in every state except deleted: while none is assigned it needs the receipt role;
 * afterwards it changes the staff. The new staff gets an e-mail.
 */
export const assignMemberOfficer = (mbrNo: string, assigneeEmpNo: string) =>
  apiPut<unknown>(`${member(mbrNo)}/approvals/assignee`, { assigneeEmpNo });
