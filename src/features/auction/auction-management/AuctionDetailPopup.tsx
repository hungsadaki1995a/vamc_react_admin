import { useState } from 'react';
import type { ReactNode } from 'react';
import ActionButton from '@/components/common/actions/ActionButton';
import LoadingSpinner from '@/components/common/loading/LoadingSpinner';
import { SysButton } from '@/components/common/sys-ui/SysListUi';
import { SYS_DIALOG_LABELS, SYS_MESSAGES } from '@/config/sys-messages';
import ApprovalDecisionPopup from '@/features/approval/_shared/ApprovalDecisionPopup';
import type { ApprovalDecision } from '@/features/approval/_shared/ApprovalDecisionPopup';
import ApprovalInfoPopup from '@/features/approval/_shared/ApprovalInfoPopup';
import { requestOf } from '@/features/approval/_shared/approval-target';
import { useApprovalDetail } from '@/features/approval/_shared/use-approval';
import { CollapsibleBlock } from '@/features/trade/_shared/ApplicationFields';
import { useStepBlocks } from '@/features/trade/_shared/use-step-blocks';
import { useNotify } from '@/hooks/use-notify';
import { useSysDialogs } from '@/hooks/use-sys-dialogs';
import type { AuctionItem } from '@/api/auction/auction-api';
import { approverStepOf } from '@/api/common/approval-api';
import { errorMessage, formatSysDateTime } from '@/utils/system-utils';
import {
  AUCTION_APPROVAL_STATUS,
  STEP_STATUS,
  auctionNoText,
  codeText,
  depositAmountOf,
  moneyText,
  noticeTypeText,
} from '../_shared/auction-constants';
import { AUCTION_MESSAGES } from '../_shared/auction-messages';
import { AuctionFileList } from '../_shared/AuctionFiles';
import AuctionPopup from '../_shared/AuctionPopup';
import { InfoField, InfoRow, InfoSection, InfoTable } from '../_shared/InfoTable';
import RichContent from '../_shared/RichContent';
import { AUCTION_STEP_TITLES } from './auction-form';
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
  const approved = auction?.pbancSttsCd === 'AP';
  const blocks = useStepBlocks(approved ? 1 : 0);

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
    <AuctionPopup
      title="Auction Registration Detail"
      onCancel={onClose}
      cancelText={SYS_DIALOG_LABELS.close}
      onSubmit={canWrite && auction ? () => onEdit(auctnNo) : undefined}
      submitText="Edit"
      submitDisabled={!auction?.editable && !auction?.postingEditable}
      leftActions={
        canWrite &&
        auction?.deletable && (
          <SysButton look="danger" loading={deleteAuctions.isPending} onClick={handleDelete}>
            Delete
          </SysButton>
        )
      }
    >
      <LoadingSpinner spinning={isFetching && !auction}>
        {!auction ? (
          <div className={styles.notice}>{isError ? AUCTION_MESSAGES.loadFailed : null}</div>
        ) : (
          <div className={styles.stack}>
            <AuctionSummaryCard auction={auction} />
            <AuctionStepCards
              auction={auction}
              phases={['completed', approved ? 'current' : 'next']}
              onSelect={blocks.goTo}
            />
            <CollapsibleBlock
              phase="completed"
              number={1}
              title={AUCTION_STEP_TITLES[0]}
              open={blocks.isOpen(0)}
              onToggle={() => blocks.toggle(0)}
              blockRef={blocks.keepRef(0)}
              action={
                canWrite && (
                  <ActionButton
                    intent="quaternary"
                    appearance="filled"
                    disabled={!actions.includes('REQUEST')}
                    onClick={() => setSubPopup('request')}
                  >
                    Request Approval
                  </ActionButton>
                )
              }
            >
              <AuctionDetailBody auction={auction} />
              {auction.atrzHstryId && (
                <ApprovalSection
                  auction={auction}
                  atrzHstryId={auction.atrzHstryId}
                  actions={
                    <>
                      <SysButton onClick={() => setSubPopup('info')}>
                        Approval Information
                      </SysButton>
                      {actions.includes('REJECT') && (
                        <SysButton look="danger" onClick={() => setSubPopup('reject')}>
                          Reject
                        </SysButton>
                      )}
                      {actions.includes('APPROVE') && (
                        <SysButton look="primary" onClick={() => setSubPopup('approve')}>
                          Approve
                        </SysButton>
                      )}
                    </>
                  }
                />
              )}
            </CollapsibleBlock>
            <CollapsibleBlock
              phase={approved ? 'current' : 'disabled'}
              number={2}
              title={AUCTION_STEP_TITLES[1]}
              open={blocks.isOpen(1)}
              disabled={!approved}
              onToggle={() => blocks.toggle(1)}
              blockRef={blocks.keepRef(1)}
            >
              <InfoSection number={1} title="Pre-display Check">
                <InfoTable>
                  <InfoRow>
                    <InfoField label="Portal Posting">
                      {codeText(STEP_STATUS, auction.prtlPstgCnfmYn ?? 'N')}
                    </InfoField>
                  </InfoRow>
                  <InfoRow>
                    <InfoField label="Auction Documents">
                      {codeText(STEP_STATUS, auction.auctnDcmntCnfmYn ?? 'N')}
                    </InfoField>
                  </InfoRow>
                </InfoTable>
              </InfoSection>
              <InfoSection number={2} title="Display">
                <InfoTable>
                  <InfoRow>
                    <InfoField label="Display">{auction.expsrYn ?? 'N'}</InfoField>
                  </InfoRow>
                </InfoTable>
              </InfoSection>
            </CollapsibleBlock>
          </div>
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
    </AuctionPopup>
  );
}

