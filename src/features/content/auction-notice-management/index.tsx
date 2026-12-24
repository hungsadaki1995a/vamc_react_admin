import PostBoard from '../_shared/PostBoard';
import { BOARDS } from '../_shared/board-config';

/** Auction Management > Auction Notice Management — VPA06040001 / VPA060400P01 (menu A06040000). */
export default function AuctionNoticeManagement() {
  return <PostBoard config={BOARDS.auctionNotice} />;
}
