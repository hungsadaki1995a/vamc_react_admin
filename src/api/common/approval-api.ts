import { apiGet, apiPost } from '@/api/common/api-utils';
import type { PageQuery, PageResponse } from '@/api/common/api-utils';

// Common approval API — ApprovalController (/api/v1/approvals): inbox, session detail, step candidates,
// approver decision. Screens VPA10000001 (Approval Management) and the common popups VPA020100P01–0400P01,
// VPA020500P01. Approval requests are sent by each module (POST …/approval of applications, contracts, …).

/** Inbox filter by process kind; `other` = every process that is not member / sale / purchase / consulting. */
export type ApprovalInboxKind = 'member' | 'sale' | 'purchase' | 'consulting' | 'other';
/** Session status (ATRZ_HSTRY.ATRZ_STTS_CD). */
export type ApprovalSessionStatus = 'INPROGRESS' | 'COMPLETED' | 'REJECTED' | string;
/** Step status of the timeline. */
export type ApprovalStepStatus = 'WAITING' | 'INPROGRESS' | 'APPROVED' | 'REJECTED' | string;
/** Screen that owns the approval target (navigation hint of an inbox row). */
export type ApprovalTargetScreen =
  | 'APPLICATION'
  | 'CONTRACT'
  | 'TERMINATION'
  | 'CONSULTING_REPORT'
  | 'MEMBER_SIGNUP';

export interface ApprovalStep {
  stpNo: number;
  /** RCPT, PRCS, 1ST_ATRZ. */
  stpNm: string;
  status: ApprovalStepStatus;
  empNo?: string;
  empNm?: string;
  /** ISO date-time. */
  processedAt?: string;
  /** Comment, or the rejection reason of a rejected step. */
  comment?: string;
}

/** Business summary of the approval target (GET /approvals/{id} `target`); empty fields are omitted. */
export interface ApprovalTargetSummary {
  /** Readable number: application / contract number, member number for members, else the key. */
  atrzTrgtNo?: string;
  srvcAplyId?: string;
  srvcAplyNo?: string;
  srvcCtrtCd?: string;
  srvcCtrtNo?: string;
  /** CTRT_DSPSL_MDT, CTRT_PUR_MDT, CTRT_CNSLT, annex types. */
  ctrtSeCd?: string;
  /** Main contract number of an annex. */
  mstCtrtNo?: string;
  mbrNo?: string;
  mbrNm?: string;
  /** Member status before and after a deletion / restoration; omitted when it can no longer be told. */
  bfrMbrSttsNm?: string;
  aftrMbrSttsNm?: string;
  bndLotYn?: 'Y' | 'N';
  bndCd?: string;
  bndLotId?: string;
  bndLotNm?: string;
  totEvlAmt?: number;
  crncCd?: string;
  /** Contract PRP_PRC, or the application's desired price. */
  prpPrc?: number;
  /** LUMP, AFTR, STAG. */
  feeClclnMthCd?: string;
  feeAmt?: number;
}

export interface ApprovalDetail {
  atrzHstryId: string;
  /** APR-YY-NNNN; omitted for sessions without one (only trade sessions are numbered). */
  atrzNo?: string;
  atrzProcCd: string;
  atrzProcNm?: string;
  /** SRVC_APLY, SRVC_CTRT, CTRT_END, MBR, … */
  atrzTrgtSeCd?: string;
  atrzTrgtId?: string;
  nowStpNo?: number;
  atrzSttsCd: ApprovalSessionStatus;
  atrzCmptnDt?: string;
  /** Employee recorded when the session was opened: the receiver, or the assigned approver without a receipt step. */
  rtsoEmpNo?: string;
  rtsoDt?: string;
  /** Readable number of the target (falls back to the key on the server). */
  atrzTrgtNo?: string;
  target?: ApprovalTargetSummary;
  /** 1 + the requests of the same document rejected since it was last approved. */
  atrzRound?: number;
  /** Rejection reason of the previous round. */
  prevRjctRsnCn?: string;
  steps?: ApprovalStep[];
}

