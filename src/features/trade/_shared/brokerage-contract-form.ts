import type {
  BalanceTiming,
  BrokerageContract,
  DayType,
  FeeTerms,
  SaveContractDraftRequest,
} from '@/api/trade/brokerage-contract-api';
import type { YesNo } from '@/api/trade/trade-api';
import { formatMoney } from '@/features/npl/npl-management/npl-utils';
import { moneyText, text } from './application-display';
import { bc } from './brokerage-contract-display';

// Draft contract form (Edit, step 1) and the fee texts of a contract; consulting uses the same fee block.

export const NOTE_MAX = 2000;
export const REASON_MAX = 1000;
const DEFAULT_DAYS = 3;

export interface DraftForm {
  docNo: string;
  approver: { empNo: string; empNm: string } | null;
  feeYn: YesNo;
  exemptReason: string;
  /** Amount not fixed: the fee is `rate` % of the final sale price. */
  notFixed: boolean;
  amount: string;
  vatIncluded: YesNo;
  rate: string;
  advance: YesNo;
  advanceAmount: string;
  advanceRate: string;
  advanceDays: string;
  advanceDayType: DayType;
  balanceTiming: BalanceTiming;
  balanceDays: string;
  balanceDayType: DayType;
  note: string;
}

const typed = (value?: number | null) => (value == null ? '' : String(value));
const numberOf = (value: string) => (value === '' ? undefined : Number(value));

/** What the draft and its fee read of a contract. */
export type FeeSource = Pick<
  BrokerageContract,
  'ctrDocNum' | 'atrzEmpNo' | 'atrzEmpNm' | 'feeTerms'
>;

export function toDraftForm(d: FeeSource, defaultTiming: BalanceTiming = 'SALE'): DraftForm {
  const terms = d.feeTerms ?? {};
  return {
    docNo: d.ctrDocNum ?? '',
    approver: d.atrzEmpNo ? { empNo: d.atrzEmpNo, empNm: d.atrzEmpNm ?? d.atrzEmpNo } : null,
    feeYn: terms.feeYn ?? 'Y',
    exemptReason: terms.feeExmptRsn ?? '',
    notFixed: terms.feeUnfxYn === 'Y',
    amount: typed(terms.feeAmt),
    vatIncluded: terms.vatInclYn ?? 'N',
    rate: typed(terms.feeRt),
    advance: terms.prAmtYn ?? 'N',
    advanceAmount: typed(terms.prAmtAmt),
    advanceRate: typed(terms.prAmtRt),
    advanceDays: typed(terms.prAmtPayDayCnt ?? DEFAULT_DAYS),
    advanceDayType: terms.prAmtDaySeCd ?? 'BIZ',
    balanceTiming: terms.balncPayTmCd ?? defaultTiming,
    balanceDays: typed(terms.balncPayDayCnt ?? DEFAULT_DAYS),
    balanceDayType: terms.balncDaySeCd ?? 'BIZ',
    note: terms.payTermNote ?? '',
  };
}

/** An unfixed balance is always paid after the sale contract. */
export const balanceTimingOf = (form: DraftForm): BalanceTiming =>
  form.notFixed ? 'SALE' : form.balanceTiming;

/** A balance paid after execution leaves no room for an advance. */
export const hasAdvance = (form: DraftForm) =>
  form.advance === 'Y' && balanceTimingOf(form) !== 'EXEC';

const round2 = (value: number) => Math.round(value * 100) / 100;

const rateOf = (advance: string, fee: string) =>
  advance && Number(fee) > 0 ? String(round2((Number(advance) / Number(fee)) * 100)) : '';

/** Typing the advance amount or the rate fills the other one. */
export const withAdvanceAmount = (form: DraftForm, advanceAmount: string): DraftForm => ({
  ...form,
  advanceAmount,
  advanceRate: rateOf(advanceAmount, form.amount),
});

export const withAdvanceRate = (form: DraftForm, advanceRate: string): DraftForm => ({
  ...form,
  advanceRate,
  advanceAmount:
    advanceRate && Number(form.amount) > 0
      ? String(Math.round((Number(form.amount) * Number(advanceRate)) / 100))
      : '',
});

export const withFeeAmount = (form: DraftForm, amount: string): DraftForm => ({
  ...form,
  amount,
  advanceRate: rateOf(form.advanceAmount, amount),
});

export const balanceAmount = (form: DraftForm) =>
  form.amount === ''
    ? null
    : Number(form.amount) - (hasAdvance(form) ? Number(form.advanceAmount) : 0);

/** The entered fee is under the minimum of Fee Management; it can still be saved. */
export const isBelowMinimum = (form: DraftForm, minimum?: number | null) =>
  form.feeYn === 'Y' &&
  !form.notFixed &&
  form.amount !== '' &&
  !!minimum &&
  Number(form.amount) < minimum;

export type DraftErrors = Partial<
  Record<'docNo' | 'approver' | 'amount' | 'rate' | 'advance' | 'days', string>
>;

const required = (label: string) => text('messages.sys.fieldRequired', { label });

export function validateDraft(
  form: DraftForm,
  d: FeeSource,
  /** An extension annex has no document number of its own. */
  withDocumentNo = true,
): DraftErrors {
  const errors: DraftErrors = {};
  if (withDocumentNo && !form.docNo.trim()) errors.docNo = required(bc('documentNo'));
  if (!form.approver) errors.approver = required(bc('approver'));
  if (form.feeYn === 'N') return errors;

  if (form.notFixed) {
    const rate = Number(form.rate);
    if (!(rate > 0)) errors.rate = required(bc('fee.amount'));
    else if (rate > 100) errors.rate = bc('errors.rateTooHigh');
  } else if (!(Number(form.amount) > 0)) {
    errors.amount = required(bc('fee.amount'));
  }

  const advance = hasAdvance(form);
  if (advance) {
    const value = Number(form.advanceAmount);
    const minimum = d.feeTerms?.minFeeAmt;
    if (!(value > 0)) errors.advance = required(bc('schedule.advance'));
    else if (!form.notFixed && value > Number(form.amount))
      errors.advance = bc('errors.advanceOverFee');
    else if (form.notFixed && minimum && value > minimum)
      errors.advance = bc('errors.advanceOverMinimum');
  }
  if (!form.balanceDays || (advance && !form.advanceDays))
    errors.days = required(bc('schedule.deadline'));
  return errors;
}

