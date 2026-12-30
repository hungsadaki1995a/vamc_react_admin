import { useEffect, useState } from 'react';
import { keepPreviousData, useQueryClient } from '@tanstack/react-query';
import { useApiQuery } from '@/hooks/use-api-query';
import { useApiAction, useApiDownload } from '@/hooks/use-api-action';
import {
  closeLiveAuction,
  completeAuction,
  extendAuction,
  getAuctionFollowUp,
  getAuctionHistory,
  getAuctionRecord,
  getBiddersByAuction,
  getLiveAuction,
  getLiveAuctionBids,
  getLiveAuctionSnapshot,
  getLiveAuctions,
  getWinningBidCertificate,
  openAuctionMinutes,
  reenterLiveBidder,
  removeLiveBidder,
  resendRoomPassword,
  saveAuctionFollowUp,
  startLiveAuction,
  suspendAuction,
} from '@/api/auction/auction-api';
import type {
  AuctionBid,
  AuctionBoardSearch,
  AuctionChange,
  AuctionFollowUp,
  AuctionFollowUpRequest,
  AuctionItem,
  AuctionResult,
  BidderItem,
  BidderSearch,
  LiveAuctionSummary,
} from '@/api/auction/auction-api';
import type { PageQuery, PageResponse } from '@/api/common/api-utils';
import { useOpenAuction } from '../_shared/use-open-auction';
import { isLiveStatus } from '../_shared/auction-constants';
import { BID_LOG_LIMIT, isLogOutdated, lastBidNoOf, mergeBids } from './live-auction-form';

// Data hooks of Live Auction Management — the screen never calls the API itself.

/** Poll of the monitor while the session runs (backend contract: every 2 s). */
const LIVE_POLL_MS = 2000;
/** Poll while waiting for the start, so the state follows the schedule. */
const WAITING_POLL_MS = 5000;

type ParticipantSearch = Pick<BidderSearch, 'searchType' | 'keyword'>;

const LIVE_KEYS = {
  domain: ['auction'] as const,
  list: (search: AuctionBoardSearch, query: PageQuery) =>
    ['auction', 'live-auctions', 'list', search, query] as const,
  detail: (auctnNo: string) => ['auction', 'live-auctions', 'detail', auctnNo] as const,
  participants: (auctnNo: string, search: ParticipantSearch, query: PageQuery) =>
    ['auction', 'live-auctions', 'participants', auctnNo, search, query] as const,
  followUp: (auctnNo: string) => ['auction', 'live-auctions', 'follow-up', auctnNo] as const,
  history: (auctnNo: string) => ['auction', 'live-auctions', 'history', auctnNo] as const,
  monitor: (auctnNo: string) => ['auction', 'live-auctions', 'monitor', auctnNo] as const,
  result: (kind: AuctionDocumentKind, auctnNo: string) =>
    ['auction', 'live-auctions', kind, auctnNo] as const,
};

/** Interval of a query that follows the session: fast while running, slow while announced, off afterwards. */
function pollInterval(auctnSttsCd?: string): number | false {
  if (isLiveStatus(auctnSttsCd)) return LIVE_POLL_MS;
  return auctnSttsCd === 'AN' ? WAITING_POLL_MS : false;
}

/** Paged board of the auctions whose notice was posted. */
export function useLiveAuctions(search: AuctionBoardSearch, query: PageQuery) {
  return useApiQuery<PageResponse<AuctionItem>>(
    LIVE_KEYS.list(search, query),
    () => getLiveAuctions(search, query),
    { placeholderData: keepPreviousData },
  );
}

/** Auction opened from the board; stays open when an action takes it out of the filtered list. */
export function useOpenLiveAuction(rows: AuctionItem[] | undefined) {
  return useOpenAuction('live', rows, getLiveAuctions);
}

/** Live summary of one auction; reloads by itself until the session has ended. */
export function useLiveAuction(auctnNo: string) {
  return useApiQuery<LiveAuctionSummary>(LIVE_KEYS.detail(auctnNo), () => getLiveAuction(auctnNo), {
    gcTime: 0,
    refetchInterval: (query) => pollInterval(query.state.data?.auctnSttsCd) && WAITING_POLL_MS,
  });
}

/** Confirmed bidders with the actions they allow; reloads by itself while the session runs. */
export function useLiveParticipants(
  auctnNo: string,
  auctnSttsCd: string | undefined,
  search: ParticipantSearch,
  query: PageQuery,
) {
  return useApiQuery<PageResponse<BidderItem>>(
    LIVE_KEYS.participants(auctnNo, search, query),
    () => getBiddersByAuction(auctnNo, { ...search, qlfcSttsCd: 'AV' }, query),
    {
      gcTime: 0,
      placeholderData: keepPreviousData,
      refetchInterval: pollInterval(auctnSttsCd) && WAITING_POLL_MS,
    },
  );
}

export interface LiveMonitorState {
  summary: LiveAuctionSummary;
  /** Newest first, at most `BID_LOG_LIMIT` rows. */
  bids: AuctionBid[];
}

