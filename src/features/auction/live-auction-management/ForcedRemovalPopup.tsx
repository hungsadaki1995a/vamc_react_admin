import { useState } from 'react';
import Popup from '@/components/common/popup/Popup';
import TextArea from '@/components/inputs/TextArea';
import { SYS_DIALOG_LABELS } from '@/config/sys-messages';
import { useSysDialogs } from '@/hooks/use-sys-dialogs';
import type { BidderItem } from '@/api/auction/auction-api';
import { errorMessage } from '@/utils/system-utils';
import { AUCTION_MESSAGES } from '../_shared/auction-messages';
import { useRemoveBidder } from './use-live-auctions';
import styles from '../_shared/auction.module.scss';

// Forced Removal popup (VPA060503P04): the reason is an admin record, the bidder does not see it.

const REASON_MAX = 1000;

export interface ForcedRemovalPopupProps {
  auctnNo: string;
  bidder: BidderItem;
  onClose: () => void;
}

export default function ForcedRemovalPopup({ auctnNo, bidder, onClose }: ForcedRemovalPopupProps) {
  const { alert } = useSysDialogs();
  const removeBidder = useRemoveBidder(auctnNo);
  const [reason, setReason] = useState('');
  const [error, setError] = useState('');

  const handleSubmit = async () => {
    const text = reason.trim();
    if (!text) {
      setError(AUCTION_MESSAGES.removalReasonRequired);
      return;
    }
    try {
      await removeBidder.mutateAsync({ bdrNo: bidder.bdrNo, reason: text });
      onClose();
    } catch (e) {
      alert(errorMessage(e));
    }
  };

  return (
    <Popup
      open
      width={520}
      title="Forced Removal"
      footerAlign="right"
      onCancel={onClose}
      cancelText={SYS_DIALOG_LABELS.cancel}
      onConfirm={() => void handleSubmit()}
      confirmText="Forced Removal"
      confirmDanger
      confirmLoading={removeBidder.isPending}
    >
      <div className={styles.field}>
        <strong>Remove this bidder?</strong>
        <div className={styles.muted}>
          Target : {bidder.bdrNo} {bidder.aplcntNm}
        </div>
      </div>
      <div className={styles.field}>
        <label className={`${styles.fieldLabel} ${styles.required}`}>Removal Reason</label>
        <TextArea
          rows={4}
          showCount
          maxLength={REASON_MAX}
          placeholder="Enter removal reason"
          value={reason}
          status={error ? 'error' : undefined}
          onChange={(e) => {
            setReason(e.target.value);
            setError('');
          }}
        />
        {error && <div className={styles.fieldError}>{error}</div>}
      </div>
    </Popup>
  );
}
