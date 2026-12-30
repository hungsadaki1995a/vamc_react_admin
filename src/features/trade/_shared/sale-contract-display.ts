import dayjs from 'dayjs';
import type {
  BrokerageContract,
  BrokerageKind,
  ContractFeeInstallment,
  FeeTerms,
} from '@/api/trade/brokerage-contract-api';
import type { ContractApprovalHistory } from '@/api/trade/trade-contract-api';
import type { Phase } from './ApplicationFields';
import { dateText, dmyText, listingText, moneyText } from './application-display';
import {
  bc,
  currentStepIndex,
  draftState,
  draftingRoundText,
  extendedText,
  finalState,
  isMasterAnnex,
  roundText,
} from './brokerage-contract-display';
import { feeText } from './brokerage-contract-form';

// Rules of the brokerage contract popups per state (sale VPA050202P01 / P02, Figma 5029:182628 … 5029:180531;
// purchase Details VPA050201P02, Figma 5029:172841 … 5029:172340): which steps are reached, where their documents
// stand, the fee lines and the approval texts.

type Contract = BrokerageContract;
/** Common shape of a brokerage or consulting contract, for shared termination helpers. */
export type AnyContract = Omit<BrokerageContract, 'progressLabelCd' | 'documentCd'> & {
  progressLabelCd?: string | null;
  documentCd?: string | null;
};

const isDiscontinued = (d: AnyContract) => d.progressLabelCd === 'DISCONTINUED';
const saleRegistered = (d: Contract) => !!d.saleResult?.registered;
export const isFeeSkipped = (d: Contract) => !!d.feePayments?.skipped || d.feeTerms?.feeYn === 'N';
/** A contract without a fee can still wait for the fee of an extension annex: the server then says not all paid. */
const isExtensionFeeOpen = (d: Contract) => isFeeSkipped(d) && d.feePayments?.allPaid === false;
const isFeeDone = (d: Contract) =>
  (isFeeSkipped(d) && !isExtensionFeeOpen(d)) || !!d.feePayments?.allPaid;

/** Its NPL was bought through a purchase contract: a sale contract is then only closed as Completed. */
const isBought = (d: AnyContract) => !!d.saleResult?.purchaseResult;

/**
 * Past the end date with no annex being prepared: only the termination confirmation is left. Not once the NPL is
 * bought, whose sale result is still to be registered, unless the confirmation is already approved.
 */
export const isExpired = (d: AnyContract) =>
  d.progressLabelCd === 'IN_PROGRESS' &&
  (!isBought(d) || isTerminationApproved(d)) &&
  !isMasterAnnex(d.ctrtSeCd) &&
  d.documentCd !== 'EXTENSION_ANNEX' &&
  (d.extensionBlockedCd === 'EXPIRED' || (d.remainingDays != null && d.remainingDays < 0));

// ── Steps ────────────────────────────────────────────────────────────────────

/** Whether the block of step 0–3 can be opened. */
export function isStepReached(d: Contract, index: number): boolean {
  const current = currentStepIndex(d);
  if (index === 0 || index === current) return true;
  if (index === 3) return isExpired(d) || isDiscontinued(d);
  if (index > current) return false;
  // A discontinued contract only finished the steps it actually went through.
  if (!isDiscontinued(d)) return true;
  return index === 1 ? saleRegistered(d) : saleRegistered(d) && isFeeDone(d);
}

/** The step a discontinued contract stopped at: the first one it had not finished. */
function stoppedStep(d: Contract) {
  if (!isDiscontinued(d)) return null;
  if (!d.executedCopy) return 0;
  if (!saleRegistered(d)) return 1;
  return isFeeDone(d) ? null : 2;
}

/** Circle and title of a step. A purchase contract marks in red where it was discontinued (design 5029:172340). */
export function contractPhase(kind: BrokerageKind, d: Contract, index: number): Phase {
  if (kind === 'purchase' && index === stoppedStep(d)) return 'stopped';
  const current = currentStepIndex(d);
  if (index === current) return 'current';
  return index < current && isStepReached(d, index) ? 'completed' : 'next';
}

export interface StepLine {
  key: string;
  label: string;
  state: string | null;
}

