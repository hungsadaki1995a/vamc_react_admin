import type { Dayjs } from 'dayjs';
import type {
  ConsultingContract,
  ConsultingContractSearch,
  ConsultingDocumentCode,
  ConsultingProgressCode,
  ReportDeadline,
} from '@/api/trade/consulting-contract-api';
import type { TradeApplicationDetail, TradeNpl } from '@/api/trade/trade-api';
import type { StatusBadgeColor } from '@/components/common/badge/StatusBadge';
import { dmyText, itemName, moneyText, targetText, text } from '../_shared/application-display';
import {
  bc,
  createContractFilter,
  draftState,
  finalState,
} from '../_shared/brokerage-contract-display';

// Texts, states and search conditions of the Consulting Contract screens (VPA05020301 …). What every contract
// has in common (draft / final states, approval history) is in `_shared/brokerage-contract-display`.

export const cc = (key: string, options?: Record<string, unknown>) =>
  text(`trade.consultingContract.${key}`, options);

// ── Codes ────────────────────────────────────────────────────────────────────

export const PROGRESS = {
  DRAFTING: ['drafting', 'gray'],
  CONSULTING_IN_PROGRESS: ['inProgress', 'blue'],
  ADDITIONAL_CONSULTATION: ['additional', 'orange'],
  CONSULTING_COMPLETED: ['completed', 'navy'],
  DISCONTINUED: ['discontinued', 'red'],
} as const satisfies Record<ConsultingProgressCode, readonly [string, StatusBadgeColor]>;

export const PROGRESS_CODES = Object.keys(PROGRESS) as ConsultingProgressCode[];

export const progressText = (code: ConsultingProgressCode) => cc(`progress.${PROGRESS[code][0]}`);

/** Document filter options, in the order the contract goes through them. */
export const DOCUMENTS: ConsultingDocumentCode[] = [
  'DRAFT_CONTRACT',
  'FINAL_CONTRACT',
  'ADVANCE',
  'CONSULTING_REPORT',
  'FEE',
  'ADDITIONAL_CONSULTATION',
  'TERMINATION',
];

const CONSULTING_DOCUMENTS = ['ADVANCE', 'CONSULTING_REPORT', 'ADDITIONAL_CONSULTATION'];

export const documentText = (code?: ConsultingDocumentCode | null) => {
  if (!code) return '-';
  return CONSULTING_DOCUMENTS.includes(code) ? cc(`documents.${code}`) : bc(`documents.${code}`);
};

const ACTIONS: Record<string, () => string> = {
  DRAFT: () => bc('actions.DRAFT'),
  REQUEST_APPROVAL: () => bc('actions.REQUEST_APPROVAL'),
  UPLOAD_EXECUTED_COPY: () => bc('actions.UPLOAD_EXECUTED_COPY'),
  ADVANCE_PAID: () => cc('actions.ADVANCE_PAID'),
  PAID: () => bc('actions.PAID'),
  ACCEPT_CONSULTATION: () => cc('actions.ACCEPT_CONSULTATION'),
  TERMINATION_CONFIRMATION: () => bc('actions.TERMINATION_CONFIRMATION'),
};

/** Label of the list action button; null when the row has none. */
export const actionText = (code?: string | null) => (code && ACTIONS[code]?.()) || null;

/** "Sale" / "Purchase". */
export const typeText = (d: { cnsltTyCd?: string; cnsltTyNm?: string }) =>
  d.cnsltTyCd === 'SALE' || d.cnsltTyCd === 'PUR'
    ? text(`trade.consultingApplication.types.${d.cnsltTyCd}`)
    : d.cnsltTyNm || '-';

// ── List search ──────────────────────────────────────────────────────────────

/** '' = all except Discontinued. */
export type ProgressFilter = '' | 'ALL' | ConsultingProgressCode;

export interface ContractFilter {
  period: [Dayjs | null, Dayjs | null] | null;
  progress: ProgressFilter;
  document: ConsultingDocumentCode | '';
  member: string;
  staff: string;
  keyword: string;
}

/** Contracts of the last month, every status except Discontinued, every document. */
export const createFilter = (now?: Dayjs): ContractFilter => ({
  ...createContractFilter(now),
  progress: '',
  document: '',
});

export function toSearch(filter: ContractFilter): ConsultingContractSearch {
  const progressCds =
    filter.progress === ''
      ? PROGRESS_CODES.filter((code) => code !== 'DISCONTINUED')
      : filter.progress === 'ALL'
        ? undefined
        : [filter.progress];
  return {
    progressCds,
    documentCd: filter.document || undefined,
    mbrNo: filter.member.trim() || undefined,
    tkcgEmpNm: filter.staff.trim() || undefined,
    keyword: filter.keyword.trim() || undefined,
    ctrtFromDt: filter.period?.[0]?.format('YYYY-MM-DD'),
    ctrtToDt: filter.period?.[1]?.format('YYYY-MM-DD'),
  };
}

