import i18n from '@/lib/i18n';
import type {
  ApplicationChange,
  ConsultingFee,
  TradeApplicationDetail,
  TradeApplicationListItem,
  TradeNpl,
} from '@/api/trade/trade-api';
import type { StatusBadgeColor } from '@/components/common/badge/StatusBadge';
import { formatMoney } from '@/features/npl/npl-management/npl-utils';
import { formatDateTime, formatDmy } from '@/utils/date-format';
import { STATUSES } from './application-filters';
import type { DisplayStatus } from './application-filters';

// Texts and step states shown by the list, Register, Edit and Details of an application (purchase, consulting).
// Read at call time, so a component that calls `useTranslation()` follows the language.

export const text = (key: string, options?: Record<string, unknown>) =>
  i18n.t(key as never, options as never) as unknown as string;

/** Texts shared with Debt Sale Brokerage Application (same design). */
export const common = (key: string, options?: Record<string, unknown>) =>
  text(`trade.saleApplication.${key}`, options);
/** Texts written for Consulting Application; its popups (history, NPL search, approval) serve every kind. */
export const consulting = (key: string, options?: Record<string, unknown>) =>
  text(`trade.consultingApplication.${key}`, options);

const known = (code: string | undefined, codes: string[]) => !!code && codes.includes(code);

export const channelText = (code?: string) =>
  known(code, ['WEB', 'MANL']) ? common(`channels.${code}`) : '-';
export const memberTypeText = (code?: string) =>
  known(code, ['P', 'O', 'F']) ? common(`detail.memberTypes.${code}`) : '';

export const STEPS = ['receipt', 'documentCheck', 'acceptanceApproval', 'accepted'] as const;

export const dateText = (value?: string) =>
  formatDateTime(value).split(' ')[0].replaceAll('/', '-');
export const dmyText = (value?: string) => formatDmy(value).replaceAll('/', '-');

/** Fee item name without its leading number ("1. Package Consulting"). */
export const itemName = (name: string) => name.replace(/^\s*(?:\d+\s*[.)\-:]\s*|\d+\s+)/, '');

export const moneyText = (value?: number | null, currency?: string) =>
  value == null ? '-' : [formatMoney(value, currency), currency].filter(Boolean).join(' ');

/** Typed amount shown with separators, keeping a decimal part still being typed. */
export function typedMoneyText(typed: string, currency: string): string {
  if (typed === '') return '';
  if (currency === 'VND') return formatMoney(typed, 'VND');
  const [whole, decimals] = typed.split('.');
  return `${Number(whole).toLocaleString('en-US')}${decimals === undefined ? '' : `.${decimals}`}`;
}

/** Estimated fee as an amount, e.g. "20.000.000 VND". */
export const feeAmountText = (fee?: ConsultingFee | null) =>
  moneyText(fee?.estmtdFeeAmt ?? fee?.fxdFeeAmt, fee?.crncCd || fee?.fxdFeeCrncCd);

/** Text of the Application Details section (`trade.saleApplication.detail.details`). */
export const targetText = (key: string, options?: Record<string, unknown>) =>
  common(`detail.details.${key}`, options);

/** "1 NPL, 1 collateral" / "3 NPLs, 2 collateral items" of the Linked NPLs heading. */
export const linkedSummary = (npls: number, collaterals: number) =>
  [
    targetText(npls === 1 ? 'countNpl' : 'countNpls', { count: npls }),
    collaterals > 0 &&
      (collaterals === 1
        ? targetText('countCollateral', { count: collaterals })
        : text('trade.purchaseApplication.targets.countCollaterals', { count: collaterals })),
  ]
    .filter(Boolean)
    .join(', ');

/** "Listed" / "Not Listed"; empty when the listing state is unknown. */
export function listingText(npl: Pick<TradeNpl, 'expsrSttsCd' | 'expsrYn'>) {
  if (!npl.expsrSttsCd && !npl.expsrYn) return '';
  const listed = npl.expsrSttsCd ? npl.expsrSttsCd === 'ON' : npl.expsrYn === 'Y';
  return targetText(listed ? 'listed' : 'notListed');
}