export interface ApprovalInboxItem {
  atrzHstryId: string;
  /** APR-YY-NNNN; omitted for sessions without one (only trade sessions are numbered). */
  atrzNo?: string;
  atrzProcCd: string;
  atrzProcNm?: string;
  atrzTrgtSeCd?: string;
  atrzTrgtId?: string;
  nowStpNo?: number;
  stpNm?: string;
  /** Who decided the step before the current one (the session starter while it is at its first step). */
  requesterEmpNo?: string;
  requesterEmpNm?: string;
  requestedAt?: string;
  assignedAt?: string;
  /** MEMBER, SALE, PURCHASE, CONSULTING, OTHER. */
  processKind?: string;
  targetScreen?: ApprovalTargetScreen;
  /** Admin menu that owns the target (A05010200, …). */
  menuCd?: string;
  /** SALE, PURCHASE, CONSULTING. */
  tradeKind?: string;
  srvcAplyId?: string;
  /** Readable numbers of the target, when the server sends them. */
  srvcAplyNo?: string;
  srvcCtrtCd?: string;
  srvcCtrtNo?: string;
  ctrtEndId?: string;
  mbrNo?: string;
}

export interface ApprovalInboxSummary {
  total: number;
  member: number;
  sale: number;
  purchase: number;
  consulting: number;
  other: number;
}

export interface ApprovalInboxSearch {
  kind?: ApprovalInboxKind;
  atrzProcCd?: string;
}

/** Query filters for GET /api/v1/approvals (Approval Management, VPA10000001). */
export interface ApprovalListSearch {
  atrzSttsCd?: 'INPROGRESS' | 'COMPLETED' | 'REJECTED';
  /** YYYY-MM-DD */
  requestedFrom?: string;
  /** YYYY-MM-DD */
  requestedTo?: string;
  documentKeyword?: string;
  /** MEMBER | NPL | PURCHASE | SALE | CONSULTING | AUCTION */
  businessType?: string;
  myApprovalsOnly?: boolean;
}

/** Row returned by GET /api/v1/approvals. */
export interface ApprovalListRow extends ApprovalInboxItem {
  atrzSttsCd?: ApprovalSessionStatus;
  atrzSttsNm?: string;
  documentNm?: string;
  businessType?: string;
  businessTypeNm?: string;
  approverEmpNo?: string;
  approverEmpNm?: string;
  decidedAt?: string;
  subject?: string;
  approvable?: boolean;
}

export interface ApprovalCandidate {
  empNo: string;
  empNm: string;
  jbpsNm?: string;
  roleGroupId?: string;
  roleId?: string;
  roleNm?: string;
}

export interface ApprovalCandidateSearch {
  atrzProcCd: string;
  stpNo: number;
  /** Employee number, partial match. */
  keyword?: string;
  /** Employee name, partial match. */
  empNm?: string;
  /** Session in progress: candidates from the roles snapshotted when it started. */
  atrzHstryId?: string;
}

/** Body of the module endpoints that start an approval (`POST …/approval`). */
export interface ApprovalRequestBody {
  approverEmpNo: string;
  /** ≤ 1000 characters. */
  comment?: string;
}

/** Approval stage of a process code, by its suffix (`PROC_DSPSL_MDT_RCPT` → `RCPT`). */
export type ApprovalStage =
  | 'RCPT'
  | 'CTRT'
  | 'SIGN'
  | 'ANX'
  | 'END'
  | 'END_SIGN'
  | 'RPTP'
  | 'OTHER';

const STAGE_SUFFIXES: { suffix: string; stage: ApprovalStage }[] = [
  // END_SIGN before SIGN / END: the longest suffix wins.
  { suffix: '_END_SIGN', stage: 'END_SIGN' },
  { suffix: '_RCPT', stage: 'RCPT' },
  { suffix: '_CTRT', stage: 'CTRT' },
  { suffix: '_SIGN', stage: 'SIGN' },
  { suffix: '_ANX', stage: 'ANX' },
  { suffix: '_END', stage: 'END' },
  { suffix: '_RPTP', stage: 'RPTP' },
];

