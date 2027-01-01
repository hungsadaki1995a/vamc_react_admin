import dayjs from 'dayjs';
import type { Dayjs } from 'dayjs';
import i18n from '@/lib/i18n';
import type {
  AuctionBidType,
  AuctionItem,
  AuctionPostingRequest,
  AuctionRequest,
  AuctionType,
} from '@/api/auction/auction-api';
import { AUCTION_MESSAGES } from '../_shared/auction-messages';
import { toEditorHtml } from '../_shared/rich-text';

// Form state of the Auction Register / Edit popup (VPA060501P01) and its validation, which mirrors the
// constraints of the backend AuctionRequest so a save is not answered with a 400.

export const auctionStepTitles = () => [
  i18n.t('auction.sections.auctionInformation'),
  i18n.t('auction.sections.noticePosting'),
];

export const API_DATE = 'YYYY-MM-DD';
export const API_DATE_TIME = 'YYYY-MM-DDTHH:mm:ss';

/** Field keys are the request field names, so 400 field messages land under the same inputs. */
export interface AuctionFormState {
  /** Type: re-notice (repeats `prntAuctnNo`) or new notice. Display only. */
  renotice: boolean;
  prntAuctnNo: string;
  auctnNm: string;
  auctnType: AuctionType | '';
  auctnBidType: AuctionBidType;
  picNm: string;
  noticeApproverEmpNo: string;
  /** Display only. */
  noticeApproverNm: string;
  mainPstgYn: 'Y' | 'N';
  bndCd: string;
  /** NPLs of the picked collateral; the choice is shown when there is more than one. */
  bndCds: string[];
  cltrAstCd: string;
  /** Display only. */
  cltrAstNm: string;
  cltrAstEngNm: string;
  apprc: number | null;
  lowstBidPrc: number | null;
  lowstBidUntprc: number | null;
  granteAmtRt: number | null;
  ptcpFeeAmt: number | null;
  crncCd: string;
  pbancBgngDt: Dayjs | null;
  aplyEndDt: Dayjs | null;
  auctnBgngDt: Dayjs | null;
  auctnEndDt: Dayjs | null;
  /** Editor HTML. */
  infoRlsCn: string;
  /** Notice Posting, editable once approved. */
  prtlPstgCnfmYn: 'Y' | 'N';
  auctnDcmntCnfmYn: 'Y' | 'N';
  expsrYn: 'Y' | 'N';
}

export type AuctionFormField = Exclude<
  keyof AuctionFormState,
  'bndCds' | 'cltrAstNm' | 'cltrAstEngNm' | 'noticeApproverNm' | 'renotice'
>;
export type AuctionFormErrors = Partial<Record<AuctionFormField, string>>;

export const AUCTION_FORM_LIMITS = {
  auctnNm: 500,
  picNm: 100,
  /** Counted by the server with the markup. */
  infoRlsCn: 20000,
  /** 20 integer digits (DECIMAL(22,2)). */
  amountMax: 1e20,
} as const;

/** Bid increment presets of the design; each click adds the amount. */
export const BID_INCREMENT_PRESETS = [1_000_000, 5_000_000, 10_000_000, 50_000_000];

/** Business days between the application deadline and the auction start date (E03). */
const DEADLINE_BUSINESS_DAYS = 3;
export const DEADLINE_HOUR = 17;
/** Times are set in steps of this many minutes; the server refuses the others. */
const TIME_STEP_MINUTES = 15;
/** Shortest auction (E04). */
const MIN_AUCTION_MINUTES = 15;

export function emptyAuctionForm(picNm = ''): AuctionFormState {
  return {
    renotice: false,
    prntAuctnNo: '',
    auctnNm: '',
    auctnType: 'EN',
    auctnBidType: 'GNB',
    picNm,
    noticeApproverEmpNo: '',
    noticeApproverNm: '',
    mainPstgYn: 'N',
    bndCd: '',
    bndCds: [],
    cltrAstCd: '',
    cltrAstNm: '',
    cltrAstEngNm: '',
    apprc: null,
    lowstBidPrc: null,
    lowstBidUntprc: null,
    granteAmtRt: null,
    ptcpFeeAmt: null,
    crncCd: 'VND',
    pbancBgngDt: null,
    aplyEndDt: null,
    auctnBgngDt: null,
    auctnEndDt: null,
    infoRlsCn: '',
    prtlPstgCnfmYn: 'N',
    auctnDcmntCnfmYn: 'N',
    expsrYn: 'N',
  };
}

