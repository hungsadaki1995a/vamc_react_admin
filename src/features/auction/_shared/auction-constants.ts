import dayjs from 'dayjs';
import i18n from '@/lib/i18n';
import { codeLabel } from '@/lib/i18n/code-label';
import type { StatusBadgeColor, StatusBadgeVariant } from '@/components/common/badge/StatusBadge';
import type {
  AuctionItem,
  AuctionSearchType,
  BidderItem,
  BidderSearchType,
} from '@/api/auction/auction-api';

// Code → label / badge maps and small pure helpers shared by the three Online Auction Management screens.
// Labels are the locale groups `auction.*`, read when they are shown so that they follow the active language.

export const auctionBreadcrumb = (title: string) => [
  i18n.t('auction.breadcrumb.root'),
  i18n.t('auction.breadcrumb.online'),
  title,
];

/** Column of right-aligned figures under a centred heading. */
export const FIGURE_COLUMN = {
  align: 'right',
  onHeaderCell: () => ({ style: { textAlign: 'center' as const } }),
} as const;

/** List size of the auction boards. */
export const AUCTION_PAGE_SIZE = 20;

export interface SearchTypeOption {
  value: AuctionSearchType;
  label: string;
}

export interface CodeBadgeSpec {
  label: string;
  color: StatusBadgeColor;
  variant?: StatusBadgeVariant;
}

/** Badge specs of the codes in the locale group `auction.<group>`. */
export function badgeSpecs(
  group: string,
  looks: Record<string, Omit<CodeBadgeSpec, 'label'>>,
): Record<string, CodeBadgeSpec> {
  return Object.fromEntries(
    Object.entries(looks).map(([code, look]) => [
      code,
      {
        ...look,
        get label() {
          return codeLabel(`auction.${group}`, code);
        },
      },
    ]),
  );
}

/** Auction status of the design; each one groups several AUCTN_STTS_CD (`auctionStatusOf`). */
export const AUCTION_STATUS = badgeSpecs('status', {
  AWAITING: { color: 'gray', variant: 'filled' },
  IN_PROGRESS: { color: 'blue', variant: 'filled' },
  ENDED: { color: 'orange', variant: 'filled' },
  COMPLETED: { color: 'navy', variant: 'filled' },
});

/** Not listed: RD and PR, which come before the auction number is issued. */
const AUCTION_STATUS_CODES: Record<string, string[]> = {
  AWAITING: ['AN'],
  IN_PROGRESS: ['IP', 'PS'],
  ENDED: ['AW', 'WP', 'FL', 'DF', 'CN', 'CL'],
  // The search finds the completed auctions as ST, whatever their result.
  COMPLETED: ['ST'],
};

/** Notice status (`noticeSttsCd`). */
export const NOTICE_STATUS = badgeSpecs('noticeStatus', {
  DRAFT: { color: 'gray', variant: 'filled' },
  OPEN: { color: 'blue', variant: 'filled' },
  CLOSED: { color: 'navy', variant: 'filled' },
});

/** AUCTN_PBANC_STTS_CD — approval of the notice. Not requested shows "-" in lists (design). */
export const AUCTION_APPROVAL_STATUS = badgeSpecs('approvalStatus', {
  DR: { color: 'gray' },
  RQ: { color: 'gray' },
  AP: { color: 'green' },
  RJ: { color: 'red' },
});

/** Auction result of the design, derived from the status once the session has ended. */
export const AUCTION_RESULT = badgeSpecs('result', {
  WON: { color: 'green', variant: 'filled' },
  FAILED: { color: 'orange', variant: 'filled' },
  SUSPENDED: { color: 'navy', variant: 'filled' },
});

/** DCMNT_RCPT_STTS_CD. */
export const BIDDER_DOCUMENT_STATUS = badgeSpecs('documentStatus', {
  NR: { color: 'gray' },
  RC: { color: 'green' },
});

/** GRAMT_PRCS_SE_CD. */
export const BIDDER_DEPOSIT_STATUS = badgeSpecs('paymentStatus', {
  UN: { color: 'gray' },
  PA: { color: 'green' },
});

