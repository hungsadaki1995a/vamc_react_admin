import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useSysDialogs } from '@/hooks/use-sys-dialogs';
import type { BidderItem } from '@/api/auction/auction-api';
import { errorMessage } from '@/utils/system-utils';
import { AUCTION_MESSAGES } from '../_shared/auction-messages';
import AuctionPopup from '../_shared/AuctionPopup';
import { CountedTextArea } from '../_shared/InfoTable';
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
  const { t } = useTranslation();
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
    <AuctionPopup
      width={600}
      title={t('auction.actions.forcedRemoval')}
      heading={t('auction.live.removeQuestion')}
      onCancel={onClose}
      onSubmit={() => void handleSubmit()}
      submitText={t('auction.actions.forcedRemoval')}
      submitting={removeBidder.isPending}
    >
      <div className={`${styles.lead} ${styles.leadBelowTitle}`}>
        {t('auction.live.target', { bdrNo: bidder.bdrNo, name: bidder.aplcntNm ?? '' })}
      </div>
      <div className={styles.reason}>
        <div className={`${styles.reasonLabel} ${styles.required}`}>
          {t('auction.fields.removalReason')}
        </div>
        <CountedTextArea
          label={t('auction.fields.removalReason')}
          max={REASON_MAX}
          placeholder={t('auction.live.removalPlaceholder')}
          value={reason}
          invalid={Boolean(error)}
          onChange={(value) => {
            setReason(value);
            setError('');
          }}
        />
        {error && (
          <div className={styles.fieldError} role="alert">
            {error}
          </div>
        )}
      </div>
    </AuctionPopup>
  );
}
