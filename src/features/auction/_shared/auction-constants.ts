import dayjs from 'dayjs';
import type { StatusBadgeColor, StatusBadgeVariant } from '@/components/common/badge/StatusBadge';
import type {
  AuctionItem,
  AuctionSearchType,
  BidderItem,
  BidderSearchType,
} from '@/api/auction/auction-api';

// Code → label / badge maps and small pure helpers shared by the three Online Auction Management screens.
// Labels are the English texts of the screen design (v0.8) and of the code master (AUCTN_STTS_CD, …).

export const AUCTION_BREADCRUMB = ['Auction Management', 'Online Auction Management'];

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

/** Auction status of the design; each one groups several AUCTN_STTS_CD (`auctionStatusOf`). */
export const AUCTION_STATUS: Record<string, CodeBadgeSpec> = {
  AWAITING: { label: 'Awaiting Auction', color: 'gray', variant: 'filled' },
  IN_PROGRESS: { label: 'Auction in Progress', color: 'blue', variant: 'filled' },
  ENDED: { label: 'Auction End', color: 'orange', variant: 'filled' },
  COMPLETED: { label: 'Auction Completed', color: 'navy', variant: 'filled' },
};

/** Not listed: RD and PR, which come before the auction number is issued. */
const AUCTION_STATUS_CODES: Record<string, string[]> = {
  AWAITING: ['AN'],
  IN_PROGRESS: ['IP', 'PS'],
  ENDED: ['AW', 'WP', 'FL', 'DF', 'CN', 'CL'],
  // The search finds the completed auctions as ST, whatever their result.
  COMPLETED: ['ST'],
};

/** Notice status (`noticeSttsCd`). */
export const NOTICE_STATUS: Record<string, CodeBadgeSpec> = {
  DRAFT: { label: 'Draft', color: 'gray', variant: 'filled' },
  OPEN: { label: 'Open for Application', color: 'blue', variant: 'filled' },
  CLOSED: { label: 'Notice Closed', color: 'navy', variant: 'filled' },
};

/** AUCTN_PBANC_STTS_CD — approval of the notice. Not requested shows "-" in lists (design). */
export const AUCTION_APPROVAL_STATUS: Record<string, CodeBadgeSpec> = {
  DR: { label: 'Not Requested', color: 'gray' },
  RQ: { label: 'In Approval', color: 'gray' },
  AP: { label: 'Approved', color: 'green' },
  RJ: { label: 'Rejected', color: 'red' },
};

/** Auction result of the design, derived from the status once the session has ended. */
export const AUCTION_RESULT: Record<string, CodeBadgeSpec> = {
  WON: { label: 'Won', color: 'green', variant: 'filled' },
  FAILED: { label: 'Failed', color: 'orange', variant: 'filled' },
  SUSPENDED: { label: 'Suspended', color: 'navy', variant: 'filled' },
};

/** Why the Collateral Search popup blocks a row. */
export const COLLATERAL_BLOCK_REASONS: Record<string, string> = {
  LOCKED: 'Sold, or a linked NPL is in a LOT, in brokerage or sold.',
  NO_NPL: 'No NPL is linked to this collateral.',
};

/** DCMNT_RCPT_STTS_CD. */
export const BIDDER_DOCUMENT_STATUS: Record<string, CodeBadgeSpec> = {
  NR: { label: 'Not Submitted', color: 'gray' },
  RC: { label: 'Submitted', color: 'green' },
};

/** GRAMT_PRCS_SE_CD. */
export const BIDDER_DEPOSIT_STATUS: Record<string, CodeBadgeSpec> = {
  UN: { label: 'Not Paid', color: 'gray' },
  PA: { label: 'Paid', color: 'green' },
};

