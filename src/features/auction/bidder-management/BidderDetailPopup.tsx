import { useState } from 'react';
import LoadingSpinner from '@/components/common/loading/LoadingSpinner';
import {
  SysField,
  SysFieldGrid,
  SysFormModal,
  SysFormSection,
} from '@/components/common/sys-ui/SysFormUi';
import { SysButton } from '@/components/common/sys-ui/SysListUi';
import { SYS_DIALOG_LABELS, SYS_MESSAGES } from '@/config/sys-messages';
import { useNotify } from '@/hooks/use-notify';
import { useSysDialogs } from '@/hooks/use-sys-dialogs';
import type { BidderAction } from '@/api/auction/auction-api';
import { errorMessage, formatSysDateTime } from '@/utils/system-utils';
import { AuctionSummary, CodeBadge } from '../_shared/AuctionParts';
import {
  BIDDER_DEPOSIT_STATUS,
  BIDDER_DOCUMENT_STATUS,
  BIDDER_PARTICIPATION_RESULT,
  BIDDER_QUALIFICATION,
  moneyText,
} from '../_shared/auction-constants';
import { AUCTION_MESSAGES } from '../_shared/auction-messages';
import BidderActionPopup from './BidderActionPopup';
import { BIDDER_ACTION_SPECS, canRunBidderAction } from './bidder-actions';
import { useBidder, useBidderAction } from './use-bidders';
import type { BidderActionVariables } from './use-bidders';
import styles from '../_shared/auction.module.scss';

// Bidder Detail popup (VPA060502P03): application, approval and deposit processing of one bidder. Each button
// is one server action and is shown only while the server offers it (`availableActions`).

export interface BidderDetailPopupProps {
  bdrNo: string;
  canWrite: boolean;
  /** Deposit due of the auction (minimum bid price × deposit rate), when known. */
  depositDue?: number;
  currency?: string;
  onClose: () => void;
}

