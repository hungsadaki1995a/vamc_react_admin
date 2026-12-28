import { keepPreviousData } from '@tanstack/react-query';
import { useApiQuery } from '@/hooks/use-api-query';
import { useApiAction } from '@/hooks/use-api-action';
import {
  approveBidder,
  cancelBidderDocuments,
  cancelBidderFee,
  cancelBidderIdentity,
  confirmBidderDeposit,
  confirmBidderDocuments,
  confirmBidderFee,
  confirmBidderIdentity,
  deleteBidder,
  forfeitBidderDeposit,
  getBidder,
  getBidderAuctions,
  getBiddersByAuction,
  refundBidderDeposit,
  rejectBidder,
  withdrawBidder,
} from '@/api/auction/auction-api';
import type {
  AuctionBoardSearch,
  AuctionItem,
  BidderAction,
  BidderItem,
} from '@/api/auction/auction-api';
import type { PageQuery, PageResponse } from '@/api/common/api-utils';
import type { ApiResponse } from '@/lib/api/types';

// Data hooks of Bidder Management — the screen never calls the API itself.

const BIDDER_KEYS = {
  /** Prefix of every auction query: a bidder change also moves the counts of the auction boards. */
  domain: ['auction'] as const,
  auctions: (search: AuctionBoardSearch, query: PageQuery) =>
    ['auction', 'bidder-auctions', 'list', search, query] as const,
  list: (auctnNo: string, qlfcSttsCd: string, query: PageQuery) =>
    ['auction', 'bidders', 'list', auctnNo, qlfcSttsCd, query] as const,
  detail: (bdrNo: string | null) => ['auction', 'bidders', 'detail', bdrNo] as const,
};

/** Paged auctions whose notice was posted. */
export function useBidderAuctions(search: AuctionBoardSearch, query: PageQuery) {
  return useApiQuery<PageResponse<AuctionItem>>(
    BIDDER_KEYS.auctions(search, query),
    () => getBidderAuctions(search, query),
    { placeholderData: keepPreviousData },
  );
}

/** Paged bidders of one auction, optionally of one qualification status. */
export function useBidders(auctnNo: string, qlfcSttsCd: string, query: PageQuery) {
  return useApiQuery<PageResponse<BidderItem>>(
    BIDDER_KEYS.list(auctnNo, qlfcSttsCd, query),
    () => getBiddersByAuction(auctnNo, { qlfcSttsCd: qlfcSttsCd || undefined }, query),
    { placeholderData: keepPreviousData },
  );
}

/** One bidder with its `availableActions`; skipped while `bdrNo` is null. */
export function useBidder(bdrNo: string | null) {
  return useApiQuery<BidderItem>(BIDDER_KEYS.detail(bdrNo), () => getBidder(bdrNo as string), {
    enabled: bdrNo !== null,
    gcTime: 0,
  });
}

export interface BidderActionVariables {
  bdrNo: string;
  action: BidderAction;
  /** Forfeit / reject / withdraw (mandatory) and refund (optional). */
  reason?: string;
  /** Confirm deposit; empty = minimum bid price × deposit rate on the server. */
  grnteAmt?: number;
  /** Withdraw: day the bidder asked, YYYY-MM-DD. */
  wthdrRqstDt?: string;
}

function runBidderAction({
  bdrNo,
  action,
  reason,
  grnteAmt,
  wthdrRqstDt,
}: BidderActionVariables): Promise<ApiResponse<BidderItem | void>> {
  switch (action) {
    case 'IDENTITY_CONFIRM':
      return confirmBidderIdentity(bdrNo);
    case 'IDENTITY_CANCEL':
      return cancelBidderIdentity(bdrNo);
    case 'FEE_CONFIRM':
      return confirmBidderFee(bdrNo);
    case 'FEE_CANCEL':
      return cancelBidderFee(bdrNo);
    case 'WITHDRAW':
      return withdrawBidder(bdrNo, reason ?? '', wthdrRqstDt);
    case 'RECEIPT_CONFIRM':
      return confirmBidderDocuments(bdrNo);
    case 'RECEIPT_CANCEL':
      return cancelBidderDocuments(bdrNo);
    case 'DEPOSIT_CONFIRM':
      return confirmBidderDeposit(bdrNo, grnteAmt);
    case 'DEPOSIT_FORFEIT':
      return forfeitBidderDeposit(bdrNo, reason ?? '');
    case 'DEPOSIT_REFUND':
      return refundBidderDeposit(bdrNo, reason || undefined);
    case 'APPROVE':
      return approveBidder(bdrNo);
    case 'DISQUALIFY':
      return rejectBidder(bdrNo, reason ?? '');
    case 'DELETE':
      return deleteBidder(bdrNo);
  }
}

/** One mutation for every bidder action; the lists and the open detail reload afterwards. */
export function useBidderAction() {
  return useApiAction(runBidderAction, { invalidate: [BIDDER_KEYS.domain] });
}
