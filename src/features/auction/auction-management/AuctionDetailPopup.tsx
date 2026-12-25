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
import ApprovalDecisionPopup from '@/features/approval/_shared/ApprovalDecisionPopup';
import type { ApprovalDecision } from '@/features/approval/_shared/ApprovalDecisionPopup';
import ApprovalInfoPopup from '@/features/approval/_shared/ApprovalInfoPopup';
import { useNotify } from '@/hooks/use-notify';
import { useSysDialogs } from '@/hooks/use-sys-dialogs';
import type { AuctionItem } from '@/api/auction/auction-api';
import { errorMessage, formatSysDateTime } from '@/utils/system-utils';
import { AuctionSummary, CodeBadge } from '../_shared/AuctionParts';
import {
  AUCTION_APPROVAL_STATUS,
  AUCTION_BID_TYPE_LABELS,
  AUCTION_STATUS,
  AUCTION_TYPE_LABELS,
  auctionTargetText,
  codeText,
  depositAmountOf,
  moneyText,
  nplText,
} from '../_shared/auction-constants';
import { AUCTION_MESSAGES } from '../_shared/auction-messages';
import AuctionApprovalRequestPopup from './AuctionApprovalRequestPopup';
import { useAuction, useDeleteAuctions, useRefreshAuctions } from './use-auctions';
import styles from '../_shared/auction.module.scss';

// Auction Registration Detail popup (VPA060501P02): read-only auction, the notice approval block and the
// [Edit] / [Delete] / [Request Approval] actions the server allows (`editable`, `deletable`, `approvalActions`).

type SubPopup = 'request' | 'info' | ApprovalDecision | null;

export interface AuctionDetailPopupProps {
  auctnNo: string;
  canWrite: boolean;
  onClose: () => void;
  onEdit: (auctnNo: string) => void;
}

export default function AuctionDetailPopup({
  auctnNo,
  canWrite,
  onClose,
  onEdit,
}: AuctionDetailPopupProps) {
  const { toast } = useNotify();
  const { confirm } = useSysDialogs();
  const { data: auction, isFetching, isError } = useAuction(auctnNo);
  const deleteAuctions = useDeleteAuctions();
  const refreshAuctions = useRefreshAuctions();
  const [subPopup, setSubPopup] = useState<SubPopup>(null);

  const handleDelete = () =>
    confirm({
      content: AUCTION_MESSAGES.confirmDeleteOne(auctnNo),
      okText: SYS_DIALOG_LABELS.delete,
      danger: true,
      onOk: async () => {
        try {
          await deleteAuctions.mutateAsync([auctnNo]);
          toast.success(SYS_MESSAGES.deleted);
          onClose();
        } catch (error) {
          toast.error(errorMessage(error));
        }
      },
    });

  const actions = auction?.approvalActions ?? [];
  const approvalDetails = auction
    ? [
        { label: 'Auction No.', value: auction.auctnNo },
        { label: 'Auction Name', value: auction.auctnNm },
        { label: 'Starting Price', value: moneyText(auction.lowstBidPrc, auction.crncCd) },
      ]
    : [];

  return (
    <SysFormModal
      open
      title="Auction Registration Detail"
      width={1100}
      onCancel={onClose}
      leftActions={
        canWrite &&
        auction?.deletable && (
          <SysButton look="danger" loading={deleteAuctions.isPending} onClick={handleDelete}>
            Delete
          </SysButton>
        )
      }
      extraActions={
        canWrite &&
        auction?.editable && (
          <SysButton look="outline" onClick={() => onEdit(auctnNo)}>
            Edit
          </SysButton>
        )
      }
    >
      <LoadingSpinner spinning={isFetching && !auction}>
        {!auction ? (
          <div className={styles.notice}>{isError ? AUCTION_MESSAGES.loadFailed : null}</div>
        ) : (
          <>
            <AuctionDetailBody auction={auction} />
            <SysFormSection
              title="Approval"
              actions={
                <div className={styles.rowActions}>
                  {auction.atrzHstryId && (
                    <SysButton onClick={() => setSubPopup('info')}>Approval Information</SysButton>
                  )}
                  {canWrite && actions.includes('REQUEST') && (
                    <SysButton look="navy" onClick={() => setSubPopup('request')}>
                      Request Approval
                    </SysButton>
                  )}
                  {actions.includes('REJECT') && auction.atrzHstryId && (
                    <SysButton look="danger" onClick={() => setSubPopup('reject')}>
                      Reject
                    </SysButton>
                  )}
                  {actions.includes('APPROVE') && auction.atrzHstryId && (
                    <SysButton look="primary" onClick={() => setSubPopup('approve')}>
                      Approve
                    </SysButton>
                  )}
                </div>
              }
            >
              <SysFieldGrid columns={2} labelWidth={150}>
                <SysField label="Approval Status">
                  <CodeBadge specs={AUCTION_APPROVAL_STATUS} code={auction.pbancSttsCd} />
                </SysField>
                <SysField label="Approver">{auction.approverEmpNo || '-'}</SysField>
              </SysFieldGrid>
            </SysFormSection>
          </>
        )}
      </LoadingSpinner>

      {auction && subPopup === 'request' && (
        <AuctionApprovalRequestPopup auction={auction} onClose={() => setSubPopup(null)} />
      )}
      {auction?.atrzHstryId && subPopup === 'info' && (
        <ApprovalInfoPopup
          atrzHstryId={auction.atrzHstryId}
          target={auction.auctnNo}
          details={approvalDetails}
          onClose={() => setSubPopup(null)}
        />
      )}
      {auction?.atrzHstryId && (subPopup === 'approve' || subPopup === 'reject') && (
        <ApprovalDecisionPopup
          atrzHstryId={auction.atrzHstryId}
          mode={subPopup}
          target={auction.auctnNo}
          details={approvalDetails}
          onClose={() => setSubPopup(null)}
          onDone={refreshAuctions}
        />
      )}
    </SysFormModal>
  );
}

