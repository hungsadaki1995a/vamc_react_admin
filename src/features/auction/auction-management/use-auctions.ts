import { useCallback } from 'react';
import { keepPreviousData, useQueryClient } from '@tanstack/react-query';
import { useApiQuery } from '@/hooks/use-api-query';
import { useApiAction, useApiDownload } from '@/hooks/use-api-action';
import {
  createAuction,
  deleteAuctions,
  downloadAuctionsExcel,
  getAuction,
  getAuctionCollaterals,
  getAuctions,
  getRenoticeCandidates,
  requestAuctionApproval,
  updateAuction,
} from '@/api/auction/auction-api';
import type {
  AuctionCollateral,
  AuctionItem,
  AuctionRequest,
  AuctionSearch,
  RenoticeSearch,
} from '@/api/auction/auction-api';
import type { PageQuery, PageResponse } from '@/api/common/api-utils';

// Data hooks of Auction Registration Management — the screen never calls the API itself.

/** Every auction query (registration, bidder and live boards show the same auctions). */
export const AUCTION_DOMAIN_KEY = ['auction'] as const;

const AUCTION_KEYS = {
  list: (search: AuctionSearch, query: PageQuery) =>
    ['auction', 'auctions', 'list', search, query] as const,
  detail: (auctnNo: string | null) => ['auction', 'auctions', 'detail', auctnNo] as const,
  renotice: (search: RenoticeSearch, query: PageQuery) =>
    ['auction', 'auctions', 'renotice', search, query] as const,
  collaterals: (bndCd: string | null) => ['auction', 'auctions', 'collaterals', bndCd] as const,
};

/** Paged auction list (latest cycle of each auction). */
export function useAuctions(search: AuctionSearch, query: PageQuery) {
  return useApiQuery<PageResponse<AuctionItem>>(
    AUCTION_KEYS.list(search, query),
    () => getAuctions(search, query),
    { placeholderData: keepPreviousData },
  );
}

/** One auction with `editable` / `deletable` / `approvalActions`; skipped while `auctnNo` is null. */
export function useAuction(auctnNo: string | null) {
  return useApiQuery<AuctionItem>(
    AUCTION_KEYS.detail(auctnNo),
    () => getAuction(auctnNo as string),
    { enabled: auctnNo !== null, gcTime: 0 },
  );
}

/** Collaterals linked to an NPL; skipped while `bndCd` is null. */
export function useAuctionCollaterals(bndCd: string | null) {
  return useApiQuery<AuctionCollateral[]>(
    AUCTION_KEYS.collaterals(bndCd),
    () => getAuctionCollaterals(bndCd as string),
    { enabled: bndCd !== null, staleTime: 60 * 1000 },
  );
}

/** Auctions a re-notice may repeat. */
export function useRenoticeCandidates(search: RenoticeSearch, query: PageQuery) {
  return useApiQuery<PageResponse<AuctionItem>>(
    AUCTION_KEYS.renotice(search, query),
    () => getRenoticeCandidates(search, query),
    { placeholderData: keepPreviousData },
  );
}

/** Loads the auction picked for a re-notice, whose details the list leaves out. */
export function useLoadAuction() {
  return useApiAction(getAuction);
}

export interface SaveAuctionVariables {
  /** null = register. */
  auctnNo: string | null;
  request: AuctionRequest;
}

export function useSaveAuction() {
  return useApiAction(
    ({ auctnNo, request }: SaveAuctionVariables) =>
      auctnNo === null ? createAuction(request) : updateAuction(auctnNo, request),
    { invalidate: [AUCTION_DOMAIN_KEY] },
  );
}

export function useDeleteAuctions() {
  return useApiAction(deleteAuctions, { invalidate: [AUCTION_DOMAIN_KEY] });
}

export function useRequestAuctionApproval() {
  return useApiAction(
    ({ auctnNo, approverEmpNo }: { auctnNo: string; approverEmpNo: string }) =>
      requestAuctionApproval(auctnNo, approverEmpNo),
    { invalidate: [AUCTION_DOMAIN_KEY] },
  );
}

export function useDownloadAuctionsExcel() {
  return useApiDownload((search: AuctionSearch) => downloadAuctionsExcel(search));
}

/** Reloads the auction queries after a change made elsewhere (the approver's decision in the common popup). */
export function useRefreshAuctions() {
  const queryClient = useQueryClient();
  return useCallback(
    () => void queryClient.invalidateQueries({ queryKey: AUCTION_DOMAIN_KEY }),
    [queryClient],
  );
}
