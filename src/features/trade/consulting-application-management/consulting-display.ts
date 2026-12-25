import i18n from '@/lib/i18n';
import type {
  ConsultingFee,
  TradeApplicationDetail,
  TradeApplicationListItem,
} from '@/api/trade/trade-api';
import type { StatusBadgeColor } from '@/components/common/badge/StatusBadge';
import { formatMoney } from '@/features/npl/npl-management/npl-utils';
import { formatDateTime, formatDmy } from '@/utils/date-format';
import { STATUSES } from './filters';
import type { DisplayStatus } from './filters';

// Texts and step states shown by the list, Register, Edit and Details. Read at call time, so a component that calls
// `useTranslation()` follows the language.

const text = (key: string, options?: Record<string, unknown>) =>
  i18n.t(key as never, options as never) as unknown as string;

/** Texts shared with Debt Sale Brokerage Application (same design). */
export const common = (key: string, options?: Record<string, unknown>) =>
  text(`trade.saleApplication.${key}`, options);
export const consulting = (key: string, options?: Record<string, unknown>) =>
  text(`trade.consultingApplication.${key}`, options);

const known = (code: string | undefined, codes: string[]) => !!code && codes.includes(code);

export const channelText = (code?: string) =>
  known(code, ['WEB', 'MANL']) ? common(`channels.${code}`) : '-';
export const typeText = (code?: string, name?: string) =>
  known(code, ['SALE', 'PUR']) ? consulting(`types.${code}`) : name || '-';
export const memberTypeText = (code?: string) =>
  known(code, ['P', 'O', 'F']) ? common(`detail.memberTypes.${code}`) : '';

export const STEPS = ['receipt', 'documentCheck', 'acceptanceApproval', 'accepted'] as const;

export const dateText = (value?: string) =>
  formatDateTime(value).split(' ')[0].replaceAll('/', '-');
export const dmyText = (value?: string) => formatDmy(value).replaceAll('/', '-');

export const moneyText = (value?: number, currency?: string) =>
  value == null ? '-' : [formatMoney(value, currency), currency].filter(Boolean).join(' ');

/** Fee item name without its leading number ("1. Package Consulting"). */
export const itemName = (name: string) => name.replace(/^\s*(?:\d+\s*[.)\-:]\s*|\d+\s+)/, '');

export function feeText(fee?: ConsultingFee) {
  if (!fee) return '-';
  if (fee.feeRt != null)
    return fee.feeMinAmt == null
      ? consulting('fee.rate', { rate: fee.feeRt })
      : consulting('fee.rateWithMinimum', {
          rate: fee.feeRt,
          amount: moneyText(fee.feeMinAmt, fee.feeMinAmtCrncCd || 'VND'),
        });
  return moneyText(fee.estmtdFeeAmt ?? fee.fxdFeeAmt, fee.fxdFeeCrncCd || fee.crncCd);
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
