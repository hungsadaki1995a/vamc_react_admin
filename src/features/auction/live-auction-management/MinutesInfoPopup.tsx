import { useState } from 'react';
import Popup from '@/components/common/popup/Popup';
import TextInput from '@/components/inputs/TextInput';
import { SYS_DIALOG_LABELS, SYS_MESSAGES } from '@/config/sys-messages';
import { useNotify } from '@/hooks/use-notify';
import type { AuctionMinutesInfo } from '@/api/auction/auction-api';
import { errorMessage } from '@/utils/system-utils';
import { useSaveMinutesInfo } from './use-live-auctions';
import styles from '../_shared/auction.module.scss';

// Auctioneer and auction rules printed in the auction minutes (15-ĐDG). The design shows them in the minutes but
// has no input for them, so they are entered here before the auction ends.

const VALUE_MAX = 100;

const FIELDS: { key: keyof AuctionMinutesInfo; label: string; placeholder: string }[] = [
  { key: 'auctnrNm', label: 'Auctioneer', placeholder: 'Full name' },
  { key: 'auctnrLcnsNo', label: 'License No.', placeholder: '0123/CCHN' },
  { key: 'auctnRuleNo', label: 'Auction Rules', placeholder: '03/VAMC-ĐG (01-09-2026)' },
];

export interface MinutesInfoPopupProps {
  auctnNo: string;
  info: AuctionMinutesInfo;
  onClose: () => void;
}

export default function MinutesInfoPopup({ auctnNo, info, onClose }: MinutesInfoPopupProps) {
  const { toast } = useNotify();
  const saveMinutesInfo = useSaveMinutesInfo(auctnNo);
  const [values, setValues] = useState<AuctionMinutesInfo>(info);

  const handleSubmit = async () => {
    try {
      await saveMinutesInfo.mutateAsync({
        auctnrNm: values.auctnrNm?.trim(),
        auctnrLcnsNo: values.auctnrLcnsNo?.trim(),
        auctnRuleNo: values.auctnRuleNo?.trim(),
      });
      toast.success(SYS_MESSAGES.updated);
      onClose();
    } catch (error) {
      toast.error(errorMessage(error));
    }
  };

  return (
    <Popup
      open
      width={520}
      title="Auction Minutes Information"
      footerAlign="right"
      onCancel={onClose}
      cancelText={SYS_DIALOG_LABELS.cancel}
      onConfirm={() => void handleSubmit()}
      confirmText="Save"
      confirmLoading={saveMinutesInfo.isPending}
    >
      {FIELDS.map(({ key, label, placeholder }) => (
        <div key={key} className={styles.field}>
          <label className={styles.fieldLabel} htmlFor={`minutes-${key}`}>
            {label}
          </label>
          <TextInput
            id={`minutes-${key}`}
            maxLength={VALUE_MAX}
            placeholder={placeholder}
            value={values[key] ?? ''}
            onChange={(e) => setValues((prev) => ({ ...prev, [key]: e.target.value }))}
          />
        </div>
      ))}
    </Popup>
  );
}