// ── Status and approval ──────────────────────────────────────────────────────

type StatusSource = Pick<
  TradeApplicationListItem,
  'displayStatus' | 'srvcPrcsSttsCd' | 'approvalStage'
>;

const STATUS_BY_CODE: Record<string, DisplayStatus> = {
  RCPT: 'RECEIVED',
  PRCS: 'RECEIVED',
  DCIN: 'ADDITIONAL_INFO_REQUIRED',
  DCOK: 'DOCUMENTS_COMPLETE',
  CMPL: 'ACCEPTED',
  CNCL: 'DISCONTINUED',
};

export function displayStatusOf(row: StatusSource): DisplayStatus | undefined {
  if (row.displayStatus && Object.hasOwn(STATUSES, row.displayStatus))
    return row.displayStatus as DisplayStatus;
  if (row.approvalStage === 'IN_APPROVAL') return 'PENDING_APPROVAL';
  return row.srvcPrcsSttsCd && STATUS_BY_CODE[row.srvcPrcsSttsCd];
}

/** [Edit] is offered until the application waits for approval, is accepted or is discontinued. */
export const isApplicationOpen = (status?: DisplayStatus) =>
  status !== 'PENDING_APPROVAL' && status !== 'ACCEPTED' && status !== 'DISCONTINUED';

export const statusText = (status: DisplayStatus) => common(`statuses.${STATUSES[status][0]}`);

/** Document the application is at, and its state; null for Accepted and Discontinued. */
export function documentOf(
  row: StatusSource,
): { document: string; state: string; color: StatusBadgeColor } | null {
  const rejected = row.approvalStage === 'REJECTED';
  switch (displayStatusOf(row)) {
    case 'RECEIVED':
      return { document: 'applicationForm', state: 'received', color: 'orange' };
    case 'ADDITIONAL_INFO_REQUIRED':
      return { document: 'requiredDocuments', state: 'notReceived', color: 'orange' };
    case 'DOCUMENTS_COMPLETE':
      return {
        document: 'acceptanceApproval',
        state: rejected ? 'rejected' : 'notRequested',
        color: rejected ? 'red' : 'gray',
      };
    case 'PENDING_APPROVAL':
      return { document: 'acceptanceApproval', state: 'inApproval', color: 'gray' };
    default:
      return null;
  }
}

const APPROVAL: Record<string, { key: string; color: StatusBadgeColor }> = {
  IN_APPROVAL: { key: 'inApproval', color: 'gray' },
  REJECTED: { key: 'rejected', color: 'red' },
  APPROVED: { key: 'approved', color: 'green' },
};

const ordinalKey = (round: number) => {
  if (round % 100 >= 11 && round % 100 <= 13) return 'other';
  return ['other', 'first', 'second', 'third'][round % 10] ?? 'other';
};

/** Approval status with its round, e.g. "Rejected (1st)"; null before the first request. */
export function approvalOf(detail: TradeApplicationDetail) {
  const approval = detail.approvalStage && APPROVAL[detail.approvalStage];
  if (!approval) return null;
  const status = common(`detail.approvalStates.${approval.key}`);
  const round = detail.atrzRound;
  return {
    color: approval.color,
    text: round ? consulting(`approvalRound.${ordinalKey(round)}`, { status, round }) : status,
  };
}

/** Roles that assign the staff in charge of a new application (403 TRD119 for anyone else). */
export const isReceiver = (roles: string[]) =>
  roles.some((role) => /^(ROLE_)?(RCPT|ADMIN)$/i.test(role));

/**
 * What the signed-in employee may change in Register / Edit (older servers send no list of actions). Registering
 * with a staff in charge is a receipt, and the document check belongs to that staff: both need the Receiver role.
 */