/** Documents of a stepper card with their state; a step not reached only names them. */
export function stepLines(kind: BrokerageKind, d: Contract, index: number): StepLine[] {
  const reached = isStepReached(d, index);
  const line = (key: string, state: string | null | undefined): StepLine => ({
    key,
    label: bc(`documents.${key}`),
    state: reached ? (state ?? null) : null,
  });
  /** Step 1 says nothing about a document not started yet. */
  const started = (state: string) => (state === 'NOT_STARTED' ? null : state);

  if (index === 0)
    return [
      line('DRAFT_CONTRACT', started(draftState(d))),
      line('FINAL_CONTRACT', started(finalState(d))),
    ];
  // A purchase contract has no extension annex: step 2 is its sale result alone.
  if (index === 1 && kind === 'purchase')
    return [line('SALE_RESULT', saleRegistered(d) ? 'COMPLETED' : 'NOT_STARTED')];
  if (index === 1) {
    const annex =
      d.documentCd === 'EXTENSION_ANNEX'
        ? d.documentStatusCd
        : d.extensionCount
          ? 'COMPLETED'
          : null;
    const lines = [
      line('SALE_RESULT', saleRegistered(d) ? 'COMPLETED' : 'NOT_STARTED'),
      line('EXTENSION_ANNEX', annex),
    ];
    // The advance or single payment due after the execution, when the contract has one.
    const early = (d.feePayments?.items ?? []).find(
      (item) => item.feeSeCd === 'PRAMT' || d.feeTerms?.balncPayTmCd === 'EXEC',
    );
    if (reached && early && currentStepIndex(d) === 1)
      lines.push({
        key: 'EARLY_FEE',
        label: bc(early.feeSeCd === 'PRAMT' ? 'schedule.advance' : 'schedule.single'),
        state: early.feeRcptYn === 'Y' ? 'PAID' : 'UNPAID',
      });
    return lines;
  }
  if (index === 2) {
    const state = isExtensionFeeOpen(d)
      ? 'UNPAID'
      : isFeeSkipped(d)
        ? 'SKIPPED'
        : d.feePayments?.allPaid
          ? 'PAID'
          : d.feePayments?.items?.length
            ? 'UNPAID'
            : 'NOT_STARTED';
    return [line('FEE', state)];
  }
  return [line('TERMINATION', d.termination?.docStatusCd || 'NOT_STARTED')];
}

// ── Extension annex ──────────────────────────────────────────────────────────

export function annexState(annex: Contract): string {
  const status = annex.ctrtSttsCd ?? '';
  if (annex.executedCopy || ['PROGS', 'CMPTN', 'ENDING'].includes(status)) return 'COMPLETED';
  if (status === 'SGNWT' || annex.sgnRqstDt) return 'AWAITING_SIGNATURE';
  return annex.documentStatusCd || 'IN_PROGRESS';
}

export const annexRoundNo = (annex: Contract, index: number) =>
  String(annex.extensionNo ?? index + 1).padStart(2, '0');

/** Approval column: "1st In Progress", "1st In Approval (requested …)", "2nd Approved 27-08-2027". */
export function annexApprovalText(rounds: ContractApprovalHistory[]) {
  const last = rounds.at(-1);
  if (!last || last.atrzSttsCd === 'REJECTED')
    return `${roundText(rounds.length + 1)} ${bc('states.IN_PROGRESS')}`;
  const round = roundText(rounds.length);
  if (last.atrzSttsCd === 'COMPLETED')
    return `${round} ${bc('states.APPROVED')} ${dateText(last.decidedAt)}`;
  return `${round} ${bc('states.IN_APPROVAL')} (${bc('approval.requested', { date: dateText(last.requestedAt) })})`;
}

/** "1st rejected 15-09-2026 (Name) : reason" while the last decision is a rejection. */
export function rejectionText(rounds: ContractApprovalHistory[]) {
  const last = rounds.at(-1);
  if (last?.atrzSttsCd !== 'REJECTED') return null;
  const head = bc('approval.rejected', {
    round: roundText(rounds.length),
    date: dateText(last.decidedAt),
    name: last.approverEmpNm || '-',
  });
  return last.comment ? `${head} : ${last.comment}` : head;
}

/** Sale result and annex dates come as `ddMMyyyy` or ISO. */
export const anyDate = (value?: string | null) =>
  value && /^\d{8}$/.test(value) ? dmyText(value) : dateText(value ?? undefined);

/** The same as `yyyy-MM-dd`, for a date picker; '' without one. */
export const isoDate = (value?: string | null) => {
  if (!value) return '';
  return /^\d{8}$/.test(value)
    ? `${value.slice(4)}-${value.slice(2, 4)}-${value.slice(0, 2)}`
    : value.slice(0, 10);
};

/** "22-09-2027 ~ 21-09-2028": as stored, else the year after the current end date. */
export function annexPeriod(annex: Contract) {
  if (annex.ctrtBgngDmy && annex.ctrtEndDmy)
    return `${dmyText(annex.ctrtBgngDmy)} ~ ${dmyText(annex.ctrtEndDmy)}`;
  const before = isoDate(annex.bfrCtrtEndDmy);
  if (!before) return '-';
  const from = dayjs(before).add(1, 'day');
  const to = from.add(1, 'year').subtract(1, 'day');
  return `${from.format('DD-MM-YYYY')} ~ ${to.format('DD-MM-YYYY')}`;
}

