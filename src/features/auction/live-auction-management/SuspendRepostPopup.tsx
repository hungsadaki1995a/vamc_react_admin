import { useState } from 'react';
import type { Dayjs } from 'dayjs';
import Popup from '@/components/common/popup/Popup';
import AppDatePicker from '@/components/inputs/AppDatePicker';
import TextArea from '@/components/inputs/TextArea';
import { SYS_DATETIME_FORMAT } from '@/config/sys-constants';
import { useNotify } from '@/hooks/use-notify';
import { errorMessage, formatSysDateTime } from '@/utils/system-utils';
import { AUCTION_MESSAGES } from '../_shared/auction-messages';
import { REPOST_REASON_MAX, toRepostRequest, validateRepostForm } from './live-auction-form';
import type { RepostFormErrors, RepostFormState } from './live-auction-form';
import { useSuspendAndRepostAuction } from './use-live-auctions';
import styles from '../_shared/auction.module.scss';

// Suspend Auction: cancels the running cycle and reposts the auction as a new announced cycle
// (POST /live-auctions/{auctnNo}/suspend-repost). The schedule is kept unless both new dates are entered.

const TIME_PICKER = { format: 'HH:mm', minuteStep: 15 } as const;

export interface SuspendRepostPopupProps {
  auctnNo: string;
  /** Current schedule, shown as the default of the new cycle. */
  auctnBgngDt?: string;
  auctnEndDt?: string;
  onClose: () => void;
  onDone: () => void;
}

export default function SuspendRepostPopup({
  auctnNo,
  auctnBgngDt,
  auctnEndDt,
  onClose,
  onDone,
}: SuspendRepostPopupProps) {
  const { toast } = useNotify();
  const suspendAndRepost = useSuspendAndRepostAuction();
  const [values, setValues] = useState<RepostFormState>({
    itrpRsn: '',
    auctnBgngDt: null,
    auctnEndDt: null,
  });
  const [errors, setErrors] = useState<RepostFormErrors>({});

  const patch = (next: Partial<RepostFormState>) => {
    setErrors({});
    setValues((prev) => ({ ...prev, ...next }));
  };

  const handleSubmit = async () => {
    const invalid = validateRepostForm(values);
    setErrors(invalid);
    if (Object.keys(invalid).length > 0) return;
    try {
      await suspendAndRepost.mutateAsync({ auctnNo, request: toRepostRequest(values) });
      toast.success(AUCTION_MESSAGES.reposted);
      onDone();
    } catch (error) {
      toast.error(errorMessage(error));
    }
  };

  const dateTimeField = (field: 'auctnBgngDt' | 'auctnEndDt', label: string) => (
    <div className={styles.inlineGrow}>
      <label className={styles.fieldLabel}>{label}</label>
      <AppDatePicker
        className={styles.fill}
        showTime={TIME_PICKER}
        format={SYS_DATETIME_FORMAT}
        value={values[field]}
        status={errors[field] ? 'error' : undefined}
        onChange={(date: Dayjs | null) => patch({ [field]: date })}
      />
      {errors[field] && <div className={styles.fieldError}>{errors[field]}</div>}
    </div>
  );

  return (
    <Popup
      open
      width={640}
      title={`Suspend Auction (${auctnNo})`}
      footerAlign="right"
      onCancel={onClose}
      onConfirm={() => void handleSubmit()}
      confirmText="Suspend & Repost"
      confirmDanger
      confirmLoading={suspendAndRepost.isPending}
    >
      <div className={styles.warning}>
        The current auction round is cancelled and the auction is reposted as a new round. Bids of
        the cancelled round are not carried over.
      </div>
      <div className={styles.field}>
        <label className={`${styles.fieldLabel} ${styles.required}`}>Suspension Reason</label>
        <TextArea
          rows={4}
          showCount
          maxLength={REPOST_REASON_MAX}
          value={values.itrpRsn}
          status={errors.itrpRsn ? 'error' : undefined}
          onChange={(e) => patch({ itrpRsn: e.target.value })}
        />
        {errors.itrpRsn && <div className={styles.fieldError}>{errors.itrpRsn}</div>}
      </div>
      <div className={`${styles.field} ${styles.inline}`}>
        {dateTimeField('auctnBgngDt', 'New Auction Start')}
        {dateTimeField('auctnEndDt', 'New Auction End')}
      </div>
      <div className={styles.muted}>
        Leave both empty to keep the current schedule ({formatSysDateTime(auctnBgngDt)} ~{' '}
        {formatSysDateTime(auctnEndDt)}).
      </div>
    </Popup>
  );
}
