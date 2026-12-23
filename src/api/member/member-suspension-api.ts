import { apiPut } from "@/api/common/api-utils";

// Member suspension API — MemberController (/api/v1/members/{mbrNo}/suspend, /unsuspend),
// guard menu A03010000, screens VPA030100P02 / VPA030100P04.

/** Server error codes the screens react to. */
export const MEMBER_SUSPENSION_ERRORS = {
  notActive: "MBR029",
  notSuspended: "MBR030",
} as const;

const member = (mbrNo: string) =>
  `/api/v1/members/${encodeURIComponent(mbrNo)}`;

/** Suspends an Active member immediately without approval (409 MBR029 when not Active). */
export const suspendMember = (mbrNo: string, reason: string) =>
  apiPut<unknown>(`${member(mbrNo)}/suspend`, { reason });

/** Unsuspends a Suspended member back to Active (409 MBR030 when not Suspended). */
export const unsuspendMember = (mbrNo: string) =>
  apiPut<unknown>(`${member(mbrNo)}/unsuspend`);
