import dayjs from 'dayjs';
import type { Dayjs } from 'dayjs';
import type { StatusBadgeColor } from '@/components/common/badge/StatusBadge';
import type { TradeApplicationListItem, TradeApplicationSearch } from '@/api/trade/trade-api';

// Pure filter, status/document derivation, masking, and formatting helpers for Sale Brokerage Application (VPA05010201).

export type SaleDateRange = [Dayjs | null, Dayjs | null] | null;

export type SaleStatusFilter =
  | 'EXCEPT_CNCL'
  | ''
  | 'RECEIVED'
  | 'DCIN'
  | 'DCOK'
  | 'PENDING_APPROVAL'
  | 'CMPL'
  | 'CNCL';

export type SaleChannelFilter = '' | 'WEB' | 'MANL';

export interface SaleApplicationFilter {
  period: SaleDateRange;
  status: SaleStatusFilter;
  channel: SaleChannelFilter;
  mbrNo: string;
  receiver: string;
  keyword: string;
}

export type SaleStatusKey =
  | 'received'
  | 'additionalInfoRequired'
  | 'documentsComplete'
  | 'pendingApproval'
  | 'accepted'
  | 'discontinued';

export type SaleDocumentKey = 'applicationForm' | 'requiredDocuments' | 'acceptanceApproval';

export type SaleDocumentStatusKey =
  | 'received'
  | 'notReceived'
  | 'notRequested'
  | 'inApproval'
  | 'rejected';

export type SaleRowAction = 'ASSIGN_STAFF' | 'REQUEST_APPROVAL' | null;

export const DEFAULT_SORT = { sortBy: 'srvcAplyDmy', sortDirection: 'DESC' } as const;

export function createInitialFilter(now: Dayjs = dayjs()): SaleApplicationFilter {
  const today = now.startOf('day');
  return {
    period: [today.subtract(1, 'month'), today],
    status: 'EXCEPT_CNCL',
    channel: '',
    mbrNo: '',
    receiver: '',
    keyword: '',
  };
}

export function isInvalidPeriod(period: SaleDateRange): boolean {
  return Boolean(
    period?.[0] && period?.[1] && period[0].startOf('day').isAfter(period[1].startOf('day')),
  );
}

export function toSaleApplicationSearch(filter: SaleApplicationFilter): TradeApplicationSearch {
  let sttsCds: TradeApplicationSearch['sttsCds'];
  let approvalStages: TradeApplicationSearch['approvalStages'];

  switch (filter.status) {
    case 'EXCEPT_CNCL':
      sttsCds = ['RCPT', 'PRCS', 'DCIN', 'DCOK', 'CMPL'];
      break;
    case 'RECEIVED':
      sttsCds = ['RCPT', 'PRCS'];
      break;
    case 'DCIN':
      sttsCds = ['DCIN'];
      break;
    case 'DCOK':
      sttsCds = ['DCOK'];
      approvalStages = ['NOT_RECEIVED', 'PROCESSING', 'REJECTED'];
      break;
    case 'PENDING_APPROVAL':
      sttsCds = ['DCOK'];
      approvalStages = ['IN_APPROVAL'];
      break;
    case 'CMPL':
      sttsCds = ['CMPL'];
      break;
    case 'CNCL':
      sttsCds = ['CNCL'];
      break;
    default:
      break;
  }

  return {
    aplyFromDt: filter.period?.[0]?.format('YYYY-MM-DD'),
    aplyToDt: filter.period?.[1]?.format('YYYY-MM-DD'),
    sttsCds,
    approvalStages,
    aplyPathCd: filter.channel || undefined,
    mbrNo: filter.mbrNo.trim() || undefined,
    rcptEmpNm: filter.receiver.trim() || undefined,
    keyword: filter.keyword.trim() || undefined,
  };
}