// ── Report Deadline ──────────────────────────────────────────────────────────

/** The deadline date with "D-n" or "Overdue"; "-" before the contract is executed. */
export function reportDeadline(d: ReportDeadline): {
  date: string;
  badge: { text: string; color: StatusBadgeColor } | null;
} {
  const code = d.reportDeadlineLabelCd;
  if (!d.reportDeadlineDmy || code === 'NOT_EXECUTED') return { date: '-', badge: null };
  const date = dmyText(d.reportDeadlineDmy);
  if (code === 'REMAINING')
    return { date, badge: { text: `D-${d.reportDeadlineDays ?? 0}`, color: 'orange' } };
  if (code === 'OVERDUE') return { date, badge: { text: cc('overdue'), color: 'red' } };
  return { date, badge: null };
}

// ── Steps and documents ──────────────────────────────────────────────────────

/** A step is named after the progress status the contract has in it. */
export const STEPS = [
  'DRAFTING',
  'CONSULTING_IN_PROGRESS',
  'ADDITIONAL_CONSULTATION',
  'CONSULTING_COMPLETED',
] as const satisfies readonly ConsultingProgressCode[];

export type StepPhase = 'completed' | 'current' | 'disabled';

/** Step the contract was discontinued in: 1 once it was executed, else 0; null while it runs. */
export const discontinuedStep = (d: ConsultingContract) =>
  d.progressLabelCd !== 'DISCONTINUED' ? null : d.executedCopy ? 1 : 0;

/**
 * [Edit] is offered until the contract is closed as completed, whoever opens it; what can be changed is decided in
 * Edit. The progress "Consulting Completed" does not tell: it starts with the report, before the termination is drafted.
 */
export const isConsultingOpen = (status?: string) => status !== 'CMPTN';

/** Index (0–3) of the step that is open: Step 4 once discontinued. */
export const activeStep = (d: ConsultingContract) =>
  discontinuedStep(d) !== null ? 3 : Math.min(Math.max(d.currentStep ?? 1, 1), 4) - 1;

export function stepPhase(d: ConsultingContract, index: number): StepPhase {
  const active = activeStep(d);
  if (index === active) return 'current';
  // After a discontinuation only the steps the contract went through stay readable.
  const reached = discontinuedStep(d) ?? active - 1;
  return index <= reached ? 'completed' : 'disabled';
}

// ── Fee ──────────────────────────────────────────────────────────────────────

export interface Payment {
  key: 'advance' | 'balance' | 'single';
  type: string;
  amount: string;
  deadline: string;
  paid: boolean;
  paidDate: string;
  /** Once the installment exists. */
  feeId?: string;
  /** [Paid] can be pressed. */
  enabled: boolean;
}

/**
 * The installments of the fee terms: those payable after the execution (the advance, or a single payment) and
 * those payable after the report. Before the server creates an installment its amount comes from the terms.
 */
export function payments(d: ConsultingContract): {
  afterExecution: Payment[];
  afterReport: Payment[];
} {
  const terms = d.feeTerms;
  if (terms?.feeYn !== 'Y') return { afterExecution: [], afterReport: [] };
  const currency = terms.crncCd || d.crncCd || 'VND';
  const atExecution = terms.balncPayTmCd === 'EXEC';
  const advance = terms.prAmtYn === 'Y' && !atExecution;
  const items = d.feePayments?.items ?? [];

  const payment = (key: Payment['key'], code: 'PRAMT' | 'BALNC', planned?: number | null) => {
    const item = items.find((one) => one.feeSeCd === code);
    const paid = item?.feeRcptYn === 'Y';
    return {
      key,
      type: bc(`schedule.${key}`),
      amount: moneyText(item?.fee ?? planned, item?.crncCd || currency),
      deadline: item?.feePayTermDmy ? dmyText(item.feePayTermDmy) : '-',
      paid,
      paidDate: paid && item?.feeRcptIdntyDmy ? dmyText(item.feeRcptIdntyDmy) : '-',
      feeId: item?.feeId,
      enabled: !paid && !!item?.enabled,
    };
  };

  if (advance) {
    return {
      afterExecution: [payment('advance', 'PRAMT', terms.prAmtAmt)],
      afterReport: [payment('balance', 'BALNC', (terms.feeAmt ?? 0) - (terms.prAmtAmt ?? 0))],
    };
  }
  const single = [payment('single', 'BALNC', terms.feeAmt)];
  return atExecution
    ? { afterExecution: single, afterReport: [] }
    : { afterExecution: [], afterReport: single };
}

