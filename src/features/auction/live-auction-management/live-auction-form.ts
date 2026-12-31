import dayjs from 'dayjs';
import type { AuctionBid, BidderItem, LiveAuctionSummary } from '@/api/auction/auction-api';
import { isAuctionEnded } from '../_shared/auction-constants';

// Pure helpers of the live auction popups.

/** Bids kept in the monitor's log (newest first); the total comes from the server. */
export const BID_LOG_LIMIT = 500;

/**
 * Adds the bids of a snapshot to the log: newest first, one row per `bidNo`, at most `limit` rows.
 * A bid already in the log is not duplicated (a poll may overlap the first page).
 */
export function mergeBids(
  current: AuctionBid[],
  incoming: AuctionBid[] | undefined,
  limit = BID_LOG_LIMIT,
): AuctionBid[] {
  if (!incoming?.length) return current;
  const seen = new Set(current.map((bid) => bid.bidNo));
  const added = incoming.filter((bid) => !seen.has(bid.bidNo));
  if (!added.length) return current;
  return [...current, ...added].sort((a, b) => b.bidNo - a.bidNo).slice(0, limit);
}

/** Bids were cancelled since the previous poll: the total grew by less than the new bids. */
export function isLogOutdated(previous: LiveAuctionSummary, next: LiveAuctionSummary): boolean {
  return (next.totalBids ?? 0) < (previous.totalBids ?? 0) + (next.newBids?.length ?? 0);
}

/** Removed, withdrawn and declined bidders cannot enter again, so they get no new Bidding Room password. */
export function canReceiveRoomPassword(bidder: BidderItem): boolean {
  return !bidder.ptcpRsltCd;
}

/** Highest `bidNo` of the log (0 when empty): the cursor of the next snapshot. */
export function lastBidNoOf(bids: AuctionBid[]): number {
  return bids.reduce((max, bid) => Math.max(max, bid.bidNo), 0);
}

const ROOM_OPEN_MINUTES = 30;

/**
 * Current step of the detail popup, 0–3; it follows the time and the result, nobody moves it by hand. The award
 * response and the resumption after a decline both belong to Auction Result.
 */
export function currentStepOf({ auctnSttsCd, auctnPhsCd }: LiveAuctionSummary): number {
  if (isAuctionEnded(auctnSttsCd)) return 3;
  if (auctnSttsCd !== 'IP' && auctnSttsCd !== 'PS') return 0;
  return auctnPhsCd === 'AR' || auctnPhsCd === 'RB' ? 2 : 1;
}

/** Current time of the server: the local clock shifted by the offset seen when `summary` was received. */
export function serverNowOf(summary: LiveAuctionSummary, receivedAt: number, now: number): number {
  return summary.serverTime ? now + (dayjs(summary.serverTime).valueOf() - receivedAt) : now;
}

/** The Bidding Room opens 30 minutes before the start. */
export function roomOpenAt(auctnBgngDt?: string): string | undefined {
  if (!auctnBgngDt) return undefined;
  return dayjs(auctnBgngDt).subtract(ROOM_OPEN_MINUTES, 'minute').format('YYYY-MM-DDTHH:mm:ss');
}

/**
 * Order of each bid in the auction, by `bidNo`: 1 is the first one. When the log holds only the latest bids, the
 * valid bids before it are counted in.
 */
export function bidOrders(bids: AuctionBid[], totalBids: number): Map<number, number> {
  const valid = bids.filter((bid) => bid.cnclYn !== 'Y').length;
  const before = Math.max(0, totalBids - valid);
  return new Map(
    [...bids].sort((a, b) => a.bidNo - b.bidNo).map(({ bidNo }, i) => [bidNo, before + i + 1]),
  );
}

/** Bids of the same bidder up to each bid, by `bidNo`. */
export function cumulativeBids(bids: AuctionBid[]): Map<number, number> {
  const counts = new Map<string, number>();
  const result = new Map<number, number>();
  for (const { bidNo, bdrNo = '' } of [...bids].sort((a, b) => a.bidNo - b.bidNo)) {
    const count = (counts.get(bdrNo) ?? 0) + 1;
    counts.set(bdrNo, count);
    result.set(bidNo, count);
  }
  return result;
}
