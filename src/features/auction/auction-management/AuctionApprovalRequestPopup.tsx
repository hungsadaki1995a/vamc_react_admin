import { useState } from 'react';
import Popup from '@/components/common/popup/Popup';
import AppCheckbox from '@/components/inputs/AppCheckbox';
import { ApprovalSummary, EmployeePickField } from '@/features/approval/_shared/ApprovalParts';
import { useNotify } from '@/hooks/use-notify';
import { AUCTION_APPROVAL_PROCESS } from '@/api/auction/auction-api';
import type { AuctionItem } from '@/api/auction/auction-api';
import { approverStepOf } from '@/api/common/approval-api';
import { errorMessage, formatSysDateTime } from '@/utils/system-utils';
import { auctionTargetText, moneyText, nplText } from '../_shared/auction-constants';
import { AUCTION_MESSAGES } from '../_shared/auction-messages';
import { useRequestAuctionApproval } from './use-auctions';
import styles from '../_shared/auction.module.scss';

// Request Approval of the auction notice (common popup VPA020100P01, process PROC_AUCTN_PBANC). The auction
// endpoint takes only the approver, so the common popup's comment field is not offered here.

export interface AuctionApprovalRequestPopupProps {
  auction: AuctionItem;
  onClose: () => void;
}

export default function AuctionApprovalRequestPopup({
  auction,
  onClose,
}: AuctionApprovalRequestPopupProps) {
  const { toast } = useNotify();
  const requestApproval = useRequestAuctionApproval();
  const [approverEmpNo, setApproverEmpNo] = useState(auction.approverEmpNo ?? '');
  const [confirmed, setConfirmed] = useState(false);
  const [error, setError] = useState('');

  const handleSubmit = async () => {
    if (!approverEmpNo) {
      setError(AUCTION_MESSAGES.approverRequired);
      return;
    }
    try {
      await requestApproval.mutateAsync({ auctnNo: auction.auctnNo, approverEmpNo });
      toast.success(AUCTION_MESSAGES.approvalRequested);
      onClose();
    } catch (e) {
      toast.error(errorMessage(e));
    }
  };

  return (
    <Popup
      open
      width={640}
      title="Request Approval"
      footerAlign="right"
      onCancel={onClose}
      onConfirm={() => void handleSubmit()}
      confirmText="Request Approval"
      confirmLoading={requestApproval.isPending}
      confirmDisabled={!confirmed || !approverEmpNo}
    >
      <ApprovalSummary
        rows={[
          { label: 'Approval Stage', value: 'Auction Notice Posting' },
          { label: 'Notice No.', value: auction.ntcNo ?? auction.auctnNo },
          { label: 'Auction Name', value: auction.auctnNm },
          { label: 'NPL', value: nplText(auction) },
          { label: 'Collateral', value: auctionTargetText(auction) },
          { label: 'Starting Price', value: moneyText(auction.lowstBidPrc, auction.crncCd) },
          {
            label: 'Auction Date',
            value: `${formatSysDateTime(auction.auctnBgngDt)} ~ ${formatSysDateTime(auction.auctnEndDt)}`,
          },
        ]}
      />
      <div className={styles.field}>
        <label className={`${styles.fieldLabel} ${styles.required}`}>Approver</label>
        <EmployeePickField
          value={approverEmpNo}
          onChange={(empNo) => {
            setApproverEmpNo(empNo);
            setError('');
          }}
          source={{
            type: 'candidates',
            atrzProcCd: AUCTION_APPROVAL_PROCESS,
            stpNo: approverStepOf(AUCTION_APPROVAL_PROCESS),
          }}
        />
        {error && <div className={styles.fieldError}>{error}</div>}
      </div>
      <AppCheckbox checked={confirmed} onChange={(e) => setConfirmed(e.target.checked)}>
        I have checked the auction information and request approval to post the notice.
      </AppCheckbox>
    </Popup>
  );
}
