import type { StatusBadgeColor, StatusBadgeVariant } from '@/components/common/badge/StatusBadge';
import type { AuctionItem } from '@/api/auction/auction-api';

// Code → label / badge maps and small pure helpers shared by the three Online Auction Management screens.
// Labels are the English texts of the screen design (v0.8) and of the code master (AUCTN_STTS_CD, …).

export const AUCTION_BREADCRUMB = ['Auction Management', 'Online Auction Management'];

/** List size of the auction boards. */
export const AUCTION_PAGE_SIZE = 20;

export interface CodeBadgeSpec {
  label: string;
  color: StatusBadgeColor;
  variant?: StatusBadgeVariant;
}

/** AUCTN_STTS_CD. */
export const AUCTION_STATUS: Record<string, CodeBadgeSpec> = {
  RD: { label: 'Ready', color: 'gray' },
  AN: { label: 'Announced', color: 'gray', variant: 'filled' },
  IP: { label: 'In Progress', color: 'blue', variant: 'filled' },
  PS: { label: 'Paused', color: 'orange' },
  CL: { label: 'Closed', color: 'orange', variant: 'filled' },
  AW: { label: 'Awarded', color: 'green', variant: 'filled' },
  WP: { label: 'Awaiting Payment', color: 'violet' },
  ST: { label: 'Settled', color: 'navy', variant: 'filled' },
  DF: { label: 'Defaulted', color: 'red' },
  FL: { label: 'Failed', color: 'orange' },
  PR: { label: 'Pending Re-auction', color: 'gray' },
  CN: { label: 'Cancelled', color: 'navy' },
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

/** AUCTN_TYPE. */
export const AUCTION_TYPE_LABELS: Record<string, string> = {
  EN: 'English Auction',
  SL: 'Sealed Bid',
  DT: 'Dutch Auction',
  RE: 'Re-auction',
};

export const AUCTION_BID_TYPE_LABELS: Record<string, string> = {
  GNB: 'General',
  PXB: 'Proxy',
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
  RF: { label: 'Refunded', color: 'blue' },
  FF: { label: 'Forfeited', color: 'red' },
};

/** QLFC_STTS_CD. */
export const BIDDER_QUALIFICATION: Record<string, CodeBadgeSpec> = {
  AP: { label: 'Pending Approval', color: 'gray' },
  AV: { label: 'Participation Confirmed', color: 'green' },
  DQ: { label: 'Not Approved', color: 'red' },
};

const ALL_OPTION = { value: '', label: 'All' };

function toOptions(specs: Record<string, { label: string } | string>) {
  return Object.entries(specs).map(([value, spec]) => ({
    value,
    label: typeof spec === 'string' ? spec : spec.label,
  }));
}

export const AUCTION_STATUS_OPTIONS = [ALL_OPTION, ...toOptions(AUCTION_STATUS)];
/** Statuses of the bidder / live boards (after the notice is posted); the server default when none is sent. */
export const BOARD_STATUS_OPTIONS = [
  ALL_OPTION,
  ...toOptions(AUCTION_STATUS).filter((o) => !['RD', 'PR', 'CN'].includes(o.value)),
];
export const AUCTION_APPROVAL_OPTIONS = [ALL_OPTION, ...toOptions(AUCTION_APPROVAL_STATUS)];
export const AUCTION_TYPE_OPTIONS = toOptions(AUCTION_TYPE_LABELS);
export const AUCTION_TYPE_FILTER_OPTIONS = [ALL_OPTION, ...AUCTION_TYPE_OPTIONS];
export const AUCTION_BID_TYPE_OPTIONS = toOptions(AUCTION_BID_TYPE_LABELS);
export const BIDDER_QUALIFICATION_OPTIONS = [ALL_OPTION, ...toOptions(BIDDER_QUALIFICATION)];
export const YES_NO_OPTIONS = [
  { value: 'Y', label: 'Y' },
  { value: 'N', label: 'N' },
];

/** Label of a code, the code itself when unknown, `-` when empty. */
export function codeText(labels: Record<string, { label: string } | string>, code?: string | null) {
  if (!code) return '-';
  const spec = labels[code];
  if (!spec) return code;
  return typeof spec === 'string' ? spec : spec.label;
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

/** The live session is running or paused: the monitor keeps polling. */
export function isLiveStatus(auctnSttsCd?: string | null): boolean {
  return auctnSttsCd === 'IP' || auctnSttsCd === 'PS';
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

/** Amount with its currency, `-` when empty. */
export function moneyText(value?: number | null, crncCd = 'VND'): string {
  if (value === undefined || value === null) return '-';
  return `${Number(value).toLocaleString('en-US', { maximumFractionDigits: 2 })} ${crncCd}`;
}

/** Deposit = price × rate (%), rounded to the currency unit; undefined while either is missing. */
export function depositAmountOf(price?: number | null, ratePercent?: number | null) {
  if (price === undefined || price === null || ratePercent === undefined || ratePercent === null) {
    return undefined;
  }
  return Math.round((price * ratePercent) / 100);
}

/** Remaining time as `HH:mm:ss` (hours may exceed 24); `00:00:00` once it is over. */
export function countdownText(remainingMs: number): string {
  const total = Math.max(0, Math.floor(remainingMs / 1000));
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${pad(Math.floor(total / 3600))}:${pad(Math.floor((total % 3600) / 60))}:${pad(total % 60)}`;
}