/** Fee of an "amount not fixed" contract at a typed final price: the rate, not below the minimum. */
export function estimatedSaleFee(d: Contract, price: string): number | null {
  const terms = d.feeTerms;
  if (!(Number(price) > 0) || terms?.feeRt == null) return null;
  return Math.max(Math.round((Number(price) * terms.feeRt) / 100), terms.minFeeAmt ?? 0);
}

/** Days after the sale contract the balance is due (`yyyy-MM-dd`); business days skip the weekends. */
export function saleFeeDeadline(d: Contract, contractDate: string) {
  if (!contractDate) return '-';
  const count = d.feeTerms?.balncPayDayCnt ?? 3;
  let day = dayjs(contractDate);
  if (d.feeTerms?.balncDaySeCd === 'CAL') day = day.add(count, 'day');
  else
    for (let left = count; left > 0;) {
      day = day.add(1, 'day');
      if (day.day() !== 0 && day.day() !== 6) left -= 1;
    }
  return day.format('DD-MM-YYYY');
}

// ── Termination confirmation ─────────────────────────────────────────────────

export const isTerminationApproved = (d: AnyContract) =>
  !!d.termination?.executedCopy ||
  !!d.termination?.sgnRqstDt ||
  ['APPROVED', 'AWAITING_SIGNATURE', 'COMPLETED'].includes(d.termination?.docStatusCd ?? '');

export const finalTerminationState = (d: AnyContract) =>
  d.termination?.executedCopy || d.termination?.docStatusCd === 'COMPLETED'
    ? 'COMPLETED'
    : isTerminationApproved(d)
      ? 'AWAITING_SIGNATURE'
      : 'NOT_STARTED';

/** The day the last round approved the document, else the day the signature was requested. */
export const approvedOn = (rounds: ContractApprovalHistory[], signatureRequestedOn?: string) =>
  dateText(
    [...rounds].reverse().find((round) => round.atrzSttsCd === 'COMPLETED')?.decidedAt ??
      signatureRequestedOn,
  );

/** Approval History of a termination confirmation before its first request. */
export function terminationDraftingText(d: AnyContract) {
  const staff = d.tkcgEmpNm;
  if ((d.termination?.docStatusCd || 'NOT_STARTED') !== 'NOT_STARTED')
    return draftingRoundText(staff, d.termination?.atrzEmpNm);
  return [
    roundText(1),
    bc('approval.staff', { name: staff || '-' }),
    bc('approval.approver', { name: d.termination?.atrzEmpNm || '-' }),
    bc('states.NOT_STARTED'),
  ].join(' / ');
}

/** Reason of the confirmation; a discontinued or expired contract has it before the first save. */
export const terminationReasonCode = (d: AnyContract) =>
  d.termination?.endRsnCd || (isDiscontinued(d) ? 'CNCL' : isExpired(d) ? 'EXPR' : '');

export const terminationReasonText = (code: string) =>
  ['CMPL', 'CNCL', 'EXPR'].includes(code) ? bc(`termination.reasons.${code}`) : '-';

/** "Customer request (discontinued 20-10-2026, Name)". */
export function discontinuationText(d: AnyContract) {
  const info = d.discontinuation;
  if (!info?.reason) return '-';
  const who = [dateText(info.discontinuedDt), info.discontinuedByNm]
    .filter((part) => part && part !== '-')
    .join(', ');
  return who ? `${info.reason} (${bc('discontinue.by', { who })})` : info.reason;
}

/** The stored termination record, as its sheet shows it; only a sale contract has an End Date. */
export const storedTermination = (d: AnyContract, sale = false) => ({
  reason: terminationReasonText(terminationReasonCode(d)),
  endDate: sale ? anyDate(d.termination?.endDmy) : undefined,
  discontinuation: isDiscontinued(d) ? discontinuationText(d) : undefined,
});

// ── Listing ──────────────────────────────────────────────────────────────────

export function listingInfo(d: Contract) {
  const npl = d.npls?.[0];
  const sold = saleRegistered(d) || npl?.bndSttsCd === 'SD';
  return {
    status: sold ? bc('listing.sold') : (npl && listingText(npl)) || '-',
    startDate: dmyText(npl?.expsrBgngDmy),
  };
}

// ── Fee ──────────────────────────────────────────────────────────────────────

export interface FeeRow {
  feeId: string;
  /** Contract the installment belongs to: an extension fee is confirmed on its annex. */
  ownerId: string;
  type: string;
  amount: number;
  currency: string;
  dueDate: string;
  paid: boolean;
  paidDate: string;
  enabled: boolean;
  /** Due after the execution of the contract or of an annex: confirmed already in Step 2. */
  afterExecution: boolean;
}