function toDayjs(value?: string): Dayjs | null {
  if (!value) return null;
  const parsed = dayjs(value);
  return parsed.isValid() ? parsed : null;
}

export function toAuctionForm(auction: AuctionItem): AuctionFormState {
  return {
    renotice: Boolean(auction.prntAuctnNo),
    prntAuctnNo: auction.prntAuctnNo ?? '',
    auctnNm: auction.auctnNm ?? '',
    auctnType: (auction.auctnType as AuctionType | undefined) ?? '',
    auctnBidType: auction.auctnBidType === 'PXB' ? 'PXB' : 'GNB',
    picNm: auction.picNm ?? '',
    noticeApproverEmpNo: auction.noticeApproverEmpNo ?? '',
    noticeApproverNm: auction.noticeApproverNm ?? '',
    mainPstgYn: auction.mainPstgYn === 'Y' ? 'Y' : 'N',
    bndCd: auction.bndCd ?? '',
    bndCds: auction.bndCd ? [auction.bndCd] : [],
    cltrAstCd: auction.cltrAstCd ?? '',
    cltrAstNm: auction.cltrAstNm ?? '',
    cltrAstEngNm: '',
    apprc: auction.apprc ?? null,
    lowstBidPrc: auction.lowstBidPrc ?? null,
    lowstBidUntprc: auction.lowstBidUntprc ?? null,
    granteAmtRt: auction.granteAmtRt ?? null,
    ptcpFeeAmt: auction.ptcpFeeAmt ?? null,
    crncCd: auction.crncCd ?? 'VND',
    pbancBgngDt: toDayjs(auction.pbancBgngDt ?? auction.pbancBgngDate),
    aplyEndDt: toDayjs(auction.aplyEndDt),
    auctnBgngDt: toDayjs(auction.auctnBgngDt),
    auctnEndDt: toDayjs(auction.auctnEndDt),
    infoRlsCn: toEditorHtml(auction.infoRlsCn),
    prtlPstgCnfmYn: auction.prtlPstgCnfmYn === 'Y' ? 'Y' : 'N',
    auctnDcmntCnfmYn: auction.auctnDcmntCnfmYn === 'Y' ? 'Y' : 'N',
    expsrYn: auction.expsrYn === 'Y' ? 'Y' : 'N',
  };
}

/**
 * Form of a re-notice: the previous auction without its schedule. The staff in charge and the approver already
 * entered are kept.
 */
export function toRenoticeForm(previous: AuctionItem, entered: AuctionFormState): AuctionFormState {
  const form = toAuctionForm(previous);
  const approver = entered.noticeApproverEmpNo ? entered : form;
  return {
    ...form,
    renotice: true,
    prntAuctnNo: previous.auctnNo,
    picNm: entered.picNm || form.picNm,
    noticeApproverEmpNo: approver.noticeApproverEmpNo,
    noticeApproverNm: approver.noticeApproverNm,
    pbancBgngDt: null,
    aplyEndDt: null,
    auctnBgngDt: null,
    auctnEndDt: null,
    prtlPstgCnfmYn: 'N',
    auctnDcmntCnfmYn: 'N',
    expsrYn: 'N',
  };
}

/** The date `days` business days before `date`; `holidays` = public holidays as yyyyMMdd. */
export function businessDaysBefore(date: Dayjs, days: number, holidays: string[]): Dayjs {
  let result = date.startOf('day');
  for (let left = days; left > 0;) {
    result = result.subtract(1, 'day');
    const weekend = result.day() === 0 || result.day() === 6;
    if (!weekend && !holidays.includes(result.format('YYYYMMDD'))) left -= 1;
  }
  return result;
}

