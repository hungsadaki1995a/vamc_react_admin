import { useState } from 'react';
import Popup from '@/components/common/popup/Popup';
import Spinbox from '@/components/inputs/Spinbox';
import TextArea from '@/components/inputs/TextArea';
import type { BidderAction } from '@/api/auction/auction-api';
import { formatAmount } from '@/utils/system-utils';
import {
  BIDDER_ACTION_SPECS,
  BIDDER_REASON_MAX,
  validateBidderActionInput,
} from './bidder-actions';
import styles from '../_shared/auction.module.scss';

// Entry popup of the bidder actions that need a reason (forfeit, refund, reject) or the deposit amount.

const amountFormatter = (v?: number | string) =>
  v === undefined || v === null || v === '' ? '' : formatAmount(Number(v));
const amountParser = (v?: string) => Number((v ?? '').replace(/,/g, ''));

export interface BidderActionPopupProps {
  bdrNo: string;
  action: BidderAction;
  /** Deposit due (minimum bid price × deposit rate), pre-filled for [Confirm Deposit]. */
  defaultAmount?: number;
  currency?: string;
  submitting: boolean;
  onSubmit: (input: { reason?: string; grnteAmt?: number }) => void;
  onClose: () => void;
}

export default function BidderActionPopup({
  bdrNo,
  action,
  defaultAmount,
  currency = 'VND',
  submitting,
  onSubmit,
  onClose,
}: BidderActionPopupProps) {
  const spec = BIDDER_ACTION_SPECS[action];
  const [reason, setReason] = useState('');
  const [amount, setAmount] = useState<number | null>(defaultAmount ?? null);
  const [error, setError] = useState('');

  const handleSubmit = () => {
    const message = validateBidderActionInput(spec.input, reason, amount);
    if (message) {
      setError(message);
      return;
    }
    onSubmit({ reason: reason.trim() || undefined, grnteAmt: amount ?? undefined });
  };

  return (
    <Popup
      open
      width={520}
      title={`${spec.label} (${bdrNo})`}
      footerAlign="right"
      onCancel={onClose}
      onConfirm={handleSubmit}
      confirmText={spec.label}
      confirmDanger={spec.danger}
      confirmLoading={submitting}
    >
      {spec.input === 'amount' ? (
        <div className={styles.field}>
          <label className={styles.fieldLabel}>Deposit Amount</label>
          <div className={styles.inline}>
            <Spinbox
              className={styles.amountInput}
              min={0}
              controls={false}
              value={amount}
              status={error ? 'error' : undefined}
              formatter={amountFormatter}
              parser={amountParser}
              onChange={(v) => {
                setAmount(v ?? null);
                setError('');
              }}
            />
            <span className={styles.unit}>{currency}</span>
          </div>
          <div className={styles.muted}>
            Leave empty to use Starting Price × Deposit Rate of the auction.
          </div>
        </div>
      ) : (
        <div className={styles.field}>
          <label
            className={
              spec.input === 'reason'
                ? `${styles.fieldLabel} ${styles.required}`
                : styles.fieldLabel
            }
          >
            Reason
          </label>
          <TextArea
            rows={4}
            showCount
            maxLength={BIDDER_REASON_MAX}
            value={reason}
            status={error ? 'error' : undefined}
            onChange={(e) => {
              setReason(e.target.value);
              setError('');
            }}
          />
        </div>
      )}
      {error && <div className={styles.fieldError}>{error}</div>}
    </Popup>
  );
}