export function deriveSaleStatus(
  row: Pick<TradeApplicationListItem, 'srvcPrcsSttsCd' | 'approvalStage'>,
): { key: SaleStatusKey; color: StatusBadgeColor } | null {
  switch (row.srvcPrcsSttsCd) {
    case 'RCPT':
    case 'PRCS':
      return { key: 'received', color: 'gray' };
    case 'DCIN':
      return { key: 'additionalInfoRequired', color: 'orange' };
    case 'DCOK':
      return row.approvalStage === 'IN_APPROVAL'
        ? { key: 'pendingApproval', color: 'green' }
        : { key: 'documentsComplete', color: 'blue' };
    case 'CMPL':
      return { key: 'accepted', color: 'navy' };
    case 'CNCL':
      return { key: 'discontinued', color: 'red' };
    default:
      return null;
  }
}

export function deriveDocumentInfo(
  row: Pick<TradeApplicationListItem, 'srvcPrcsSttsCd' | 'approvalStage'>,
): {
  docKey: SaleDocumentKey;
  statusKey: SaleDocumentStatusKey;
  statusColor: StatusBadgeColor;
} | null {
  switch (row.srvcPrcsSttsCd) {
    case 'RCPT':
    case 'PRCS':
      return { docKey: 'applicationForm', statusKey: 'received', statusColor: 'orange' };
    case 'DCIN':
      return { docKey: 'requiredDocuments', statusKey: 'notReceived', statusColor: 'orange' };
    case 'DCOK':
      if (row.approvalStage === 'IN_APPROVAL') {
        return { docKey: 'acceptanceApproval', statusKey: 'inApproval', statusColor: 'gray' };
      }
      if (row.approvalStage === 'REJECTED') {
        return { docKey: 'acceptanceApproval', statusKey: 'rejected', statusColor: 'red' };
      }
      return { docKey: 'acceptanceApproval', statusKey: 'notRequested', statusColor: 'gray' };
    default:
      return null;
  }
}

export function deriveRowAction(
  row: Pick<TradeApplicationListItem, 'srvcPrcsSttsCd' | 'approvalStage' | 'availableAction'>,
  canWrite: boolean,
): SaleRowAction {
  if (!canWrite) return null;
  if (row.srvcPrcsSttsCd === 'RCPT' && row.availableAction === 'RECEIVE') {
    return 'ASSIGN_STAFF';
  }
  if (
    row.srvcPrcsSttsCd === 'DCOK' &&
    row.approvalStage !== 'IN_APPROVAL' &&
    row.availableAction === 'REQUEST_APPROVAL'
  ) {
    return 'REQUEST_APPROVAL';
  }
  return null;
}

export function hasApplicationForm(
  row: Pick<TradeApplicationListItem, 'aplyPathCd' | 'esntlDcmntScnFile' | 'scanAttachedYn'>,
): boolean {
  if (row.aplyPathCd === 'WEB') return true;
  if (row.aplyPathCd === 'MANL') {
    return Boolean(row.esntlDcmntScnFile || row.scanAttachedYn === 'Y');
  }
  return false;
}

/** Masks person names as `first word + *** + last word` (VPA05010201 §2.14). */
export function maskPersonName(name?: string | null): string {
  const trimmed = name?.trim();
  if (!trimmed || trimmed === '-') return '-';
  if (trimmed.includes('***')) return trimmed;
  const words = trimmed.split(/\s+/);
  if (words.length === 1) return `${words[0].charAt(0)}***`;
  return `${words[0]} *** ${words[words.length - 1]}`;
}

/** `ddMMyyyy` or ISO date → `DD-MM-YYYY`; `-` when empty. */
export function formatDateDash(value?: string | null): string {
  const trimmed = value?.trim();
  if (!trimmed) return '-';
  const dmyMatch = /^(\d{2})(\d{2})(\d{4})$/.exec(trimmed);
  if (dmyMatch) return `${dmyMatch[1]}-${dmyMatch[2]}-${dmyMatch[3]}`;
  const parsed = dayjs(trimmed);
  return parsed.isValid() ? parsed.format('DD-MM-YYYY') : trimmed;
}