/** Deposit processing (`dpstPrcsCd`). */
export const DEPOSIT_PROCESSING: Record<string, CodeBadgeSpec> = {
  RP: { label: 'Refund Pending', color: 'orange' },
  RF: { label: 'Refund Completed', color: 'blue' },
  FF: { label: 'Forfeited', color: 'red' },
  CV: { label: 'Contract Deposit Conversion', color: 'green' },
};

/** MBR_TYPE_CD. */
export const MEMBER_TYPE_LABELS: Record<string, string> = {
  P: 'Individual',
  O: 'Institution',
  F: 'Foreigner',
};

/** MBR_GRD_CD. */
const MEMBER_GRADE_LABELS: Record<string, string> = {
  T: 'Temporary Member',
  G: 'General Member',
  F: 'Full Member',
};

/** "Individual Full Member"; empty when neither is known. */
export function memberTypeText({
  mbrTypeCd,
  mbrGrdCd,
}: Pick<BidderItem, 'mbrTypeCd' | 'mbrGrdCd'>): string {
  return [MEMBER_TYPE_LABELS[mbrTypeCd ?? ''], MEMBER_GRADE_LABELS[mbrGrdCd ?? '']]
    .filter(Boolean)
    .join(' ');
}

/** QLFC_STTS_CD. */
export const BIDDER_QUALIFICATION: Record<string, CodeBadgeSpec> = {
  AP: { label: 'Pending Approval', color: 'blue', variant: 'filled' },
  AV: { label: 'Participation Confirmed', color: 'green', variant: 'filled' },
  DQ: { label: 'Not Approved', color: 'red', variant: 'filled' },
  WD: { label: 'Participation Withdrawn', color: 'orange', variant: 'filled' },
};

/** PTCP_RSLT_CD. */
export const BIDDER_PARTICIPATION_RESULT: Record<string, CodeBadgeSpec> = {
  AB: { label: 'Absent', color: 'gray' },
  FR: { label: 'Forced Removal', color: 'red' },
  BW: { label: 'Bid Withdrawn', color: 'orange' },
  AD: { label: 'Award Declined', color: 'orange' },
};

/** CNCL_SE_CD of a bid, shown after its price in the bid log. */
export const BID_CANCEL_LABELS: Record<string, string> = {
  BW: 'Withdrawn',
  FR: 'Forced Removal',
  AD: 'Award Declined',
};

/** Completed / not completed mark of the step cards and the pre-display check. */
export const STEP_STATUS: Record<string, CodeBadgeSpec> = {
  Y: { label: 'Completed', color: 'green' },
  N: { label: 'Not completed', color: 'gray' },
};

/** Same mark in Bidder Detail and Live Auction Management Detail. */
export const TASK_STATUS: Record<string, CodeBadgeSpec> = {
  Y: { label: 'Completed', color: 'green' },
  N: { label: 'Not Started', color: 'gray' },
};

/** Phases after the regular bidding (AUCTN_PHS_CD), shown under the auction status. */
export const AUCTION_PHASE_LABELS: Record<string, string> = {
  AR: 'Awaiting Award Response',
  RB: '3-minute resumption',
};

/** Search criteria of the lists; the first one is the default. */
export const AUCTION_SEARCH_TYPE_OPTIONS: SearchTypeOption[] = [
  { value: 'AUCTN_NM', label: 'Auction Name' },
  { value: 'AUCTN_NO', label: 'Auction No.' },
  { value: 'NTC_NO', label: 'Notice No.' },
];
/** Search criteria of the Auction Search popup; the first one is the default. */
export const RENOTICE_SEARCH_TYPE_OPTIONS: SearchTypeOption[] = [
  { value: 'AUCTN_NO', label: 'Auction No.' },
  { value: 'AUCTN_NM', label: 'Auction Name' },
];

/** Search criteria of the bidder list; the first one is the default. */
export const BIDDER_SEARCH_TYPE_OPTIONS: { value: BidderSearchType; label: string }[] = [
  { value: 'APLCNT_NM', label: 'Member Name' },
  { value: 'BDR_NO', label: 'Bidder No.' },
  { value: 'LGN_ID', label: 'Login ID' },
];

