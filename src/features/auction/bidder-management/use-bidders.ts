import { keepPreviousData } from '@tanstack/react-query';
import { useApiQuery } from '@/hooks/use-api-query';
import { useApiAction } from '@/hooks/use-api-action';
import {
  getBidder,
  getBidderApplication,
  getBidderAuctions,
  getBidderHistory,
  getBidderSummary,
  getBiddersByAuction,
  refundBidderDeposit,
  refundBidderDeposits,
  saveBidder,
} from '@/api/auction/auction-api';
import type {
  AuctionBoardSearch,
  AuctionChange,
  AuctionItem,
  BidderApplication,
  BidderItem,
  BidderSaveRequest,
  BidderSearch,
  BidderStatusSummary,
} from '@/api/auction/auction-api';
import type { PageQuery, PageResponse } from '@/api/common/api-utils';
import { useOpenAuction } from '../_shared/use-open-auction';
import { commitFileDraft } from '../_shared/file-draft';
import type { FileDraft } from '../_shared/file-draft';

// Data hooks of Bidder Management — the screen never calls the API itself.

const BIDDER_KEYS = {
  /** Prefix of every auction query: a bidder change also moves the counts of the auction boards. */
  domain: ['auction'] as const,
  auctions: (search: AuctionBoardSearch, query: PageQuery) =>
    ['auction', 'bidder-auctions', 'list', search, query] as const,
  list: (auctnNo: string, search: BidderSearch, query: PageQuery) =>
    ['auction', 'bidders', 'list', auctnNo, search, query] as const,
  summary: (auctnNo: string) => ['auction', 'bidders', 'summary', auctnNo] as const,
  detail: (bdrNo: string | null) => ['auction', 'bidders', 'detail', bdrNo] as const,
  history: (bdrNo: string) => ['auction', 'bidders', 'history', bdrNo] as const,
  application: (bdrNo: string) => ['auction', 'bidders', 'application', bdrNo] as const,
};

/** Paged auctions whose notice was posted. */
export function useBidderAuctions(search: AuctionBoardSearch, query: PageQuery) {
  return useApiQuery<PageResponse<AuctionItem>>(
    BIDDER_KEYS.auctions(search, query),
    () => getBidderAuctions(search, query),
    { placeholderData: keepPreviousData },
  );
}

/** Auction opened from the board; stays open when an action takes it out of the filtered list. */
export function useOpenBidderAuction(rows: AuctionItem[] | undefined) {
  return useOpenAuction('bidder', rows, getBidderAuctions);
}

/** Paged bidders of one auction. */
export function useBidders(auctnNo: string, search: BidderSearch, query: PageQuery) {
  return useApiQuery<PageResponse<BidderItem>>(
    BIDDER_KEYS.list(auctnNo, search, query),
    () => getBiddersByAuction(auctnNo, search, query),
    { placeholderData: keepPreviousData },
  );
}

/** Number of bidders per status. */
export function useBidderSummary(auctnNo: string) {
  return useApiQuery<BidderStatusSummary>(BIDDER_KEYS.summary(auctnNo), () =>
    getBidderSummary(auctnNo),
  );
}

/** One bidder with its `availableActions`; skipped while `bdrNo` is null. */
export function useBidder(bdrNo: string | null) {
  return useApiQuery<BidderItem>(BIDDER_KEYS.detail(bdrNo), () => getBidder(bdrNo as string), {
    enabled: bdrNo !== null,
    gcTime: 0,
  });
}

/** Recorded changes of one bidder, newest first. */
export function useBidderHistory(bdrNo: string) {
  return useApiQuery<AuctionChange[]>(BIDDER_KEYS.history(bdrNo), () => getBidderHistory(bdrNo), {
    gcTime: 0,
  });
}

/** Application form of one bidder; personal data, so it is not kept after the popup closes. */
export function useBidderApplication(bdrNo: string) {
  return useApiQuery<BidderApplication>(
    BIDDER_KEYS.application(bdrNo),
    () => getBidderApplication(bdrNo),
    { gcTime: 0 },
  );
}

export interface SaveBidderVariables {
  bdrNo: string;
  request: BidderSaveRequest;
  /** Changes of Submitted Documents: the picked files are uploaded first. */
  documents: FileDraft;
}

/** [Save] of the Bidder Detail popup; the lists and the open detail reload afterwards. */
export function useSaveBidder() {
  return useApiAction(
    async ({ bdrNo, request, documents }: SaveBidderVariables) =>
      saveBidder(bdrNo, { ...request, documents: await commitFileDraft('BIDDER', documents) }),
    { invalidate: [BIDDER_KEYS.domain] },
  );
}

/** [Refund Completed] of one bidder. */
export function useRefundDeposit() {
  return useApiAction(
    ({ bdrNo, rfndCmptnDate }: { bdrNo: string; rfndCmptnDate: string }) =>
      refundBidderDeposit(bdrNo, rfndCmptnDate),
    { invalidate: [BIDDER_KEYS.domain] },
  );
}

/** [Refund Completed] of the selected bidders, all or nothing. */
export function useRefundDeposits() {
  return useApiAction(
    ({ auctnNo, bdrNos }: { auctnNo: string; bdrNos: string[] }) =>
      refundBidderDeposits(auctnNo, bdrNos),
    { invalidate: [BIDDER_KEYS.domain] },
  );
}