/** Read-only sections 1 to 5 in the order of the register form. */
function AuctionDetailBody({ auction }: { auction: AuctionItem }) {
  const currency = auction.crncCd ?? 'VND';
  const deposit = depositAmountOf(auction.lowstBidPrc, auction.granteAmtRt);
  const { data: collaterals } = useAuctionCollaterals(auction.bndCd ?? null);
  const collateral = collaterals?.find((c) => c.cltrAstCd === auction.cltrAstCd);
  return (
    <>
      <InfoSection number={1} title="Basic Information">
        <InfoTable>
          <InfoRow>
            <InfoField label="Type" width={510}>
              {[noticeTypeText(auction), auction.prntAuctnNo].filter(Boolean).join(' ')}
            </InfoField>
            <InfoField label="Auction Name">{auction.auctnNm}</InfoField>
          </InfoRow>
          {auction.itrpRsn && (
            <InfoRow>
              <InfoField label="Suspension Reason">{auction.itrpRsn}</InfoField>
            </InfoRow>
          )}
        </InfoTable>
      </InfoSection>

      <InfoSection number={2} title="Auction Information">
        <InfoTable>
          <InfoRow>
            <InfoField label="Auction Staff in Charge">{auction.picNm || '-'}</InfoField>
          </InfoRow>
          <InfoRow>
            <InfoField label="Collateral Code">{auction.cltrAstCd || '-'}</InfoField>
          </InfoRow>
          <InfoRow>
            <InfoField label="Collateral (VN)">{auction.cltrAstNm || '-'}</InfoField>
          </InfoRow>
          <InfoRow>
            <InfoField label="Collateral (EN)">{collateral?.cltrAstEngNm || '-'}</InfoField>
          </InfoRow>
        </InfoTable>
      </InfoSection>

      <InfoSection number={3} title="Amount, Bid Conditions">
        <InfoTable>
          <InfoRow>
            <InfoField label="Starting Price">{moneyText(auction.lowstBidPrc, currency)}</InfoField>
            <InfoField label="Deposit Rate (%)">{auction.granteAmtRt ?? '-'}</InfoField>
            <InfoField label="Deposit Amount">{moneyText(deposit, currency)}</InfoField>
          </InfoRow>
          <InfoRow>
            <InfoField label="Participation Fee">
              {moneyText(auction.ptcpFeeAmt, currency)}
            </InfoField>
          </InfoRow>
          <InfoRow>
            <InfoField label="Bid Increment">
              {moneyText(auction.lowstBidUntprc, currency)}
            </InfoField>
          </InfoRow>
        </InfoTable>
      </InfoSection>

      <InfoSection number={4} title="Auction Schedule">
        <InfoTable>
          <InfoRow>
            <InfoField label="Notice Start">
              {formatSysDateTime(auction.pbancBgngDt ?? auction.pbancBgngDate)}
            </InfoField>
            <InfoField label="Application Deadline">
              {formatSysDateTime(auction.aplyEndDt)}
            </InfoField>
          </InfoRow>
          <InfoRow>
            <InfoField label="Auction Start">{formatSysDateTime(auction.auctnBgngDt)}</InfoField>
            <InfoField label="Auction End">{formatSysDateTime(auction.auctnEndDt)}</InfoField>
          </InfoRow>
        </InfoTable>
      </InfoSection>

      <InfoSection number={5} title="Additional Information">
        <InfoTable>
          <InfoRow>
            <InfoField label="Register Thumbnail">
              {auction.thumbnailFiles?.length ? (
                <AuctionFileList files={auction.thumbnailFiles} />
              ) : (
                auction.infoRlsUrlAddr || '-'
              )}
            </InfoField>
          </InfoRow>
          <InfoRow>
            <InfoField label="Auction Rules, Notice">
              <AuctionFileList files={auction.documentFiles} />
            </InfoField>
          </InfoRow>
          <InfoRow>
            <InfoField label="Details">
              <RichContent content={auction.infoRlsCn} />
            </InfoField>
          </InfoRow>
        </InfoTable>
      </InfoSection>
    </>
  );
}

/** Section 6: the last approval session of the notice. */
function ApprovalSection({
  auction,
  atrzHstryId,
  actions,
}: {
  auction: AuctionItem;
  atrzHstryId: string;
  actions: ReactNode;
}) {
  const { data: session } = useApprovalDetail(atrzHstryId);
  const steps = session?.steps ?? [];
  const approver = session && steps.find((s) => s.stpNo === approverStepOf(session.atrzProcCd));
  const rejected = steps.find((s) => s.status === 'REJECTED');
  const rows = [
    ['Approval No.', session?.atrzNo],
    ['Approval Round', session?.atrzRound && `Round ${session.atrzRound}`],
    ['Request Date', formatSysDateTime(requestOf(session)?.at, { dateOnly: true })],
    ['Approver', approver?.empNm || auction.approverEmpNo],
    ['Approval Status', codeText(AUCTION_APPROVAL_STATUS, auction.pbancSttsCd)],
    ...(session?.atrzCmptnDt
      ? [['Result Date', formatSysDateTime(session.atrzCmptnDt, { dateOnly: true })]]
      : []),
    ...(rejected ? [['Rejection Reason', rejected.comment]] : []),
  ];
  return (
    <InfoSection number={6} title="Approval" actions={actions}>
      <InfoTable>
        {rows.map(([label, value]) => (
          <InfoRow key={label}>
            <InfoField label={String(label)}>{value || '-'}</InfoField>
          </InfoRow>
        ))}
      </InfoTable>
    </InfoSection>
  );
}