/**
 * Monitor of the Live Bid Status popup. The first load reads the newest page of bids, then every poll asks the
 * snapshot only for the bids after the last one it has, so the log grows without reloading. Polling stops when
 * the session has ended and pauses while the browser tab is hidden.
 */
export function useLiveMonitor(auctnNo: string) {
  const queryClient = useQueryClient();
  const key = LIVE_KEYS.monitor(auctnNo);
  return useApiQuery<LiveMonitorState>(
    key,
    async () => {
      const previous = queryClient.getQueryData<LiveMonitorState>(key);
      const loadNewest = async () => {
        const firstPage = await getLiveAuctionBids(auctnNo, { page: 1, size: 100 });
        return mergeBids([], firstPage.data?.content, BID_LOG_LIMIT);
      };
      let bids = previous?.bids ?? (await loadNewest());
      const snapshot = await getLiveAuctionSnapshot(auctnNo, lastBidNoOf(bids));
      const summary = snapshot.data;
      // A suspension cancels every bid: the log must agree with the totals of the summary.
      if (summary?.auctnSttsCd === 'CN') bids = [];
      // A forced removal, a withdrawal or a declined award cancels bids the log already shows.
      else if (previous && summary && isLogOutdated(previous.summary, summary)) {
        bids = await loadNewest();
      }
      return {
        ...snapshot,
        data: summary ? { summary, bids: mergeBids(bids, summary.newBids, BID_LOG_LIMIT) } : null,
      };
    },
    {
      gcTime: 0,
      refetchInterval: (query) => pollInterval(query.state.data?.summary.auctnSttsCd),
    },
  );
}

export function useStartLiveAuction() {
  return useApiAction(startLiveAuction, { invalidate: [LIVE_KEYS.domain] });
}

export function useCloseLiveAuction() {
  return useApiAction(closeLiveAuction, { invalidate: [LIVE_KEYS.domain] });
}

export function useRemoveBidder(auctnNo: string) {
  return useApiAction(
    ({ bdrNo, reason }: { bdrNo: string; reason: string }) =>
      removeLiveBidder(auctnNo, bdrNo, reason),
    { invalidate: [LIVE_KEYS.domain] },
  );
}

export function useReenterBidder(auctnNo: string) {
  return useApiAction((bdrNo: string) => reenterLiveBidder(auctnNo, bdrNo), {
    invalidate: [LIVE_KEYS.domain],
  });
}

export function useResendRoomPassword(auctnNo: string) {
  return useApiAction((bdrNos: string[]) => resendRoomPassword(auctnNo, bdrNos), {
    invalidate: [LIVE_KEYS.domain],
  });
}

export function useOpenAuctionMinutes() {
  return useApiDownload(openAuctionMinutes);
}

export function useExtendAuction(auctnNo: string) {
  return useApiAction((auctnEndDt: string) => extendAuction(auctnNo, auctnEndDt), {
    invalidate: [LIVE_KEYS.domain],
  });
}

export function useSuspendAuction() {
  return useApiAction(suspendAuction, { invalidate: [LIVE_KEYS.domain] });
}

/** Step 4 of the detail popup; loaded once the auction has ended. */
export function useAuctionFollowUp(auctnNo: string, ended: boolean) {
  return useApiQuery<AuctionFollowUp>(
    LIVE_KEYS.followUp(auctnNo),
    () => getAuctionFollowUp(auctnNo),
    { enabled: ended, gcTime: 0 },
  );
}

export function useSaveFollowUp(auctnNo: string) {
  return useApiAction((request: AuctionFollowUpRequest) => saveAuctionFollowUp(auctnNo, request), {
    invalidate: [LIVE_KEYS.domain],
  });
}

export function useCompleteAuction(auctnNo: string) {
  return useApiAction((request: AuctionFollowUpRequest) => completeAuction(auctnNo, request), {
    invalidate: [LIVE_KEYS.domain],
  });
}

export function useAuctionHistory(auctnNo: string) {
  return useApiQuery<AuctionChange[]>(
    LIVE_KEYS.history(auctnNo),
    () => getAuctionHistory(auctnNo),
    { gcTime: 0 },
  );
}

export type AuctionDocumentKind = 'record' | 'certificate';

/** Data of the auction record or of the winning bid certificate. */
export function useAuctionDocument(kind: AuctionDocumentKind, auctnNo: string) {
  return useApiQuery<AuctionResult>(
    LIVE_KEYS.result(kind, auctnNo),
    () => (kind === 'record' ? getAuctionRecord(auctnNo) : getWinningBidCertificate(auctnNo)),
    { gcTime: 0, retry: false },
  );
}

/** Current time, refreshed every `intervalMs` (countdown display). */
export function useNow(intervalMs = 1000): number {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const timer = window.setInterval(() => setNow(Date.now()), intervalMs);
    return () => window.clearInterval(timer);
  }, [intervalMs]);
  return now;
}
