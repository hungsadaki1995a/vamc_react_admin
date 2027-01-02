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
  getBiddersByAuction,
  getLiveAuction,
  getLiveAuctionBids,
  getLiveAuctionSnapshot,
  getLiveAuctions,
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
  BidderItem,
  BidderSearch,
  LiveAuctionSummary,
} from '@/api/auction/auction-api';
import type { PageQuery, PageResponse } from '@/api/common/api-utils';
import { useOpenAuction } from '../_shared/use-open-auction';
import { isLiveStatus } from '../_shared/auction-constants';
import {
  BID_LOG_LIMIT,
  clockOffsetOf,
  isLogOutdated,
  lastBidNoOf,
  mergeBids,
} from './live-auction-form';
import { connectLiveAuction, createRefresher } from './live-auction-socket';

// Data hooks of Live Auction Management — the screen never calls the API itself.

/** Poll of the monitor while the session runs (backend contract: every 2 s). */
const LIVE_POLL_MS = 2000;
/** Poll while waiting for the start, so the state follows the schedule. */
const WAITING_POLL_MS = 5000;
/** Poll while live events arrive: who is in the room is not an event, and an event may be lost. */
const CONNECTED_POLL_MS = 10_000;
/** Shortest time between two reads caused by events. */
const EVENT_GAP_MS = 300;

type ParticipantSearch = Pick<BidderSearch, 'searchType' | 'keyword'>;