export const NOTICE_TYPE_OPTIONS = [
  { value: false, label: 'New Notice' },
  { value: true, label: 'Re-notice' },
];

const ALL_OPTION = { value: '', label: 'All' };

function toOptions(specs: Record<string, { label: string } | string>) {
  return Object.entries(specs).map(([value, spec]) => ({
    value,
    label: typeof spec === 'string' ? spec : spec.label,
  }));
}

/** The search calls the ended status by its full name (design). */
export const AUCTION_STATUS_OPTIONS = [
  ALL_OPTION,
  ...toOptions({ ...AUCTION_STATUS, ENDED: 'Auction Ended' }),
];
export const NOTICE_STATUS_OPTIONS = [ALL_OPTION, ...toOptions(NOTICE_STATUS)];
/** Design: Not Requested is not a search condition. */
export const AUCTION_APPROVAL_OPTIONS = [
  ALL_OPTION,
  ...toOptions(AUCTION_APPROVAL_STATUS).filter(({ value }) => value !== 'DR'),
];
const DEPOSIT_CHANGE_OPTIONS = toOptions(DEPOSIT_PROCESSING).filter(({ value }) => value !== 'RF');
/** Types the deposit can be changed to: not the current one, and the contract deposit only for the winner. */
export function depositChangeOptions(bidder: BidderItem) {
  return DEPOSIT_CHANGE_OPTIONS.filter(({ value }) => value !== bidder.dpstPrcsCd).map(
    (option) => ({ ...option, disabled: option.value === 'CV' && !bidder.winner }),
  );
}
/** The two exceptions that allow [Change Processing]. */
export const DEPOSIT_CHANGE_REASON_OPTIONS = [
  { value: 'FM', label: 'Force Majeure' },
  { value: 'AE', label: 'Administrator Error' },
];
export const YES_NO_OPTIONS = [
  { value: 'Y', label: 'Y' },
  { value: 'N', label: 'N' },
];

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
  return bidder.winner ? 'Won' : 'Lost';
}

/** Why the deposit is processed that way: the reason entered, or the result it follows from. */
export function depositReasonText(bidder: BidderItem): string {
  if (bidder.grntePrcsRsn) return bidder.grntePrcsRsn;
  if (!bidder.dpstPrcsCd) return '-';
  return bidder.qlfcSttsCd === 'WD'
    ? 'Participation Withdrawal before the Application Deadline'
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
  return auction.prntAuctnNo ? 'Re-notice' : 'New Notice';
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

/** Amount without its currency, `-` when empty. */
export function amountText(value?: number | null): string {
  if (value === undefined || value === null) return '-';
  return Number(value).toLocaleString('en-US', { maximumFractionDigits: 2 });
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

/** Deposit = price × rate (%), rounded to the currency unit; undefined while either is missing. */
export function depositAmountOf(price?: number | null, ratePercent?: number | null) {
  if (price === undefined || price === null || ratePercent === undefined || ratePercent === null) {
    return undefined;
  }
  return Math.round((price * ratePercent) / 100);
}

/** Remaining time as `mm:ss`, with the hours in front from one hour on; `00:00` once it is over. */
export function countdownText(remainingMs: number): string {
  const total = Math.max(0, Math.floor(remainingMs / 1000));
  const pad = (n: number) => String(n).padStart(2, '0');
  const hours = Math.floor(total / 3600);
  const rest = `${pad(Math.floor((total % 3600) / 60))}:${pad(total % 60)}`;
  return hours ? `${pad(hours)}:${rest}` : rest;
}

/** Compare function of a text column sorted in the browser (every row is loaded). */
export function byText<T>(textOf: (row: T) => string | undefined) {
  return (a: T, b: T) => (textOf(a) ?? '').localeCompare(textOf(b) ?? '');
}