/** `ddMMyyyy` → `yyyyMMdd`, to order the installments by due date; one not due yet goes last. */
const sortKey = (dmy?: string) =>
  dmy ? `${dmy.slice(4)}${dmy.slice(2, 4)}${dmy.slice(0, 2)}` : '99999999';

/** Installments of the contract and of its executed extension annexes, by due date; empty ones left out. */
export function feeRows(d: Contract, annexes: Contract[]): FeeRow[] {
  const executed = annexes.filter((annex) => annexState(annex) === 'COMPLETED');
  const extension = executed.flatMap((annex, index) =>
    (annex.feePayments?.items ?? []).map((item) => ({
      annex,
      item,
      no: annexRoundNo(annex, index),
    })),
  );
  const extensionIds = new Set(extension.map(({ item }) => item.feeId));
  const own = (d.feePayments?.items ?? []).filter((item) => !extensionIds.has(item.feeId));
  const hasAdvance = own.some((item) => item.feeSeCd === 'PRAMT');

  const row = (
    item: ContractFeeInstallment,
    ownerId: string,
    type: string,
    afterExecution: boolean,
  ) => ({
    key: sortKey(item.feePayTermDmy),
    value: {
      feeId: item.feeId,
      ownerId,
      type,
      amount: item.fee ?? 0,
      currency: item.crncCd || d.crncCd || 'VND',
      dueDate: dmyText(item.feePayTermDmy),
      paid: item.feeRcptYn === 'Y',
      paidDate: dmyText(item.feeRcptIdntyDmy),
      enabled: !!item.enabled,
      afterExecution,
    } satisfies FeeRow,
  });
  const balanceAfterExecution = (terms?: FeeTerms | null) =>
    terms?.feeUnfxYn !== 'Y' && terms?.balncPayTmCd === 'EXEC';

  return [
    ...own.map((item) =>
      row(
        item,
        d.srvcCtrtCd,
        bc(
          item.feeSeCd === 'PRAMT'
            ? 'schedule.advance'
            : hasAdvance
              ? 'schedule.balance'
              : 'schedule.single',
        ),
        item.feeSeCd === 'PRAMT' || balanceAfterExecution(d.feeTerms),
      ),
    ),
    ...extension.map(({ annex, item, no }) =>
      row(
        item,
        annex.srvcCtrtCd,
        bc('fee.extensionType', { no }),
        annex.feeTerms?.feeUnfxYn !== 'Y' &&
          (item.feeSeCd === 'PRAMT' || balanceAfterExecution(annex.feeTerms)),
      ),
    ),
  ]
    .sort((a, b) => a.key.localeCompare(b.key))
    .map((entry) => entry.value)
    .filter((entry) => entry.amount !== 0);
}

export interface FeeSummary {
  main: string;
  /** Faint text after the amount: the reason of no fee, or that the amount is not fixed yet. */
  faint?: string;
  /** Lines under the amount: how it was calculated, extension fees. */
  notes: string[];
}

const withVat = (amount: number, terms: FeeTerms, currency: string) =>
  `${moneyText(amount, currency)} (${bc(terms.vatInclYn === 'Y' ? 'fee.vatIncluded' : 'fee.vatExcluded')})`;

/** Brokerage Fee row of the fee confirmation. */
export function feeSummary(d: Contract, annexes: Contract[]): FeeSummary {
  const terms = d.feeTerms;
  const executed = annexes.filter((annex) => annexState(annex) === 'COMPLETED');
  const extensions = executed.flatMap((annex, index) =>
    annex.feeTerms?.feeYn === 'Y'
      ? [
          `${bc('fee.extension', { no: annexRoundNo(annex, index), amount: feeText(annex.feeTerms) })}, ${extendedText(annex.extensionNo ?? index + 1)}`,
        ]
      : [],
  );

  if (isFeeSkipped(d))
    return {
      main: bc('fee.no'),
      faint: terms?.feeExmptRsn,
      notes: extensions,
    };

  if (terms?.feeUnfxYn !== 'Y') return { main: feeText(terms), notes: extensions };

  // Not fixed: the rate until the sale result is registered, then the amount the server charged.
  const annexIds = new Set(
    executed.flatMap((annex) => (annex.feePayments?.items ?? []).map((item) => item.feeId)),
  );
  const charged = (d.feePayments?.items ?? [])
    .filter((item) => !annexIds.has(item.feeId))
    .reduce((sum, item) => sum + (item.fee ?? 0), 0);
  if (!saleRegistered(d) || !charged)
    return { main: feeText(terms), faint: bc('fee.notYetFixed'), notes: extensions };
  return {
    main: withVat(charged, terms, terms.crncCd || d.crncCd || 'VND'),
    notes: [bc('fee.formula', { rate: terms.feeRt }), ...extensions],
  };
}