/** Consulting Fee of the summary card: the amount and how it is paid. */
export function feeSummary(d: ConsultingContract) {
  const terms = d.feeTerms;
  if (terms?.feeYn === 'N') return { value: '-', note: cc('noFee') };
  const amount = terms?.feeAmt ?? d.feeAmt;
  const split = terms?.prAmtYn === 'Y' && terms.balncPayTmCd !== 'EXEC';
  return {
    value: moneyText(amount, terms?.crncCd || d.crncCd || 'VND'),
    note: terms?.feeYn === 'Y' ? (split ? cc('advanceAndBalance') : bc('schedule.single')) : '',
  };
}

// ── Targets ──────────────────────────────────────────────────────────────────

const principal = (npls: TradeNpl[]) =>
  npls.some((npl) => npl.prnBlnc != null)
    ? npls.reduce((sum, npl) => sum + (npl.prnBlnc ?? 0), 0)
    : undefined;

/** The LOT of the contract: from the application, which names it, or from the LOT code of its NPLs. */
export function lotOf(d: ConsultingContract, application?: TradeApplicationDetail) {
  if (application?.lot) return application.lot;
  const npls = d.npls ?? [];
  const code = npls.find((npl) => npl.bndLotNo)?.bndLotNo;
  if (!code) return undefined;
  return { bndLotNo: code, nplCnt: npls.length, prnBlncSum: principal(npls), crncCd: d.crncCd };
}

/** "Advisory Subject and Scope": the target, its NPLs, their principal and the consulting item. */
export function subjectParts(
  d: ConsultingContract,
  application?: TradeApplicationDetail,
): string[] {
  const npls = d.npls ?? [];
  const lot = lotOf(d, application);
  const target = lot
    ? [lot.bndLotNo, 'bndLotNm' in lot ? lot.bndLotNm : ''].filter(Boolean).join(' ')
    : npls
        .map((npl) => [npl.bndCd, npl.bndNm].filter(Boolean).join(' '))
        .filter(Boolean)
        .join(', ');
  const count = lot?.nplCnt ?? npls.length;
  const total = lot?.prnBlncSum ?? principal(npls);
  return [
    target,
    count > 0 ? targetText(count === 1 ? 'countNpl' : 'countNpls', { count }) : '',
    total == null
      ? ''
      : cc('totalPrincipal', { amount: moneyText(total, lot?.crncCd || npls[0]?.crncCd || 'VND') }),
    application?.feeArtclNm ? itemName(application.feeArtclNm) : '',
  ].filter(Boolean);
}

// ── Step documents ───────────────────────────────────────────────────────────

const REPORT_STATES: Record<string, string> = {
  DRFT: 'IN_PROGRESS',
  APRQ: 'IN_APPROVAL',
  APRV: 'APPROVED',
  RDY: 'APPROVED',
  OPEN: 'COMPLETED',
};

export const reportState = (d: ConsultingContract) =>
  d.documentCd === 'CONSULTING_REPORT'
    ? d.documentStatusCd || 'NOT_STARTED'
    : (REPORT_STATES[d.cnsltRptpSttsCd ?? ''] ?? 'NOT_STARTED');

/** State of a follow-up request. */
export const followUpState = (code?: string) =>
  code === 'CMPTN' ? 'COMPLETED' : code === 'RCPT' ? 'IN_PROGRESS' : 'RECEIVED';

function feeState(d: ConsultingContract): string | null {
  if (d.feePayments?.skipped || d.feeTerms?.feeYn === 'N') return null;
  const rows = payments(d).afterReport;
  if (rows.length === 0) return null;
  if (rows.every((row) => row.paid)) return 'PAID';
  return rows.some((row) => row.feeId) ? 'UNPAID' : 'NOT_STARTED';
}

function additionalState(d: ConsultingContract): string | null {
  if (d.documentCd === 'ADDITIONAL_CONSULTATION') return d.documentStatusCd ?? null;
  const last = d.additionalConsultations?.at(-1);
  return last ? followUpState(last.adtnSttsCd) : null;
}

/** Documents listed on a stepper card with their state. */
export function stepDocuments(
  d: ConsultingContract,
  index: number,
): { code: ConsultingDocumentCode; state: string | null }[] {
  switch (index) {
    case 0:
      return [
        { code: 'DRAFT_CONTRACT', state: draftState(d) },
        { code: 'FINAL_CONTRACT', state: finalState(d) },
      ];
    case 1:
      return [
        { code: 'CONSULTING_REPORT', state: reportState(d) },
        { code: 'FEE', state: feeState(d) },
      ];
    case 2:
      return [{ code: 'ADDITIONAL_CONSULTATION', state: additionalState(d) }];
    default:
      return [{ code: 'TERMINATION', state: d.termination?.docStatusCd || 'NOT_STARTED' }];
  }
}
