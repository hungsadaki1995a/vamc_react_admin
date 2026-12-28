import dayjs from 'dayjs';
import type { Dayjs } from 'dayjs';
import type {
  AuctionBidType,
  AuctionItem,
  AuctionRequest,
  AuctionType,
} from '@/api/auction/auction-api';
import { SYS_MESSAGES } from '@/config/sys-messages';
import { AUCTION_MESSAGES } from '../_shared/auction-messages';

// Form state of the Auction Register / Edit popup (VPA060501P01) and its validation, which mirrors the
// constraints of the backend AuctionRequest so a save is not answered with a 400.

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
  expsrYn: 'Y' | 'N';
  mainPstgYn: 'Y' | 'N';
  bndCd: string;
  /** Display only. */
  bndNm: string;
  cltrAstCd: string;
  apprc: number | null;
  lowstBidPrc: number | null;
  lowstBidUntprc: number | null;
  granteAmtRt: number | null;
  ptcpFeeAmt: number | null;
  crncCd: string;
  pbancBgngDate: Dayjs | null;
  pbancEndDate: Dayjs | null;
  aplyEndDt: Dayjs | null;
  auctnBgngDt: Dayjs | null;
  auctnEndDt: Dayjs | null;
  infoRlsUrlAddr: string;
  infoRlsCn: string;
}

export type AuctionFormField = Exclude<keyof AuctionFormState, 'bndNm' | 'renotice'>;
export type AuctionFormErrors = Partial<Record<AuctionFormField, string>>;

export const AUCTION_FORM_LIMITS = {
  auctnNm: 500,
  picNm: 100,
  infoRlsUrlAddr: 2000,
  infoRlsCn: 20000,
  /** 20 integer digits (DECIMAL(22,2)). */
  amountMax: 1e20,
} as const;

/** Bid increment presets of the design; each click adds the amount. */
export const BID_INCREMENT_PRESETS = [1_000_000, 5_000_000, 10_000_000, 50_000_000];

const NPL_CODE = /^KN\d{8}$/;
const COLLATERAL_CODE = /^[A-Z0-9]{1,12}$/;
const CURRENCY = /^[A-Z]{3}$/;
const HTTP_URL = /^https?:\/\/\S+$/;

export function emptyAuctionForm(picNm = ''): AuctionFormState {
  return {
    renotice: false,
    prntAuctnNo: '',
    auctnNm: '',
    auctnType: 'EN',
    auctnBidType: 'GNB',
    picNm,
    expsrYn: 'Y',
    mainPstgYn: 'N',
    bndCd: '',
    bndNm: '',
    cltrAstCd: '',
    apprc: null,
    lowstBidPrc: null,
    lowstBidUntprc: null,
    granteAmtRt: null,
    ptcpFeeAmt: null,
    crncCd: 'VND',
    pbancBgngDate: null,
    pbancEndDate: null,
    aplyEndDt: null,
    auctnBgngDt: null,
    auctnEndDt: null,
    infoRlsUrlAddr: '',
    infoRlsCn: '',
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
    expsrYn: auction.expsrYn === 'N' ? 'N' : 'Y',
    mainPstgYn: auction.mainPstgYn === 'Y' ? 'Y' : 'N',
    bndCd: auction.bndCd ?? '',
    bndNm: auction.bndNm ?? '',
    cltrAstCd: auction.cltrAstCd ?? '',
    apprc: auction.apprc ?? null,
    lowstBidPrc: auction.lowstBidPrc ?? null,
    lowstBidUntprc: auction.lowstBidUntprc ?? null,
    granteAmtRt: auction.granteAmtRt ?? null,
    ptcpFeeAmt: auction.ptcpFeeAmt ?? null,
    crncCd: auction.crncCd ?? 'VND',
    pbancBgngDate: toDayjs(auction.pbancBgngDate),
    pbancEndDate: toDayjs(auction.pbancEndDate),
    aplyEndDt: toDayjs(auction.aplyEndDt),
    auctnBgngDt: toDayjs(auction.auctnBgngDt),
    auctnEndDt: toDayjs(auction.auctnEndDt),
    infoRlsUrlAddr: auction.infoRlsUrlAddr ?? '',
    infoRlsCn: auction.infoRlsCn ?? '',
  };
}

/**
 * Form of a re-notice: the previous auction without its schedule. The staff in charge already entered is kept.
 */
export function toRenoticeForm(previous: AuctionItem, picNm: string): AuctionFormState {
  const form = toAuctionForm(previous);
  return {
    ...form,
    renotice: true,
    prntAuctnNo: previous.auctnNo,
    picNm: picNm || form.picNm,
    pbancBgngDate: null,
    pbancEndDate: null,
    aplyEndDt: null,
    auctnBgngDt: null,
    auctnEndDt: null,
  };
}

function tooLong(value: string, max: number): string | undefined {
  return value.trim().length > max ? AUCTION_MESSAGES.maxLength(max) : undefined;
}