export function editRights(detail: TradeApplicationDetail | null, receiver: boolean) {
  const can = (action: string) =>
    !detail?.availableActions || detail.availableActions.includes(action);
  const status = detail ? displayStatusOf(detail) : undefined;
  const closed = status === 'ACCEPTED' || status === 'DISCONTINUED';
  const pendingApproval = status === 'PENDING_APPROVAL';
  return {
    status,
    closed,
    pendingApproval,
    update: !detail || (!closed && !pendingApproval && can('UPDATE')),
    staff: detail ? !closed && (can('RECEIVE') || can('CHANGE_OFFICER')) : receiver,
    documents: detail
      ? !closed && !pendingApproval && (can('CHECK_DOCUMENTS') || can('RECEIVE'))
      : receiver,
    discontinue: !!detail && !closed && !pendingApproval && can('CANCEL'),
    requestApproval: can('REQUEST_APPROVAL'),
  };
}

/** What [Save] asks before it stores a document check or another staff in charge. */
export function saveQuestions(
  documents: { changed: boolean; request: { complete: boolean; missingNote?: string } },
  newStaff?: string,
): string[] {
  const questions: string[] = [];
  if (documents.changed)
    questions.push(
      text(
        documents.request.complete
          ? 'messages.trade.confirmDocumentsComplete'
          : documents.request.missingNote
            ? 'messages.trade.confirmSupplement'
            : 'messages.trade.confirmChecklist',
      ),
    );
  if (newStaff) questions.push(text('messages.trade.confirmStaff', { name: newStaff }));
  return questions;
}

/** Step (1–4) the application is at, or was at when it was discontinued. */
export function currentStep(detail: TradeApplicationDetail): 1 | 2 | 3 | 4 {
  switch (displayStatusOf(detail)) {
    case 'ACCEPTED':
      return 4;
    case 'DOCUMENTS_COMPLETE':
    case 'PENDING_APPROVAL':
      return 3;
    case 'DISCONTINUED':
      // The API has no "stopped at" field: inferred from what was already done.
      if (detail.dcmntCmpltYn === 'Y') return 3;
      return detail.tkcgEmpNo ? 2 : 1;
    default:
      return detail.srvcPrcsSttsCd === 'RCPT' ? 1 : 2;
  }
}

// ── Change history ───────────────────────────────────────────────────────────

/** Contact fields a history row names when the applicant's contact changed (never their values). */
const CONTACT_FIELDS: Record<string, () => string> = {
  mctpvCd: () => consulting('form.province'),
  distCd: () => consulting('form.district'),
  adrDtl: () => consulting('form.detailedAddress'),
  telNo: () => targetText('phone'),
};

const ISO_DATE = /^\d{4}-\d{2}-\d{2}$/;
const ISO_DATE_RANGE = /^(\d{4}-\d{2}-\d{2})\s*~\s*(\d{4}-\d{2}-\d{2})$/;

function formatHistoryDate(raw: string): string {
  const trimmed = raw.trim();
  if (ISO_DATE.test(trimmed)) return dateText(trimmed);
  const range = ISO_DATE_RANGE.exec(trimmed);
  return range ? `${dateText(range[1])} ~ ${dateText(range[2])}` : raw;
}

/** Before / After of a history row: the server's name, else its value with status and field codes in words. */
export function changeValueText(row: ApplicationChange, side: 'bfr' | 'aft') {
  const name = side === 'bfr' ? row.bfrNm : row.aftNm;
  const value = side === 'bfr' ? row.bfrVal : row.aftVal;
  if (name) return formatHistoryDate(name);
  if (!value) return '-';
  if (row.chgItemCd === 'APLY_STTS' && Object.hasOwn(STATUSES, value)) {
    return statusText(value as DisplayStatus);
  }
  if (row.chgItemCd === 'CNTC') {
    return value
      .split(/\s*[,;]\s*/)
      .map((field) => CONTACT_FIELDS[field]?.() ?? field)
      .join(', ');
  }
  return formatHistoryDate(value);
}
