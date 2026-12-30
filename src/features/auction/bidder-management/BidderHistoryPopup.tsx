import ChangeHistoryPopup from '../_shared/ChangeHistoryPopup';
import { useBidderHistory } from './use-bidders';

/** [View History] of Bidder Detail: approval items, withdrawal, deposit processing and removals of one bidder. */
export default function BidderHistoryPopup({
  bdrNo,
  onClose,
}: {
  bdrNo: string;
  onClose: () => void;
}) {
  const { data, isLoading, error } = useBidderHistory(bdrNo);
  return <ChangeHistoryPopup changes={data} loading={isLoading} error={error} onClose={onClose} />;
}