export default function BidderDetailPopup({
  bdrNo,
  canWrite,
  depositDue,
  currency = 'VND',
  onClose,
}: BidderDetailPopupProps) {
  const { toast } = useNotify();
  const { confirm } = useSysDialogs();
  const { data: bidder, isFetching, isError } = useBidder(bdrNo);
  const bidderAction = useBidderAction();
  const [entry, setEntry] = useState<BidderAction | null>(null);

  const run = async (variables: BidderActionVariables) => {
    try {
      await bidderAction.mutateAsync(variables);
      toast.success(variables.action === 'DELETE' ? SYS_MESSAGES.deleted : SYS_MESSAGES.updated);
      setEntry(null);
      if (variables.action === 'DELETE') onClose();
    } catch (error) {
      toast.error(errorMessage(error));
    }
  };

  const start = (action: BidderAction) => {
    const spec = BIDDER_ACTION_SPECS[action];
    if (spec.input !== 'confirm') {
      setEntry(action);
      return;
    }
    confirm({
      content: spec.confirmText?.(bdrNo) ?? spec.label,
      okText: action === 'DELETE' ? SYS_DIALOG_LABELS.delete : spec.label,
      danger: spec.danger,
      onOk: () => run({ bdrNo, action }),
    });
  };

  const submitEntry = (input: Omit<BidderActionVariables, 'bdrNo' | 'action'>) => {
    if (!entry) return;
    const variables = { bdrNo, action: entry, ...input };
    if (entry !== 'WITHDRAW') {
      void run(variables);
      return;
    }
    confirm({
      content: AUCTION_MESSAGES.confirmWithdraw,
      okText: 'Withdraw',
      cancelText: SYS_DIALOG_LABELS.cancel,
      danger: true,
      onOk: () => run(variables),
    });
  };

  const button = (action: BidderAction) =>
    canRunBidderAction(bidder, action, canWrite) && (
      <SysButton
        key={action}
        look={BIDDER_ACTION_SPECS[action].danger ? 'danger' : 'default'}
        onClick={() => start(action)}
      >
        {BIDDER_ACTION_SPECS[action].label}
      </SysButton>
    );

  return (
    <SysFormModal
      open
      title="Bidder Detail"
      width={980}
      onCancel={onClose}
      leftActions={button('DELETE')}
    >
      <LoadingSpinner spinning={isFetching && !bidder}>
        {!bidder ? (
          <div className={styles.notice}>{isError ? AUCTION_MESSAGES.loadFailed : null}</div>
        ) : (
          <>
            <AuctionSummary
              items={[
                {
                  label: 'Bidder No.',
                  value: bidder.bdrNo,
                  sub: <CodeBadge specs={BIDDER_QUALIFICATION} code={bidder.qlfcSttsCd} />,
                },
                { label: 'Auction No.', value: bidder.auctnNo },
                { label: 'Member Name', value: bidder.aplcntNm || '-', sub: bidder.mbrNo },
                { label: 'Application Date', value: formatSysDateTime(bidder.dcmntAplyDt) },
                { label: 'Deposit', value: moneyText(bidder.grnteAmt, currency) },
                { label: 'Participation Fee', value: moneyText(bidder.ptcpFeeAmt, currency) },
              ]}
            />

            <SysFormSection
              title="Participation Application"
              actions={
                <div className={styles.rowActions}>
                  {button('IDENTITY_CONFIRM')}
                  {button('IDENTITY_CANCEL')}
                </div>
              }
            >
              <SysFieldGrid columns={2} labelWidth={160}>
                <SysField label="Member No.">{bidder.mbrNo || '-'}</SysField>
                <SysField label="Member Name">{bidder.aplcntNm || '-'}</SysField>
                <SysField label="Phone">{bidder.aplcntTelno || '-'}</SysField>
                <SysField label="E-mail">{bidder.aplcntEmlAddr || '-'}</SysField>
                <SysField label="Identity Check">
                  {bidder.idntyCnfmDt ? 'Completed' : 'Not Checked'}
                </SysField>
                <SysField label="Identity Check Date">
                  {formatSysDateTime(bidder.idntyCnfmDt)}
                </SysField>
              </SysFieldGrid>
            </SysFormSection>

            <SysFormSection
              title="Participation Approval"
              actions={
                <div className={styles.rowActions}>
                  {button('RECEIPT_CONFIRM')}
                  {button('RECEIPT_CANCEL')}
                  {button('DEPOSIT_CONFIRM')}
                  {button('FEE_CONFIRM')}
                  {button('FEE_CANCEL')}
                  {button('WITHDRAW')}
                  {button('DISQUALIFY')}
                  {button('APPROVE')}
                </div>
              }
            >
              <SysFieldGrid columns={2} labelWidth={160}>
                <SysField label="Document Submission">
                  <CodeBadge specs={BIDDER_DOCUMENT_STATUS} code={bidder.dcmntRcptSttsCd} />
                </SysField>
                <SysField label="Document Receipt Date">
                  {formatSysDateTime(bidder.dcmntRcptDt)}
                </SysField>
                <SysField label="Deposit Payment">
                  <CodeBadge specs={BIDDER_DEPOSIT_STATUS} code={bidder.gramtPrcsSeCd} />
                </SysField>
                <SysField label="Deposit Payment Date">
                  {formatSysDateTime(bidder.grntePayDt)}
                </SysField>
                <SysField label="Participation Fee">
                  {bidder.ptcpFeeAmt ? (
                    <CodeBadge
                      specs={BIDDER_DEPOSIT_STATUS}
                      code={bidder.ptcpFeePayDt ? 'PA' : 'UN'}
                    />
                  ) : (
                    '-'
                  )}
                </SysField>
                <SysField label="Fee Payment Date">
                  {formatSysDateTime(bidder.ptcpFeePayDt)}
                </SysField>
                <SysField label="Status">
                  <CodeBadge specs={BIDDER_QUALIFICATION} code={bidder.qlfcSttsCd} />
                </SysField>
                <SysField label="Approval Date">{formatSysDateTime(bidder.aprvDt)}</SysField>
                {bidder.qlfcSttsCd === 'WD' && (
                  <>
                    <SysField label="Withdrawal Request Date" span="full">
                      {formatSysDateTime(bidder.wthdrRqstDt, { dateOnly: true })}
                    </SysField>
                    <SysField label="Withdrawal Reason" span="full">
                      <span className={styles.multiline}>{bidder.wthdrRsn || '-'}</span>
                    </SysField>
                  </>
                )}
                {bidder.qlfcSttsCd === 'DQ' && (
                  <>
                    <SysField label="Rejection Reason">
                      <span className={styles.multiline}>{bidder.dqRsn || '-'}</span>
                    </SysField>
                    <SysField label="Rejection Date">{formatSysDateTime(bidder.dqDt)}</SysField>
                  </>
                )}
              </SysFieldGrid>
            </SysFormSection>

            <SysFormSection
              title="Deposit Processing"
              actions={
                <div className={styles.rowActions}>
                  {button('DEPOSIT_FORFEIT')}
                  {button('DEPOSIT_REFUND')}
                </div>
              }
            >
              <SysFieldGrid columns={2} labelWidth={160}>
                <SysField label="Participation Result">
                  <CodeBadge specs={BIDDER_PARTICIPATION_RESULT} code={bidder.ptcpRsltCd} />
                </SysField>
                <SysField label="Refund Deadline">
                  {formatSysDateTime(bidder.grnteRfndDueDt, { dateOnly: true })}
                </SysField>
                <SysField label="Number of Bids">{bidder.bidCount ?? 0}</SysField>
                <SysField label="Deposit Amount">{moneyText(bidder.grnteAmt, currency)}</SysField>
                <SysField label="Processing Type">
                  <CodeBadge specs={BIDDER_DEPOSIT_STATUS} code={bidder.gramtPrcsSeCd} />
                </SysField>
                <SysField label="Processing Date">{formatSysDateTime(bidder.grntePrcsDt)}</SysField>
                <SysField label="Reason" span="full">
                  <span className={styles.multiline}>{bidder.grntePrcsRsn || '-'}</span>
                </SysField>
              </SysFieldGrid>
            </SysFormSection>
          </>
        )}
      </LoadingSpinner>

      {entry && (
        <BidderActionPopup
          key={entry}
          bdrNo={bdrNo}
          action={entry}
          defaultAmount={depositDue}
          currency={currency}
          submitting={bidderAction.isPending}
          onSubmit={submitEntry}
          onClose={() => setEntry(null)}
        />
      )}
    </SysFormModal>
  );
}
