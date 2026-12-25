import type { Dayjs } from 'dayjs';
import type { AuctionBid, AuctionRepostRequest } from '@/api/auction/auction-api';
import { AUCTION_MESSAGES } from '../_shared/auction-messages';

// Pure helpers of the live auction popups: suspend-and-repost form and the bid log of the monitor.

export const REPOST_REASON_MAX = 4000;
/** Bids kept in the monitor's log (newest first); the total comes from the server. */
export const BID_LOG_LIMIT = 500;

export interface RepostFormState {
  itrpRsn: string;
  auctnBgngDt: Dayjs | null;
  auctnEndDt: Dayjs | null;
}

export type RepostFormErrors = Partial<Record<keyof RepostFormState, string>>;

/** Mirrors AuctionRepostRequest: reason required (≤ 4000); both dates or neither, start before end. */
export function validateRepostForm(values: RepostFormState): RepostFormErrors {
  const errors: RepostFormErrors = {};
  const reason = values.itrpRsn.trim();
  if (!reason) errors.itrpRsn = AUCTION_MESSAGES.reasonRequired;
  else if (reason.length > REPOST_REASON_MAX) {
    errors.itrpRsn = AUCTION_MESSAGES.maxLength(REPOST_REASON_MAX);
  }
  const { auctnBgngDt, auctnEndDt } = values;
  if (Boolean(auctnBgngDt) !== Boolean(auctnEndDt)) {
    errors[auctnBgngDt ? 'auctnEndDt' : 'auctnBgngDt'] = AUCTION_MESSAGES.repostScheduleBoth;
  } else if (auctnBgngDt && auctnEndDt && !auctnBgngDt.isBefore(auctnEndDt, 'minute')) {
    errors.auctnEndDt = AUCTION_MESSAGES.auctionPeriodInvalid;
  }
  return errors;
}

export function toRepostRequest(values: RepostFormState): AuctionRepostRequest {
  const format = (date: Dayjs | null) => date?.second(0).format('YYYY-MM-DDTHH:mm:ss');
  return {
    itrpRsn: values.itrpRsn.trim(),
    auctnBgngDt: format(values.auctnBgngDt),
    auctnEndDt: format(values.auctnEndDt),
  };
}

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

/** Highest `bidNo` of the log (0 when empty): the cursor of the next snapshot. */
export function lastBidNoOf(bids: AuctionBid[]): number {
  return bids.reduce((max, bid) => Math.max(max, bid.bidNo), 0);
}