/** Formats asking price with currency after the amount (e.g. `850.000.000 VND`), `-` when absent. */
export function formatAskingPrice(amount?: number | null, currency?: string | null): string {
  if (amount === undefined || amount === null) return '-';
  const crnc = currency || 'VND';
  const formatted =
    crnc === 'VND'
      ? Number(amount).toLocaleString('vi-VN', { maximumFractionDigits: 0 })
      : Number(amount).toLocaleString('en-US', { maximumFractionDigits: 2 });
  return `${formatted} ${crnc}`;
}

export function formatNplOrLotCode(
  row: Pick<TradeApplicationListItem, 'bndLotYn' | 'bndLotNo' | 'bndLotId' | 'bndCd'>,
): string {
  if (row.bndLotYn === 'Y') return row.bndLotNo || row.bndLotId || '-';
  return row.bndCd || '-';
}

// ── Detail popup (VPA050102P02) ────────────────────────────────────────────

export type SaleStepIndex = 0 | 1 | 2 | 3;

export interface SaleStepState {
  /** Step the application is at (or stopped at). */
  current: SaleStepIndex;
  stopped: boolean;
}

/** Stepper position: Receipt → Document Check → Acceptance Approval → Accepted. */
export function deriveStepState(detail: {
  srvcPrcsSttsCd?: string;
  approvalStage?: string;
  tkcgEmpNo?: string;
  dcmntCmpltYn?: string;
}): SaleStepState {
  switch (detail.srvcPrcsSttsCd) {
    case 'CMPL':
      return { current: 3, stopped: false };
    case 'CNCL': {
      // shortcut: the stop point is inferred from the officer / document flags, the API has no "stopped at" field.
      const reached: SaleStepIndex = detail.tkcgEmpNo ? (detail.dcmntCmpltYn === 'Y' ? 2 : 1) : 0;
      return { current: reached, stopped: true };
    }
    case 'DCOK':
      return { current: 2, stopped: false };
    case 'PRCS':
    case 'DCIN':
      return { current: 1, stopped: false };
    default:
      return { current: 0, stopped: false };
  }
}

/** [Edit] is hidden for Pending Approval, Accepted and Discontinued. */
export function canEditApplication(detail: {
  srvcPrcsSttsCd?: string;
  approvalStage?: string;
}): boolean {
  if (detail.srvcPrcsSttsCd === 'CMPL' || detail.srvcPrcsSttsCd === 'CNCL') return false;
  return detail.approvalStage !== 'IN_APPROVAL';
}

export interface SaleInfo {
  principal: number;
  /** Percent, rounded to 2 decimals; undefined without an asking price or principal. */
  discountRate?: number;
  /** Asking price × 2%. */
  estimatedFee?: number;
}

export const FEE_RATE = 0.02;

/** Discount rate = (principal − asking price) / principal; estimated fee = asking price × 2%. */
export function computeSaleInfo(
  npls: { prnBlnc?: number }[] | undefined,
  askingPrice?: number | null,
): SaleInfo {
  const principal = (npls ?? []).reduce((sum, npl) => sum + (npl.prnBlnc ?? 0), 0);
  const hasPrice = askingPrice !== undefined && askingPrice !== null;
  return {
    principal,
    discountRate:
      hasPrice && principal > 0
        ? Math.round(((principal - askingPrice) / principal) * 10000) / 100
        : undefined,
    // shortcut: no minimum fee, Fee Management values are not exposed to this screen; add when the API sends it.
    estimatedFee: hasPrice ? Math.round(askingPrice * FEE_RATE) : undefined,
  };
}

/** `20` → `20%`, `-` when empty. */
export function formatRate(value?: number): string {
  return value === undefined ? '-' : `${value}%`;
}
