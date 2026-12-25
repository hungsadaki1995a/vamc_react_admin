import { useEffect, useState } from 'react';
import { keepPreviousData, useQueryClient } from '@tanstack/react-query';
import { useApiQuery } from '@/hooks/use-api-query';
import { useApiAction } from '@/hooks/use-api-action';
import {
  closeLiveAuction,
  getAuctionRecord,
  getLiveAuction,
  getLiveAuctionBids,
  getLiveAuctionSnapshot,
  getLiveAuctions,
  getWinningBidCertificate,
  startLiveAuction,
  suspendAndRepostAuction,
} from '@/api/auction/auction-api';
import type {
  AuctionBid,
  AuctionBoardSearch,
  AuctionItem,
  AuctionRepostRequest,
  AuctionResult,
  LiveAuctionSummary,
} from '@/api/auction/auction-api';
import type { PageQuery, PageResponse } from '@/api/common/api-utils';
import { isLiveStatus } from '../_shared/auction-constants';
import { BID_LOG_LIMIT, lastBidNoOf, mergeBids } from './live-auction-form';

// Data hooks of Live Auction Management — the screen never calls the API itself.

/** Poll of the monitor while the session runs (backend contract: every 2 s). */
const LIVE_POLL_MS = 2000;
/** Poll while waiting for the start, so the state follows the schedule. */
const WAITING_POLL_MS = 5000;

const LIVE_KEYS = {
  domain: ['auction'] as const,
  list: (search: AuctionBoardSearch, query: PageQuery) =>
    ['auction', 'live-auctions', 'list', search, query] as const,
  detail: (auctnNo: string) => ['auction', 'live-auctions', 'detail', auctnNo] as const,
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

/** Live summary of one auction; reloads by itself until the session has ended. */
export function useLiveAuction(auctnNo: string) {
  return useApiQuery<LiveAuctionSummary>(LIVE_KEYS.detail(auctnNo), () => getLiveAuction(auctnNo), {
    gcTime: 0,
    refetchInterval: (query) => pollInterval(query.state.data?.auctnSttsCd) && WAITING_POLL_MS,
  });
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
      let bids = previous?.bids ?? [];
      if (!previous) {
        const firstPage = await getLiveAuctionBids(auctnNo, { page: 1, size: 100 });
        bids = mergeBids([], firstPage.data?.content, BID_LOG_LIMIT);
      }
      const snapshot = await getLiveAuctionSnapshot(auctnNo, lastBidNoOf(bids));
      const summary = snapshot.data;
      // A reposted auction starts a new cycle: its log does not continue the cancelled one.
      if (summary && previous && summary.auctnCycl !== previous.summary.auctnCycl) bids = [];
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

export function useSuspendAndRepostAuction() {
  return useApiAction(
    ({ auctnNo, request }: { auctnNo: string; request: AuctionRepostRequest }) =>
      suspendAndRepostAuction(auctnNo, request),
    { invalidate: [LIVE_KEYS.domain] },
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
