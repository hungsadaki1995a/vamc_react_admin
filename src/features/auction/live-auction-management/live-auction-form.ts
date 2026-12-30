import type { AuctionBid, BidderItem, LiveAuctionSummary } from '@/api/auction/auction-api';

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
