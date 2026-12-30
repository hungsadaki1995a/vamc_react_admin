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
import { CodeBadge } from '../_shared/AuctionParts';
import {
  AUCTION_APPROVAL_STATUS,
  STEP_STATUS,
  auctionNoText,
  bidderCountText,
  depositAmountOf,
  hasNoAuctionNo,
  moneyText,
  noticeTypeText,
  nplText,
} from '../_shared/auction-constants';
import { AUCTION_MESSAGES } from '../_shared/auction-messages';
import { AuctionFileList } from '../_shared/AuctionFiles';
import AuctionApprovalRequestPopup from './AuctionApprovalRequestPopup';
import AuctionStepCards from './AuctionStepCards';
import AuctionSummaryCard from './AuctionSummaryCard';
import {
  useAuction,
  useAuctionCollaterals,
  useDeleteAuctions,
  useRefreshAuctions,
} from './use-auctions';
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
  /** Expanded step blocks; null = the current step of the auction. */
  const [steps, setSteps] = useState<number[] | null>(null);
  const expanded = steps ?? [auction?.pbancSttsCd === 'AP' ? 1 : 0];
  const toggleStep = (index: number) =>
    setSteps(expanded.includes(index) ? expanded.filter((i) => i !== index) : [...expanded, index]);

  const handleDelete = () =>
    confirm({
      content: AUCTION_MESSAGES.confirmDeleteOne,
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
        { label: 'Notice No.', value: auction.ntcNo || '-' },
        { label: 'Auction No.', value: auctionNoText(auction) },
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
        (auction?.editable || auction?.postingEditable) && (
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
            <AuctionSummaryCard auction={auction} />
            <AuctionStepCards auction={auction} expanded={expanded} onToggle={toggleStep} />
            {expanded.includes(0) && (
              <>
                <AuctionDetailBody auction={auction} />
                <SysFormSection
                  title="Approval"
                  actions={
                    <div className={styles.rowActions}>
                      {auction.atrzHstryId && (
                        <SysButton onClick={() => setSubPopup('info')}>
                          Approval Information
                        </SysButton>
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
            {expanded.includes(1) && (
              <SysFormSection title="Notice Posting">
                <SysFieldGrid columns={2} labelWidth={150}>
                  <SysField label="Portal Posting">
                    <CodeBadge specs={STEP_STATUS} code={auction.prtlPstgCnfmYn ?? 'N'} />
                  </SysField>
                  <SysField label="Auction Documents">
                    <CodeBadge specs={STEP_STATUS} code={auction.auctnDcmntCnfmYn ?? 'N'} />
                  </SysField>
                  <SysField label="Display" span="full">
                    {auction.expsrYn ?? 'N'}
                  </SysField>
                </SysFieldGrid>
              </SysFormSection>
            )}
          </>
        )}
      </LoadingSpinner>

      {auction && subPopup === 'request' && (
        <AuctionApprovalRequestPopup auction={auction} onClose={() => setSubPopup(null)} />
      )}
      {auction?.atrzHstryId && subPopup === 'info' && (
        <ApprovalInfoPopup
          atrzHstryId={auction.atrzHstryId}
          target={auction.ntcNo ?? auction.auctnNo}
          details={approvalDetails}
          onClose={() => setSubPopup(null)}
        />
      )}
      {auction?.atrzHstryId && (subPopup === 'approve' || subPopup === 'reject') && (
        <ApprovalDecisionPopup
          atrzHstryId={auction.atrzHstryId}
          mode={subPopup}
          target={auction.ntcNo ?? auction.auctnNo}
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
  const thumbnail = Boolean(auction.thumbnailFiles?.length);
  const { data: collaterals } = useAuctionCollaterals(auction.bndCd ?? null);
  const collateral = collaterals?.find((c) => c.cltrAstCd === auction.cltrAstCd);
  return (
    <>
      <SysFormSection title="Basic Information">
        <SysFieldGrid columns={2} labelWidth={150}>
          <SysField label="Type">{noticeTypeText(auction)}</SysField>
          <SysField label="Auction Round">
            {hasNoAuctionNo(auction) ? '-' : (auction.auctnCycl ?? '-')}
          </SysField>
          <SysField label="Previous Auction No.">{auction.prntAuctnNo || '-'}</SysField>
          <SysField label="Notice No.">{auction.ntcNo || '-'}</SysField>
          {auction.itrpRsn && (
            <SysField label="Suspension Reason" span="full">
              <span className={styles.multiline}>{auction.itrpRsn}</span>
            </SysField>
          )}
        </SysFieldGrid>
      </SysFormSection>

      <SysFormSection title="Auction Information">
        <SysFieldGrid columns={2} labelWidth={150}>
          <SysField label="Auction Staff in Charge">{auction.picNm || '-'}</SysField>
          <SysField label="Collateral Code">{auction.cltrAstCd || '-'}</SysField>
          <SysField label="Collateral (VN)">{auction.cltrAstNm || '-'}</SysField>
          <SysField label="Collateral (EN)">{collateral?.cltrAstEngNm || '-'}</SysField>
          <SysField label="NPL">{nplText(auction)}</SysField>
          <SysField label="Number of Bidders">{bidderCountText(auction)}</SysField>
        </SysFieldGrid>
      </SysFormSection>

      <SysFormSection title="Amount, Bid Conditions">
        <SysFieldGrid columns={2} labelWidth={150}>
          <SysField label="Starting Price">{moneyText(auction.lowstBidPrc, currency)}</SysField>
          <SysField label="Deposit Rate (%)">{auction.granteAmtRt ?? '-'}</SysField>
          <SysField label="Deposit Amount">{moneyText(deposit, currency)}</SysField>
          <SysField label="Participation Fee">{moneyText(auction.ptcpFeeAmt, currency)}</SysField>
          <SysField label="Bid Increment">{moneyText(auction.lowstBidUntprc, currency)}</SysField>
        </SysFieldGrid>
      </SysFormSection>

      <SysFormSection title="Auction Schedule">
        <SysFieldGrid columns={2} labelWidth={150}>
          <SysField label="Notice Start">
            {formatSysDateTime(auction.pbancBgngDt ?? auction.pbancBgngDate)}
          </SysField>
          <SysField label="Application Deadline">{formatSysDateTime(auction.aplyEndDt)}</SysField>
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
          {(thumbnail || auction.infoRlsUrlAddr) && (
            <SysField label="Register Thumbnail" span="full">
              {thumbnail ? (
                <AuctionFileList files={auction.thumbnailFiles} />
              ) : (
                auction.infoRlsUrlAddr
              )}
            </SysField>
          )}
          {Boolean(auction.documentFiles?.length) && (
            <SysField label="Auction Rules, Notice" span="full">
              <AuctionFileList files={auction.documentFiles} />
            </SysField>
          )}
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