/** Default Application Deadline: 3 business days before the auction start date, 17:00. */
export function defaultDeadline(auctnBgngDt: Dayjs, holidays: string[]): Dayjs {
  return businessDaysBefore(auctnBgngDt, DEADLINE_BUSINESS_DAYS, holidays).hour(DEADLINE_HOUR);
}

/** Message of the first broken schedule rule (E02, E03, E04) of a form without missing fields. */
export function scheduleErrorOf(values: AuctionFormState, holidays: string[]): string | undefined {
  const { pbancBgngDt, aplyEndDt, auctnBgngDt, auctnEndDt } = values;
  if (!pbancBgngDt || !aplyEndDt || !auctnBgngDt || !auctnEndDt) return undefined;
  if (!aplyEndDt.isAfter(pbancBgngDt, 'minute')) return AUCTION_MESSAGES.deadlineBeforeNotice;
  const latest = businessDaysBefore(auctnBgngDt, DEADLINE_BUSINESS_DAYS, holidays);
  if (aplyEndDt.isAfter(latest, 'day')) return AUCTION_MESSAGES.deadlineTooLate;
  const minutes = auctnEndDt.startOf('minute').diff(auctnBgngDt.startOf('minute'), 'minute');
  return minutes < MIN_AUCTION_MINUTES ? AUCTION_MESSAGES.auctionTooShort : undefined;
}

function tooLong(value: string, max: number): string | undefined {
  return value.trim().length > max ? AUCTION_MESSAGES.maxLength(max) : undefined;
}

/** Message of a required amount: missing, out of range or undefined. */
function amountError(label: string, value: number | null, zeroAllowed = false): string | undefined {
  if (value === null) return AUCTION_MESSAGES.fieldRequired(label);
  if (zeroAllowed ? value < 0 : value <= 0) {
    return zeroAllowed ? AUCTION_MESSAGES.nonNegativeAmount : AUCTION_MESSAGES.positiveAmount;
  }
  return value >= AUCTION_FORM_LIMITS.amountMax ? AUCTION_MESSAGES.amountTooLarge : undefined;
}

/** Field → message of every rule the form breaks (E01); the schedule rules are in `scheduleErrorOf`. */
export function validateAuctionForm(values: AuctionFormState): AuctionFormErrors {
  const errors: AuctionFormErrors = {};
  const put = (field: AuctionFormField, message?: string) => {
    if (message && !errors[field]) errors[field] = message;
  };
  const required = (field: AuctionFormField, label: string) =>
    put(field, values[field] ? undefined : AUCTION_MESSAGES.fieldRequired(label));

  if (values.renotice) required('prntAuctnNo', i18n.t('auction.fields.previousAuctionNo'));
  put(
    'auctnNm',
    values.auctnNm.trim()
      ? undefined
      : AUCTION_MESSAGES.fieldRequired(i18n.t('auction.fields.auctionName')),
  );
  put('auctnNm', tooLong(values.auctnNm, AUCTION_FORM_LIMITS.auctnNm));
  required('picNm', i18n.t('auction.fields.auctionStaff'));
  put('picNm', tooLong(values.picNm, AUCTION_FORM_LIMITS.picNm));
  required('noticeApproverEmpNo', i18n.t('auction.fields.approver'));
  required('cltrAstCd', i18n.t('auction.fields.collateral'));
  if (values.cltrAstCd) required('bndCd', i18n.t('auction.fields.npl'));

  put('lowstBidPrc', amountError(i18n.t('auction.fields.startingPrice'), values.lowstBidPrc));
  if (values.granteAmtRt === null) {
    put('granteAmtRt', AUCTION_MESSAGES.fieldRequired(i18n.t('auction.fields.depositRate')));
  } else if (values.granteAmtRt < 0 || values.granteAmtRt > 100) {
    put('granteAmtRt', AUCTION_MESSAGES.depositRateRange);
  }
  put(
    'ptcpFeeAmt',
    amountError(i18n.t('auction.fields.participationFee'), values.ptcpFeeAmt, true),
  );
  put('lowstBidUntprc', amountError(i18n.t('auction.fields.bidIncrement'), values.lowstBidUntprc));

  required('pbancBgngDt', i18n.t('auction.fields.noticeStart'));
  required('aplyEndDt', i18n.t('auction.fields.applicationDeadline'));
  required('auctnBgngDt', i18n.t('auction.fields.auctionStart'));
  required('auctnEndDt', i18n.t('auction.fields.auctionEnd'));
  // A notice saved before the rule can hold any minute.
  SCHEDULE_FIELDS.forEach((field) => {
    const minute = values[field]?.minute() ?? 0;
    put(field, minute % TIME_STEP_MINUTES ? AUCTION_MESSAGES.timeStep : undefined);
  });

  put('infoRlsCn', tooLong(values.infoRlsCn, AUCTION_FORM_LIMITS.infoRlsCn));
  return errors;
}

