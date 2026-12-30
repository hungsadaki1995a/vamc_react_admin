import { useCallback } from 'react';
import { keepPreviousData, useQueryClient } from '@tanstack/react-query';
import { useApiQuery } from '@/hooks/use-api-query';
import { useApiAction, useApiDownload } from '@/hooks/use-api-action';
import { APPROVAL_KEYS } from '@/features/approval/_shared/use-approval';
import {
  createAuction,
  deleteAuctions,
  downloadAuctionsExcel,
  getAuction,
  getAuctionCollaterals,
  getAuctions,
  getRenoticeCandidates,
  requestAuctionApproval,
  searchAuctionCollaterals,
  updateAuction,
  updateAuctionPosting,
} from '@/api/auction/auction-api';
import type {
  AuctionCollateral,
  AuctionItem,
  AuctionPostingRequest,
  AuctionRequest,
  AuctionSearch,
  CollateralSearch,
  CollateralSearchItem,
  RenoticeSearch,
} from '@/api/auction/auction-api';
import type { PageQuery, PageResponse } from '@/api/common/api-utils';
import { commitFileDraft } from '../_shared/file-draft';
import type { FileDraft } from '../_shared/file-draft';

// Data hooks of Auction Registration Management — the screen never calls the API itself.

/** Every auction query (registration, bidder and live boards show the same auctions). */
export const AUCTION_DOMAIN_KEY = ['auction'] as const;

const AUCTION_KEYS = {
  list: (search: AuctionSearch, query: PageQuery) =>
    ['auction', 'auctions', 'list', search, query] as const,
  detail: (auctnNo: string | null) => ['auction', 'auctions', 'detail', auctnNo] as const,
  renotice: (search: RenoticeSearch, query: PageQuery) =>
    ['auction', 'auctions', 'renotice', search, query] as const,
  collateralSearch: (search: CollateralSearch, query: PageQuery) =>
    ['auction', 'auctions', 'collateral-search', search, query] as const,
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

/** Every collateral, with the ones that cannot be selected. */
export function useCollateralSearch(search: CollateralSearch, query: PageQuery) {
  return useApiQuery<PageResponse<CollateralSearchItem>>(
    AUCTION_KEYS.collateralSearch(search, query),
    () => searchAuctionCollaterals(search, query),
    { placeholderData: keepPreviousData },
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
  files: AuctionFileDrafts;
}

export interface AuctionFileDrafts {
  thumbnail: FileDraft;
  documents: FileDraft;
}

/** The picked files go up first; the save then links them to the auction. */
async function commitFiles({ thumbnail, documents }: AuctionFileDrafts) {
  return {
    thumbnail: await commitFileDraft('THUMBNAIL', thumbnail),
    documents: await commitFileDraft('DOCUMENT', documents),
  };
}

export function useSaveAuction() {
  return useApiAction(
    async ({ auctnNo, request, files }: SaveAuctionVariables) => {
      const body = { ...request, ...(await commitFiles(files)) };
      return auctnNo === null ? createAuction(body) : updateAuction(auctnNo, body);
    },
    { invalidate: [AUCTION_DOMAIN_KEY] },
  );
}

/** Additional Information and Notice Posting of an approved auction. */
export function useSaveAuctionPosting() {
  return useApiAction(
    async ({
      auctnNo,
      request,
      files,
    }: {
      auctnNo: string;
      request: AuctionPostingRequest;
      files: AuctionFileDrafts;
    }) => updateAuctionPosting(auctnNo, { ...request, ...(await commitFiles(files)) }),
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
    { invalidate: [AUCTION_DOMAIN_KEY, APPROVAL_KEYS.all] },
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