/** Field → message of every rule the form breaks; empty when it can be saved. */
export function validateAuctionForm(values: AuctionFormState): AuctionFormErrors {
  const errors: AuctionFormErrors = {};
  const put = (field: AuctionFormField, message?: string) => {
    if (message && !errors[field]) errors[field] = message;
  };
  const required = SYS_MESSAGES.required;

  put('prntAuctnNo', values.renotice && !values.prntAuctnNo ? required : undefined);

  put(
    'auctnNm',
    values.auctnNm.trim() ? tooLong(values.auctnNm, AUCTION_FORM_LIMITS.auctnNm) : required,
  );
  put('auctnType', values.auctnType ? undefined : required);
  put('picNm', tooLong(values.picNm, AUCTION_FORM_LIMITS.picNm));

  const bndCd = values.bndCd.trim();
  put(
    'bndCd',
    !bndCd ? required : NPL_CODE.test(bndCd) ? undefined : AUCTION_MESSAGES.nplCodeInvalid,
  );
  if (values.cltrAstCd && !COLLATERAL_CODE.test(values.cltrAstCd)) put('cltrAstCd', required);

  if (values.apprc !== null) {
    put('apprc', values.apprc < 0 ? AUCTION_MESSAGES.nonNegativeAmount : undefined);
    put(
      'apprc',
      values.apprc >= AUCTION_FORM_LIMITS.amountMax ? AUCTION_MESSAGES.amountTooLarge : undefined,
    );
  }
  if (values.lowstBidPrc === null) put('lowstBidPrc', required);
  else {
    put('lowstBidPrc', values.lowstBidPrc <= 0 ? AUCTION_MESSAGES.positiveAmount : undefined);
    put(
      'lowstBidPrc',
      values.lowstBidPrc >= AUCTION_FORM_LIMITS.amountMax
        ? AUCTION_MESSAGES.amountTooLarge
        : undefined,
    );
  }
  if (values.lowstBidUntprc !== null) {
    put('lowstBidUntprc', values.lowstBidUntprc <= 0 ? AUCTION_MESSAGES.positiveAmount : undefined);
    put(
      'lowstBidUntprc',
      values.lowstBidUntprc >= AUCTION_FORM_LIMITS.amountMax
        ? AUCTION_MESSAGES.amountTooLarge
        : undefined,
    );
  }
  if (values.granteAmtRt !== null && (values.granteAmtRt < 0 || values.granteAmtRt > 100)) {
    put('granteAmtRt', AUCTION_MESSAGES.depositRateRange);
  }
  if (values.ptcpFeeAmt !== null) {
    put('ptcpFeeAmt', values.ptcpFeeAmt < 0 ? AUCTION_MESSAGES.nonNegativeAmount : undefined);
    put(
      'ptcpFeeAmt',
      values.ptcpFeeAmt >= AUCTION_FORM_LIMITS.amountMax
        ? AUCTION_MESSAGES.amountTooLarge
        : undefined,
    );
  }
  if (values.crncCd.trim() && !CURRENCY.test(values.crncCd.trim())) {
    put('crncCd', AUCTION_MESSAGES.currencyInvalid);
  }

  const { pbancBgngDate, pbancEndDate, aplyEndDt, auctnBgngDt, auctnEndDt } = values;
  put('auctnBgngDt', auctnBgngDt ? undefined : required);
  put('auctnEndDt', auctnEndDt ? undefined : required);
  if (auctnBgngDt && auctnEndDt && !auctnBgngDt.isBefore(auctnEndDt, 'minute')) {
    put('auctnEndDt', AUCTION_MESSAGES.auctionPeriodInvalid);
  }
  if (aplyEndDt && auctnBgngDt && aplyEndDt.isAfter(auctnBgngDt, 'minute')) {
    put('aplyEndDt', AUCTION_MESSAGES.deadlineAfterAuction);
  }
  if (pbancBgngDate && pbancEndDate && pbancBgngDate.isAfter(pbancEndDate, 'day')) {
    put('pbancEndDate', AUCTION_MESSAGES.noticePeriodInvalid);
  }
  if (pbancBgngDate && auctnBgngDt && pbancBgngDate.isAfter(auctnBgngDt, 'day')) {
    put('pbancBgngDate', AUCTION_MESSAGES.noticeAfterAuction);
  }

  const url = values.infoRlsUrlAddr.trim();
  if (url) {
    put('infoRlsUrlAddr', tooLong(url, AUCTION_FORM_LIMITS.infoRlsUrlAddr));
    put('infoRlsUrlAddr', HTTP_URL.test(url) ? undefined : AUCTION_MESSAGES.urlInvalid);
  }
  put('infoRlsCn', tooLong(values.infoRlsCn, AUCTION_FORM_LIMITS.infoRlsCn));
  return errors;
}

/** Request body of a form that passed `validateAuctionForm`; blank optional fields are left out. */
export function toAuctionRequest(values: AuctionFormState): AuctionRequest {
  const text = (value: string) => value.trim() || undefined;
  return {
    prntAuctnNo: values.renotice ? values.prntAuctnNo : undefined,
    auctnNm: values.auctnNm.trim(),
    auctnType: values.auctnType as AuctionType,
    auctnBidType: values.auctnBidType,
    picNm: text(values.picNm),
    expsrYn: values.expsrYn,
    mainPstgYn: values.mainPstgYn,
    bndCd: values.bndCd.trim(),
    cltrAstCd: values.cltrAstCd || undefined,
    apprc: values.apprc ?? undefined,
    lowstBidPrc: values.lowstBidPrc as number,
    lowstBidUntprc: values.lowstBidUntprc ?? undefined,
    granteAmtRt: values.granteAmtRt ?? undefined,
    // The server keeps the stored fee when it is left out, so an emptied fee is sent as 0.
    ptcpFeeAmt: values.ptcpFeeAmt ?? 0,
    crncCd: text(values.crncCd) ?? 'VND',
    pbancBgngDate: values.pbancBgngDate?.format(API_DATE),
    pbancEndDate: values.pbancEndDate?.format(API_DATE),
    aplyEndDt: values.aplyEndDt?.second(0).format(API_DATE_TIME),
    auctnBgngDt: (values.auctnBgngDt as Dayjs).second(0).format(API_DATE_TIME),
    auctnEndDt: (values.auctnEndDt as Dayjs).second(0).format(API_DATE_TIME),
    infoRlsUrlAddr: text(values.infoRlsUrlAddr),
    infoRlsCn: text(values.infoRlsCn),
  };
}