/** Fields of the Auction Schedule. */
export const SCHEDULE_FIELDS = ['pbancBgngDt', 'aplyEndDt', 'auctnBgngDt', 'auctnEndDt'] as const;

/** Request body of a form that passed the validation; blank optional fields are left out. */
export function toAuctionRequest(values: AuctionFormState): AuctionRequest {
  const text = (value: string) => value.trim() || undefined;
  return {
    prntAuctnNo: values.renotice ? values.prntAuctnNo : undefined,
    auctnNm: values.auctnNm.trim(),
    auctnType: values.auctnType as AuctionType,
    auctnBidType: values.auctnBidType,
    picNm: text(values.picNm),
    noticeApproverEmpNo: values.noticeApproverEmpNo,
    mainPstgYn: values.mainPstgYn,
    bndCd: values.bndCd.trim(),
    cltrAstCd: values.cltrAstCd || undefined,
    apprc: values.apprc ?? undefined,
    lowstBidPrc: values.lowstBidPrc as number,
    lowstBidUntprc: values.lowstBidUntprc ?? undefined,
    granteAmtRt: values.granteAmtRt ?? undefined,
    ptcpFeeAmt: values.ptcpFeeAmt ?? 0,
    crncCd: text(values.crncCd) ?? 'VND',
    pbancBgngDt: (values.pbancBgngDt as Dayjs).second(0).format(API_DATE_TIME),
    // The notice is shown until the auction ends.
    pbancEndDate: (values.auctnEndDt as Dayjs).format(API_DATE),
    aplyEndDt: (values.aplyEndDt as Dayjs).second(0).format(API_DATE_TIME),
    auctnBgngDt: (values.auctnBgngDt as Dayjs).second(0).format(API_DATE_TIME),
    auctnEndDt: (values.auctnEndDt as Dayjs).second(0).format(API_DATE_TIME),
    infoRlsCn: text(values.infoRlsCn),
  };
}

/** Edit of an approved auction. `documentCount` = Auction Rules and Notice files after the save. */
export function validatePostingForm(
  values: AuctionFormState,
  documentCount: number,
): AuctionFormErrors {
  const errors: AuctionFormErrors = {};
  const details = tooLong(values.infoRlsCn, AUCTION_FORM_LIMITS.infoRlsCn);
  if (details) errors.infoRlsCn = details;
  if (values.auctnDcmntCnfmYn === 'Y' && documentCount === 0) {
    errors.auctnDcmntCnfmYn = AUCTION_MESSAGES.documentsMissing;
  }
  return errors;
}

/** Display Y is offered after both pre-display checks. */
export function isPreDisplayChecked(
  values: Partial<Pick<AuctionFormState, 'prtlPstgCnfmYn' | 'auctnDcmntCnfmYn'>>,
): boolean {
  return values.prtlPstgCnfmYn === 'Y' && values.auctnDcmntCnfmYn === 'Y';
}

export function toPostingRequest(values: AuctionFormState): AuctionPostingRequest {
  return {
    prtlPstgCnfmYn: values.prtlPstgCnfmYn,
    auctnDcmntCnfmYn: values.auctnDcmntCnfmYn,
    expsrYn: values.expsrYn,
    infoRlsCn: values.infoRlsCn.trim() || undefined,
  };
}
