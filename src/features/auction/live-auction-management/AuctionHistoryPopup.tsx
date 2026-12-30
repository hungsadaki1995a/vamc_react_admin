import ChangeHistoryPopup from '../_shared/ChangeHistoryPopup';
import { useAuctionHistory } from './use-live-auctions';

/** [View History] of a live auction: forced removals, re-entries and extensions. */
export default function AuctionHistoryPopup({
  auctnNo,
  onClose,
}: {
  auctnNo: string;
  onClose: () => void;
}) {
  const { data, isLoading, error } = useAuctionHistory(auctnNo);
  return (
    <ChangeHistoryPopup
      changes={data}
      loading={isLoading}
      error={error}
      withBidder
      onClose={onClose}
    />
  );
}