const LIVE_KEYS = {
  domain: ['auction'] as const,
  list: (search: AuctionBoardSearch, query: PageQuery) =>
    ['auction', 'live-auctions', 'list', search, query] as const,
  detail: (auctnNo: string) => ['auction', 'live-auctions', 'detail', auctnNo] as const,
  participants: (auctnNo: string, search: ParticipantSearch, query: PageQuery) =>
    ['auction', 'live-auctions', 'participants', auctnNo, search, query] as const,
  allParticipants: (auctnNo: string) =>
    ['auction', 'live-auctions', 'participants', auctnNo, 'all'] as const,
  followUp: (auctnNo: string) => ['auction', 'live-auctions', 'follow-up', auctnNo] as const,
  history: (auctnNo: string) => ['auction', 'live-auctions', 'history', auctnNo] as const,
  monitor: (auctnNo: string) => ['auction', 'live-auctions', 'monitor', auctnNo] as const,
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

/** Live summary with the offset of the server clock, for the countdown. */
export type TimedLiveAuction = LiveAuctionSummary & { clockOffsetMs: number };

/** Live summary of one auction; reloads by itself until the session has ended. */
export function useLiveAuction(auctnNo: string) {
  const queryClient = useQueryClient();
  const key = LIVE_KEYS.detail(auctnNo);
  return useApiQuery<TimedLiveAuction>(
    key,
    async () => {
      const sentAt = Date.now();
      const response = await getLiveAuction(auctnNo);
      const receivedAt = Date.now();
      if (!response.data) return { ...response, data: null };
      const previous = queryClient.getQueryData<TimedLiveAuction>(key)?.clockOffsetMs;
      const { serverTime } = response.data;
      const clockOffsetMs = clockOffsetOf(serverTime, sentAt, receivedAt, previous);
      return { ...response, data: { ...response.data, clockOffsetMs } };
    },
    {
      gcTime: 0,
      refetchInterval: (query) => pollInterval(query.state.data?.auctnSttsCd) && WAITING_POLL_MS,
    },
  );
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

/** Largest page the server returns. */
const MAX_PAGE_SIZE = 100;

/** Every confirmed bidder of the auction, read page by page: for a list without a pager. */
export function useAllLiveParticipants(auctnNo: string, auctnSttsCd: string | undefined) {
  return useApiQuery<BidderItem[]>(
    LIVE_KEYS.allParticipants(auctnNo),
    async () => {
      const read = (page: number) =>
        getBiddersByAuction(auctnNo, { qlfcSttsCd: 'AV' }, { page, size: MAX_PAGE_SIZE });
      const first = await read(1);
      const rest = await Promise.all(
        Array.from({ length: Math.max((first.data?.totalPages ?? 1) - 1, 0) }, (_, i) =>
          read(i + 2),
        ),
      );
      const pages = [first, ...rest];
      // A page that failed fails the list: a missing bidder would not be noticed.
      const failed = pages.find((page) => !page.success || !page.data);
      return failed
        ? { ...failed, data: undefined }
        : { ...first, data: pages.flatMap((page) => page.data?.content ?? []) };
    },
    { gcTime: 0, refetchInterval: pollInterval(auctnSttsCd) && WAITING_POLL_MS },
  );
}

export interface LiveMonitorState {
  summary: LiveAuctionSummary;
  /** Server clock minus the local clock, for the countdown. */
  clockOffsetMs: number;
  /** Newest first, at most `BID_LOG_LIMIT` rows. */
  bids: AuctionBid[];
  /** Bids older than the ones in `bids`, the withdrawn ones included. */
  olderBids: number;
}

/**
 * Monitor of the Live Bid Status popup. The first load reads the newest page of bids, then every poll asks the
 * snapshot only for the bids after the last one it has, so the log grows without reloading. Every live event of
 * the auction asks at once; the polling is then slow, and fast again while the live connection is down. Both stop
 * when the session has ended and pause while the browser tab is hidden.
 */
export function useLiveMonitor(auctnNo: string) {
  const queryClient = useQueryClient();
  const [connected, setConnected] = useState(false);
  const key = LIVE_KEYS.monitor(auctnNo);
  const query = useApiQuery<LiveMonitorState>(
    key,
    async () => {
      const previous = queryClient.getQueryData<LiveMonitorState>(key);
      const loadNewest = async () => {
        const firstPage = await getLiveAuctionBids(auctnNo, { page: 1, size: 100 });
        const newest = mergeBids([], firstPage.data?.content, BID_LOG_LIMIT);
        const logged = firstPage.data?.totalElements ?? newest.length;
        return { bids: newest, olderBids: Math.max(0, logged - newest.length) };
      };
      let { bids, olderBids } = previous ?? (await loadNewest());
      const sentAt = Date.now();
      const snapshot = await getLiveAuctionSnapshot(auctnNo, lastBidNoOf(bids));
      const receivedAt = Date.now();
      const summary = snapshot.data;
      // A suspension cancels every bid: the log must agree with the totals of the summary.
      if (summary?.auctnSttsCd === 'CN') {
        bids = [];
        olderBids = 0;
      }
      // A forced removal, a withdrawal or a declined award cancels bids the log already shows.
      else if (previous && summary && isLogOutdated(previous.summary, summary)) {
        ({ bids, olderBids } = await loadNewest());
      }
      if (!summary) return { ...snapshot, data: null };
      const all = mergeBids(bids, summary.newBids, Infinity);
      const shown = all.slice(0, BID_LOG_LIMIT);
      return {
        ...snapshot,
        data: {
          summary,
          clockOffsetMs: clockOffsetOf(
            summary.serverTime,
            sentAt,
            receivedAt,
            previous?.clockOffsetMs,
          ),
          bids: shown,
          olderBids: olderBids + all.length - shown.length,
        },
      };
    },
    {
      gcTime: 0,
      refetchInterval: ({ state }) => {
        const interval = pollInterval(state.data?.summary.auctnSttsCd);
        return interval && connected ? CONNECTED_POLL_MS : interval;
      },
    },
  );

  const { refetch } = query;
  const following = pollInterval(query.data?.summary.auctnSttsCd) !== false;
  useEffect(() => {
    if (!following) return;
    // An answer already on its way may be older than the event: it is not reused
    const refresher = createRefresher(() => refetch({ cancelRefetch: true }), EVENT_GAP_MS);
    const refreshIfVisible = () => {
      if (!document.hidden) refresher.refresh();
    };
    const disconnect = connectLiveAuction(auctnNo, {
      onEvent: refreshIfVisible,
      onConnected: (value) => {
        setConnected(value);
        // Events sent before the subscription are only in the snapshot
        if (value) refreshIfVisible();
      },
    });
    document.addEventListener('visibilitychange', refreshIfVisible);
    return () => {
      document.removeEventListener('visibilitychange', refreshIfVisible);
      refresher.stop();
      disconnect();
      setConnected(false);
    };
  }, [auctnNo, following, refetch]);

  return query;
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

/** A timer may fire just before its time: the tick aims a little after the second. */
const TICK_MARGIN_MS = 5;

/**
 * Current time of the server, refreshed on each whole second of its clock (countdown display): every screen changes
 * its seconds at the same moment.
 */
export function useServerNow(clockOffsetMs = 0): number {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    let timer: number;
    const tick = () => {
      setNow(Date.now());
      const elapsed = (Date.now() + clockOffsetMs) % 1000;
      timer = window.setTimeout(tick, 1000 - elapsed + TICK_MARGIN_MS);
    };
    timer = window.setTimeout(tick, 0);
    return () => window.clearTimeout(timer);
  }, [clockOffsetMs]);
  return now + clockOffsetMs;
}