/** Deposit processing (`dpstPrcsCd`). */
export const DEPOSIT_PROCESSING = badgeSpecs('depositProcessing', {
  RP: { color: 'orange' },
  RF: { color: 'blue' },
  FF: { color: 'red' },
  CV: { color: 'green' },
});

/** "Individual Full Member"; empty when neither is known. */
export function memberTypeText({
  mbrTypeCd,
  mbrGrdCd,
}: Pick<BidderItem, 'mbrTypeCd' | 'mbrGrdCd'>): string {
  return [
    codeLabel('auction.memberTypes', mbrTypeCd, ''),
    codeLabel('auction.memberGrades', mbrGrdCd, ''),
  ]
    .filter(Boolean)
    .join(' ');
}

/** QLFC_STTS_CD. */
export const BIDDER_QUALIFICATION = badgeSpecs('qualification', {
  AP: { color: 'blue', variant: 'filled' },
  AV: { color: 'green', variant: 'filled' },
  DQ: { color: 'red', variant: 'filled' },
  WD: { color: 'orange', variant: 'filled' },
});

/** PTCP_RSLT_CD. */
export const BIDDER_PARTICIPATION_RESULT = badgeSpecs('participationResult', {
  AB: { color: 'gray' },
  FR: { color: 'red' },
  BW: { color: 'orange' },
  AD: { color: 'orange' },
});

/** Completed / not completed mark of the step cards and the pre-display check. */
export const STEP_STATUS = badgeSpecs('stepStatus', {
  Y: { color: 'green' },
  N: { color: 'gray' },
});

/** Same mark in Bidder Detail and Live Auction Management Detail. */
export const TASK_STATUS = badgeSpecs('taskStatus', {
  Y: { color: 'green' },
  N: { color: 'gray' },
});

/** Phase after the regular bidding (AUCTN_PHS_CD), shown under the auction status; undefined during the bidding. */
export function phaseText(auctnPhsCd?: string | null): string | undefined {
  return auctnPhsCd === 'AR' || auctnPhsCd === 'RB'
    ? codeLabel('auction.phases', auctnPhsCd)
    : undefined;
}

/** Search criteria of the lists; the first one is the default. */
export const auctionSearchTypeOptions = (): SearchTypeOption[] => [
  { value: 'AUCTN_NM', label: i18n.t('auction.fields.auctionName') },
  { value: 'AUCTN_NO', label: i18n.t('auction.fields.auctionNo') },
  { value: 'NTC_NO', label: i18n.t('auction.fields.noticeNo') },
];
/** Search criteria of the Auction Search popup; the first one is the default. */
export const renoticeSearchTypeOptions = (): SearchTypeOption[] => [
  { value: 'AUCTN_NO', label: i18n.t('auction.fields.auctionNo') },
  { value: 'AUCTN_NM', label: i18n.t('auction.fields.auctionName') },
];

/** Search criteria of the bidder list; the first one is the default. */
export const bidderSearchTypeOptions = (): { value: BidderSearchType; label: string }[] => [
  { value: 'APLCNT_NM', label: i18n.t('auction.fields.memberName') },
  { value: 'BDR_NO', label: i18n.t('auction.fields.bidderNo') },
  { value: 'LGN_ID', label: i18n.t('auction.fields.loginId') },
];

export const noticeTypeOptions = () => [
  { value: false, label: i18n.t('auction.noticeTypes.new') },
  { value: true, label: i18n.t('auction.noticeTypes.repeat') },
];

const allOption = () => ({ value: '', label: i18n.t('common.all') });

function toOptions(specs: Record<string, CodeBadgeSpec>) {
  return Object.entries(specs).map(([value, { label }]) => ({ value, label }));
}