export function approvalStageOf(atrzProcCd?: string | null): ApprovalStage {
  const code = (atrzProcCd ?? '').trim();
  return STAGE_SUFFIXES.find(({ suffix }) => code.endsWith(suffix))?.stage ?? 'OTHER';
}

/** Title of the approval request popup per stage (VPA020100P01). */
export const APPROVAL_STAGE_LABELS: Record<ApprovalStage, string> = {
  RCPT: 'Application Approval',
  CTRT: 'Draft Contract Approval',
  SIGN: 'Signing Approval',
  ANX: 'Annex Approval',
  END: 'Termination Approval',
  END_SIGN: 'Termination Signing Approval',
  RPTP: 'Consulting Report Approval',
  OTHER: 'Approval',
};

/**
 * Step held by the approver (seed 17_seed_approval_processes.sql): `_RCPT` has 3 steps (1 receiver, 2 officer,
 * 3 approver); every other trade process has 2 (1 officer, 2 approver).
 */
export function approverStepOf(atrzProcCd: string): number {
  return approvalStageOf(atrzProcCd) === 'RCPT' ? 3 : 2;
}

/** Step of the officer in charge in an application (`_RCPT`) session. */
export const RECEIPT_OFFICER_STEP = 2;

/** Step names of the timeline. */
export const APPROVAL_STEP_LABELS: Record<string, string> = {
  RCPT: 'Receipt',
  PRCS: 'Officer in Charge',
  '1ST_ATRZ': 'Approval',
};

const BASE = '/api/v1/approvals';
const session = (atrzHstryId: string) => `${BASE}/${encodeURIComponent(atrzHstryId)}`;

/** All approval sessions visible in Approval Management (VPA10000001), server-filtered and paginated. */
export const getApprovals = (search: ApprovalListSearch, query: PageQuery) =>
  apiGet<PageResponse<ApprovalListRow>>(BASE, { ...search, ...query });

/** Sessions whose current step is assigned to the signed-in employee, newest first. */
export const getApprovalInbox = (search: ApprovalInboxSearch, query: PageQuery) =>
  apiGet<PageResponse<ApprovalInboxItem>>(`${BASE}/inbox`, { ...search, ...query });

export const getApprovalInboxSummary = () => apiGet<ApprovalInboxSummary>(`${BASE}/inbox/summary`);

/** Session state and the complete steps timeline (VPA020400P01). */
export const getApprovalDetail = (atrzHstryId: string) =>
  apiGet<ApprovalDetail>(session(atrzHstryId));

/** Active employees holding the role of a step (VPA020500P01, approver / officer selection). */
export async function getApprovalCandidates(search: ApprovalCandidateSearch) {
  // Older servers return a flat list. The officer selector needs every page.
  const candidates: ApprovalCandidate[] = [];
  for (let page = 1; ; page++) {
    const response = await apiGet<ApprovalCandidate[] | PageResponse<ApprovalCandidate>>(
      `${BASE}/candidates`,
      { ...search, page, size: 100 },
      [],
    );
    const { data } = response;
    if (Array.isArray(data)) return { ...response, data };
    if (!response.success || !Array.isArray(data?.content)) {
      return { ...response, success: false, data: [] };
    }
    candidates.push(...data.content);
    if (page >= (data.totalPages ?? 1) || !data.content.length)
      return { ...response, data: candidates };
  }
}

/** Approver approves the current step (VPA020200P01). */
export const approveApproval = (atrzHstryId: string, cmntCn?: string) =>
  apiPost<ApprovalDetail>(`${session(atrzHstryId)}/approve`, {
    confirmed: true,
    cmntCn: cmntCn || undefined,
  });

/** Approver rejects the session with a mandatory reason (VPA020300P01). */
export const rejectApproval = (atrzHstryId: string, rjctRsn: string) =>
  apiPost<ApprovalDetail>(`${session(atrzHstryId)}/reject`, { confirmed: true, rjctRsn });