/** Read-only blocks in the order of the register form. */
function AuctionDetailBody({ auction }: { auction: AuctionItem }) {
  const currency = auction.crncCd ?? 'VND';
  const deposit = depositAmountOf(auction.lowstBidPrc, auction.granteAmtRt);
  return (
    <>
      <AuctionSummary
        items={[
          {
            label: 'Auction No.',
            value: auction.auctnNo,
            sub: <CodeBadge specs={AUCTION_STATUS} code={auction.auctnSttsCd} />,
          },
          { label: 'Auction Name', value: auction.auctnNm, sub: auctionTargetText(auction) },
          {
            label: 'Starting Price',
            value: moneyText(auction.lowstBidPrc, currency),
            sub: deposit === undefined ? undefined : `Deposit ${moneyText(deposit, currency)}`,
          },
          {
            label: 'Auction Date',
            value: formatSysDateTime(auction.auctnBgngDt),
            sub: `~ ${formatSysDateTime(auction.auctnEndDt)}`,
          },
          { label: 'Staff in Charge', value: auction.picNm || '-' },
        ]}
      />

      <SysFormSection title="Basic Information">
        <SysFieldGrid columns={2} labelWidth={150}>
          <SysField label="Auction Method">
            {codeText(AUCTION_TYPE_LABELS, auction.auctnType)}
          </SysField>
          <SysField label="Bid Type">
            {codeText(AUCTION_BID_TYPE_LABELS, auction.auctnBidType)}
          </SysField>
          <SysField label="Auction Round">{auction.auctnCycl ?? '-'}</SysField>
          <SysField label="Previous Auction No.">{auction.prntAuctnNo || '-'}</SysField>
          {auction.itrpRsn && (
            <SysField label="Suspension Reason" span="full">
              <span className={styles.multiline}>{auction.itrpRsn}</span>
            </SysField>
          )}
        </SysFieldGrid>
      </SysFormSection>

      <SysFormSection title="Auction Information">
        <SysFieldGrid columns={2} labelWidth={150}>
          <SysField label="NPL">{nplText(auction)}</SysField>
          <SysField label="Collateral">{auctionTargetText(auction)}</SysField>
          <SysField label="Number of Bidders">{auction.bidderCount ?? 0}</SysField>
          <SysField label="Auction Staff in Charge">{auction.picNm || '-'}</SysField>
        </SysFieldGrid>
      </SysFormSection>

      <SysFormSection title="Amount, Bid Conditions">
        <SysFieldGrid columns={2} labelWidth={150}>
          <SysField label="Starting Price">{moneyText(auction.lowstBidPrc, currency)}</SysField>
          <SysField label="Appraised Value">{moneyText(auction.apprc, currency)}</SysField>
          <SysField label="Deposit Rate (%)">{auction.granteAmtRt ?? '-'}</SysField>
          <SysField label="Deposit Amount">{moneyText(deposit, currency)}</SysField>
          <SysField label="Bid Increment" span="full">
            {moneyText(auction.lowstBidUntprc, currency)}
          </SysField>
        </SysFieldGrid>
      </SysFormSection>

      <SysFormSection title="Auction Schedule">
        <SysFieldGrid columns={2} labelWidth={150}>
          <SysField label="Notice Start">
            {formatSysDateTime(auction.pbancBgngDate, { dateOnly: true })}
          </SysField>
          <SysField label="Notice End">
            {formatSysDateTime(auction.pbancEndDate, { dateOnly: true })}
          </SysField>
          <SysField label="Auction Start">{formatSysDateTime(auction.auctnBgngDt)}</SysField>
          <SysField label="Auction End">{formatSysDateTime(auction.auctnEndDt)}</SysField>
          {(auction.actlBgngDt || auction.actlEndDt) && (
            <>
              <SysField label="Actual Start">{formatSysDateTime(auction.actlBgngDt)}</SysField>
              <SysField label="Actual End">{formatSysDateTime(auction.actlEndDt)}</SysField>
            </>
          )}
        </SysFieldGrid>
      </SysFormSection>

      <SysFormSection title="Additional Information">
        <SysFieldGrid columns={2} labelWidth={150}>
          <SysField label="Display">{auction.expsrYn ?? '-'}</SysField>
          <SysField label="Main Page Posting">{auction.mainPstgYn ?? '-'}</SysField>
          <SysField label="Information URL" span="full">
            {auction.infoRlsUrlAddr || '-'}
          </SysField>
          <SysField label="Details" span="full">
            <span className={styles.multiline}>{auction.infoRlsCn || '-'}</span>
          </SysField>
          <SysField label="Registered">
            {formatSysDateTime(auction.crtDt)} {auction.crtByNm ? `(${auction.crtByNm})` : ''}
          </SysField>
          <SysField label="Last Modified">
            {formatSysDateTime(auction.mdfcnDt)} {auction.mdfcnByNm ? `(${auction.mdfcnByNm})` : ''}
          </SysField>
        </SysFieldGrid>
      </SysFormSection>
    </>
  );
}