/** The search calls the ended status by its full name (design). */
export const auctionStatusOptions = () => [
  allOption(),
  ...toOptions(AUCTION_STATUS).map((option) =>
    option.value === 'ENDED' ? { ...option, label: i18n.t('auction.statusSearch.ENDED') } : option,
  ),
];
export const noticeStatusOptions = () => [allOption(), ...toOptions(NOTICE_STATUS)];
/** Design: Not Requested is not a search condition. */
export const auctionApprovalOptions = () => [
  allOption(),
  ...toOptions(AUCTION_APPROVAL_STATUS).filter(({ value }) => value !== 'DR'),
];
/** Types the deposit can be changed to: not the current one, and the contract deposit only for the winner. */
export function depositChangeOptions(bidder: BidderItem) {
  return toOptions(DEPOSIT_PROCESSING)
    .filter(({ value }) => value !== 'RF' && value !== bidder.dpstPrcsCd)
    .map((option) => ({ ...option, disabled: option.value === 'CV' && !bidder.winner }));
}
/** The two exceptions that allow [Change Processing]. */
export const depositChangeReasonOptions = () =>
  ['FM', 'AE'].map((value) => ({ value, label: codeLabel('auction.reasonTypes', value) }));
export const yesNoOptions = () =>
  ['Y', 'N'].map((value) => ({ value, label: codeLabel('auction.yesNo', value) }));

/** Label of a code, the code itself when unknown, `-` when empty. */
export function codeText(labels: Record<string, { label: string }>, code?: string | null) {
  if (!code) return '-';
  return labels[code]?.label ?? code;
}

/** Status key of `AUCTION_STATUS`, or undefined before the auction number is issued. */
export function auctionStatusOf({
  auctnSttsCd,
  cmptnDt,
}: {
  auctnSttsCd?: string | null;
  cmptnDt?: string | null;
}): string | undefined {
  // A completed auction keeps the code of its result.
  if (cmptnDt) return 'COMPLETED';
  return Object.keys(AUCTION_STATUS_CODES).find((key) =>
    AUCTION_STATUS_CODES[key].includes(auctnSttsCd ?? ''),
  );
}

/** Codes to search for a status key; undefined = every status. */
export function auctionStatusCodes(status: string): string[] | undefined {
  return AUCTION_STATUS_CODES[status];
}

/** Payment key of `BIDDER_DEPOSIT_STATUS`: a deposit refunded or forfeited later was paid. */
export function depositPaymentOf(gramtPrcsSeCd?: string | null): string {
  return !gramtPrcsSeCd || gramtPrcsSeCd === 'UN' ? 'UN' : 'PA';
}

/** Result of one bidder in the auction, `-` while there is none. */
export function bidderResultText(bidder: BidderItem): string {
  if (bidder.qlfcSttsCd === 'WD' || bidder.qlfcSttsCd === 'DQ') {
    return codeText(BIDDER_QUALIFICATION, bidder.qlfcSttsCd);
  }
  if (bidder.ptcpRsltCd) return codeText(BIDDER_PARTICIPATION_RESULT, bidder.ptcpRsltCd);
  const result = auctionResultOf(bidder.auctnSttsCd);
  if (result !== 'WON') return codeText(AUCTION_RESULT, result);
  return bidder.winner ? codeText(AUCTION_RESULT, 'WON') : i18n.t('auction.form.lost');
}

/** Why the deposit is processed that way: the reason entered, or the result it follows from. */
export function depositReasonText(bidder: BidderItem): string {
  if (bidder.grntePrcsRsn) return bidder.grntePrcsRsn;
  if (!bidder.dpstPrcsCd) return '-';
  return bidder.qlfcSttsCd === 'WD'
    ? i18n.t('auction.form.withdrawalBeforeDeadline')
    : bidderResultText(bidder);
}

/** "Participation Confirmed / Applied". */
export function bidderCountText(
  auction: Pick<AuctionItem, 'bidderCount' | 'confirmedCount'>,
): string {
  return `${auction.confirmedCount ?? 0} / ${auction.bidderCount ?? 0}`;
}

/** Result key of `AUCTION_RESULT`, or undefined while the auction has no result yet. */
export function auctionResultOf(auctnSttsCd?: string | null): string | undefined {
  switch (auctnSttsCd) {
    case 'AW':
    case 'WP':
    case 'ST':
    case 'DF':
      return 'WON';
    case 'FL':
      return 'FAILED';
    case 'CN':
      return 'SUSPENDED';
    default:
      return undefined;
  }
}

/** The session is over, with or without a winner. */
export function isAuctionEnded(auctnSttsCd?: string | null): boolean {
  const status = auctionStatusOf({ auctnSttsCd });
  return status === 'ENDED' || status === 'COMPLETED';
}