/** Body of [Save]: the fee block sent replaces the stored one. */
export function toDraftRequest(form: DraftForm, d: FeeSource): SaveContractDraftRequest {
  const base = { ctrDocNum: form.docNo.trim(), atrzEmpNo: form.approver?.empNo };
  if (form.feeYn === 'N')
    return { ...base, feeYn: 'N', feeExmptRsn: form.exemptReason.trim() || undefined };
  const advance = hasAdvance(form);
  return {
    ...base,
    feeYn: 'Y',
    feeMngId: d.feeTerms?.feeMngId,
    feeUnfxYn: form.notFixed ? 'Y' : 'N',
    feeAmt: form.notFixed ? undefined : numberOf(form.amount),
    feeRt: form.notFixed ? numberOf(form.rate) : undefined,
    vatInclYn: form.vatIncluded,
    prAmtYn: advance ? 'Y' : 'N',
    ...(advance && {
      prAmtAmt: numberOf(form.advanceAmount),
      prAmtRt: form.notFixed ? undefined : numberOf(form.advanceRate),
      prAmtPayDayCnt: numberOf(form.advanceDays),
      prAmtDaySeCd: form.advanceDayType,
    }),
    balncPayTmCd: balanceTimingOf(form),
    balncPayDayCnt: numberOf(form.balanceDays),
    balncDaySeCd: form.balanceDayType,
    payTermNote: form.note.trim() || undefined,
  };
}

// ── Read only texts ──────────────────────────────────────────────────────────

const vatText = (value?: YesNo) => bc(value === 'Y' ? 'fee.vatIncluded' : 'fee.vatExcluded');

/** "2% of the final sale price". */
export const rateText = (rate?: number | string | null) =>
  rate === '' || rate == null ? '-' : bc('fee.ofFinalPrice', { rate });

/** Brokerage Fee row of the Details; "-" before the draft is written. */
export function feeText(terms?: FeeTerms | null): string {
  if (!terms?.feeYn) return '-';
  if (terms.feeYn === 'N') return bc('fee.no');
  if (terms.feeUnfxYn === 'Y')
    return terms.feeRt == null ? '-' : `${rateText(terms.feeRt)} (${vatText(terms.vatInclYn)})`;
  if (terms.feeAmt == null) return '-';
  return `${moneyText(terms.feeAmt, terms.crncCd || 'VND')} (${vatText(terms.vatInclYn)})`;
}

export interface ScheduleRow {
  key: 'advance' | 'balance' | 'single';
  type: string;
  amount: string;
  timing: string;
}

const TIMING_EVENTS: Record<BalanceTiming, string> = {
  SALE: 'schedule.ofSaleContract',
  EXEC: 'schedule.ofExecution',
  RPT: 'schedule.ofReport',
};

const timingText = (days: number | null | undefined, type: DayType | undefined, event: string) =>
  bc(`schedule.within${type === 'CAL' ? 'Calendar' : 'Business'}`, {
    days: days ?? DEFAULT_DAYS,
    event: bc(event),
  });

/** Payment Schedule of the Details; no rows without a fee. */
export function feeSchedule(
  terms?: FeeTerms | null,
  defaultTiming: BalanceTiming = 'SALE',
  /** What "execution" is called: an extension annex counts from its own. */
  executionEvent = TIMING_EVENTS.EXEC,
): { rows: ScheduleRow[]; total?: string } {
  const events = { ...TIMING_EVENTS, EXEC: executionEvent };
  if (terms?.feeYn !== 'Y') return { rows: [] };
  const notFixed = terms.feeUnfxYn === 'Y';
  if (!notFixed && terms.feeAmt == null) return { rows: [] };
  const currency = terms.crncCd || 'VND';
  const balanceTiming = notFixed ? 'SALE' : (terms.balncPayTmCd ?? defaultTiming);
  const balanceWhen = timingText(terms.balncPayDayCnt, terms.balncDaySeCd, events[balanceTiming]);
  if (terms.prAmtYn !== 'Y' || balanceTiming === 'EXEC') {
    return {
      rows: [
        {
          key: 'single',
          type: bc('schedule.single'),
          amount: notFixed ? bc('schedule.onceFixed') : moneyText(terms.feeAmt, currency),
          timing: balanceWhen,
        },
      ],
    };
  }
  const advance = terms.prAmtAmt ?? 0;
  const share =
    !notFixed && terms.prAmtRt != null ? ` (${formatMoney(terms.prAmtRt, 'USD')}%)` : '';
  return {
    rows: [
      {
        key: 'advance',
        type: bc('schedule.advance'),
        amount: `${moneyText(advance, currency)}${share}`,
        timing: timingText(terms.prAmtPayDayCnt, terms.prAmtDaySeCd, events.EXEC),
      },
      {
        key: 'balance',
        type: bc('schedule.balance'),
        amount: notFixed
          ? bc('schedule.onceFixed')
          : moneyText((terms.feeAmt ?? 0) - advance, currency),
        timing: balanceWhen,
      },
    ],
    total: notFixed ? undefined : moneyText(terms.feeAmt, currency),
  };
}