/** The live session is running or paused: the monitor keeps polling. */
export function isLiveStatus(auctnSttsCd?: string | null): boolean {
  return auctnSttsCd === 'IP' || auctnSttsCd === 'PS';
}

type AuctionNumbers = Pick<AuctionItem, 'auctnNo' | 'ntcNo'>;

/** The notice is not approved yet: `auctnNo` still holds the notice number. */
export function hasNoAuctionNo(auction: AuctionNumbers): boolean {
  return auction.auctnNo === auction.ntcNo;
}

/** Auction number, `-` until the approval issues it. */
export function auctionNoText(auction: AuctionNumbers): string {
  return hasNoAuctionNo(auction) ? '-' : auction.auctnNo;
}

/** Notice type of the design: a re-notice repeats an earlier auction. */
export function noticeTypeText(auction: Pick<AuctionItem, 'prntAuctnNo'>): string {
  return i18n.t(`auction.noticeTypes.${auction.prntAuctnNo ? 'repeat' : 'new'}`);
}

/** "Collateral name (code)", falling back to the NPL when the auction has no collateral. */
export function auctionTargetText(auction: Pick<AuctionItem, 'cltrAstCd' | 'cltrAstNm'>): string {
  if (auction.cltrAstNm && auction.cltrAstCd) return `${auction.cltrAstNm} (${auction.cltrAstCd})`;
  return auction.cltrAstNm || auction.cltrAstCd || '-';
}

/** "KN00000001 · name". */
export function nplText(auction: Pick<AuctionItem, 'bndCd' | 'bndNm'>): string {
  return [auction.bndCd, auction.bndNm].filter(Boolean).join(' · ') || '-';
}

/** Count with the separator of the active language: 1,000 in English, 1.000 in Vietnamese. */
export function numberText(value: number): string {
  return value.toLocaleString(i18n.language === 'vn' ? 'vi-VN' : 'en-US');
}

/** Decimal separator of the amounts, for the number inputs. */
export const DECIMAL_SEPARATOR = ',';

/** Amount typed as 1.000,5. */
export function parseNumber(text = ''): number {
  return Number(text.replaceAll('.', '').replace(DECIMAL_SEPARATOR, '.'));
}

/** Amount without its currency, 1.000,5 in both languages as in the design; `-` when empty. */
export function amountText(value?: number | null): string {
  return value === undefined || value === null
    ? '-'
    : Number(value).toLocaleString('vi-VN', { maximumFractionDigits: 2 });
}

/** Amount with its currency, `-` when empty. */
export function moneyText(value?: number | null, crncCd = 'VND'): string {
  if (value === undefined || value === null) return '-';
  return `${amountText(value)} ${crncCd}`;
}

/** `HH:mm`, `-` when empty. */
export function timeText(value?: string | null): string {
  return value ? dayjs(value).format('HH:mm') : '-';
}

/** Deposit = price × rate (%), to 2 decimals as on the server; undefined while either is missing. */
export function depositAmountOf(price?: number | null, ratePercent?: number | null) {
  if (price === undefined || price === null || ratePercent === undefined || ratePercent === null) {
    return undefined;
  }
  return Math.round(Number((price * ratePercent).toFixed(4))) / 100;
}

/**
 * Remaining time as `mm:ss`, with the hours in front from one hour on. A started second counts, as in the Bidding
 * Room of the members: `00:00` shows exactly when the time is over.
 */
export function countdownText(remainingMs: number): string {
  const total = Math.max(0, Math.ceil(remainingMs / 1000));
  const pad = (n: number) => String(n).padStart(2, '0');
  const hours = Math.floor(total / 3600);
  const rest = `${pad(Math.floor((total % 3600) / 60))}:${pad(total % 60)}`;
  return hours ? `${pad(hours)}:${rest}` : rest;
}

/** Compare function of a text column sorted in the browser (every row is loaded). */
export function byText<T>(textOf: (row: T) => string | undefined) {
  return (a: T, b: T) => (textOf(a) ?? '').localeCompare(textOf(b) ?? '');
}
