import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import ActionButton from '@/components/common/actions/ActionButton';
import LoadingSpinner from '@/components/common/loading/LoadingSpinner';
import { SysButton } from '@/components/common/sys-ui/SysListUi';
import { SYS_DIALOG_LABELS, SYS_MESSAGES } from '@/config/sys-messages';
import { requestOf } from '@/features/approval/_shared/approval-target';
import { useApprovalDetail } from '@/features/approval/_shared/use-approval';
import { CollapsibleBlock } from '@/features/trade/_shared/ApplicationFields';
import { useStepBlocks } from '@/features/trade/_shared/use-step-blocks';
import { useNotify } from '@/hooks/use-notify';
import { useSysDialogs } from '@/hooks/use-sys-dialogs';
import type { AuctionItem } from '@/api/auction/auction-api';
import { approverStepOf } from '@/api/common/approval-api';
import { codeLabel } from '@/lib/i18n/code-label';
import { errorMessage, formatSysDateTime } from '@/utils/system-utils';
import {
  AUCTION_APPROVAL_STATUS,
  STEP_STATUS,
  amountText,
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
import { auctionStepTitles } from './auction-form';
import AuctionApprovalRequestPopup from './AuctionApprovalRequestPopup';
import AuctionStepCards from './AuctionStepCards';
import AuctionSummaryCard from './AuctionSummaryCard';
import { useAuction, useAuctionCollaterals, useDeleteAuctions } from './use-auctions';
import styles from '../_shared/auction.module.scss';

// Auction Registration Detail popup (VPA060501P02): read-only auction, the notice approval block and the
// [Edit] / [Delete] / [Request Approval] actions the server allows (`editable`, `deletable`, `approvalActions`).
// The approver decides in Approval Management.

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
  const { t } = useTranslation();
  const { toast } = useNotify();
  const { confirm } = useSysDialogs();
  const { data: auction, isFetching, isError } = useAuction(auctnNo);
  const deleteAuctions = useDeleteAuctions();
  const [requesting, setRequesting] = useState(false);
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

  return (
    <AuctionPopup
      title={t('auction.titles.registrationDetail')}
      onCancel={onClose}
      cancelText={t('common.close')}
      onSubmit={canWrite && auction ? () => onEdit(auctnNo) : undefined}
      submitText={t('common.edit')}
      submitDisabled={!auction?.editable && !auction?.postingEditable}
      leftActions={
        canWrite &&
        auction?.deletable && (
          <SysButton look="danger" loading={deleteAuctions.isPending} onClick={handleDelete}>
            {t('common.delete')}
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
              title={auctionStepTitles()[0]}
              open={blocks.isOpen(0)}
              onToggle={() => blocks.toggle(0)}
              blockRef={blocks.keepRef(0)}
              action={
                canWrite && (
                  <ActionButton
                    intent="quaternary"
                    appearance="filled"
                    disabled={!auction.approvalActions?.includes('REQUEST')}
                    onClick={() => setRequesting(true)}
                  >
                    {t('auction.actions.requestApproval')}
                  </ActionButton>
                )
              }
            >
              <AuctionDetailBody auction={auction} />
              {auction.atrzHstryId && (
                <ApprovalSection auction={auction} atrzHstryId={auction.atrzHstryId} />
              )}
            </CollapsibleBlock>
            <CollapsibleBlock
              phase={approved ? 'current' : 'disabled'}
              number={2}
              title={auctionStepTitles()[1]}
              open={blocks.isOpen(1)}
              disabled={!approved}
              onToggle={() => blocks.toggle(1)}
              blockRef={blocks.keepRef(1)}
            >
              <InfoSection number={1} title={t('auction.sections.preDisplayCheck')}>
                <InfoTable>
                  <InfoRow>
                    <InfoField label={t('auction.fields.portalPosting')}>
                      {codeText(STEP_STATUS, auction.prtlPstgCnfmYn ?? 'N')}
                    </InfoField>
                  </InfoRow>
                  <InfoRow>
                    <InfoField label={t('auction.fields.auctionDocuments')}>
                      {codeText(STEP_STATUS, auction.auctnDcmntCnfmYn ?? 'N')}
                    </InfoField>
                  </InfoRow>
                </InfoTable>
              </InfoSection>
              <InfoSection number={2} title={t('auction.fields.display')}>
                <InfoTable>
                  <InfoRow>
                    <InfoField label={t('auction.fields.display')}>
                      {codeLabel('auction.yesNo', auction.expsrYn ?? 'N')}
                    </InfoField>
                  </InfoRow>
                </InfoTable>
              </InfoSection>
            </CollapsibleBlock>
          </div>
        )}
      </LoadingSpinner>

      {auction && requesting && (
        <AuctionApprovalRequestPopup auction={auction} onClose={() => setRequesting(false)} />
      )}
    </AuctionPopup>
  );
}

/** Read-only sections 1 to 5 in the order of the register form. */
function AuctionDetailBody({ auction }: { auction: AuctionItem }) {
  const { t } = useTranslation();
  const currency = auction.crncCd ?? 'VND';
  const deposit = depositAmountOf(auction.lowstBidPrc, auction.granteAmtRt);
  const { data: collaterals } = useAuctionCollaterals(auction.bndCd ?? null);
  const collateral = collaterals?.find((c) => c.cltrAstCd === auction.cltrAstCd);
  return (
    <>
      <InfoSection number={1} title={t('auction.sections.basicInformation')}>
        <InfoTable>
          <InfoRow>
            <InfoField label={t('auction.fields.type')} width={510}>
              {[noticeTypeText(auction), auction.prntAuctnNo].filter(Boolean).join(' ')}
            </InfoField>
            <InfoField label={t('auction.fields.auctionName')}>{auction.auctnNm}</InfoField>
          </InfoRow>
          {auction.itrpRsn && (
            <InfoRow>
              <InfoField label={t('auction.fields.suspensionReason')}>{auction.itrpRsn}</InfoField>
            </InfoRow>
          )}
        </InfoTable>
      </InfoSection>

      <InfoSection number={2} title={t('auction.sections.auctionInformation')}>
        <InfoTable>
          <InfoRow>
            <InfoField label={t('auction.fields.auctionStaff')}>{auction.picNm || '-'}</InfoField>
          </InfoRow>
          <InfoRow>
            <InfoField label={t('auction.fields.collateralCode')}>
              {auction.cltrAstCd || '-'}
            </InfoField>
          </InfoRow>
          <InfoRow>
            <InfoField label={t('auction.fields.collateralVn')}>
              {auction.cltrAstNm || '-'}
            </InfoField>
          </InfoRow>
          <InfoRow>
            <InfoField label={t('auction.fields.collateralEn')}>
              {collateral?.cltrAstEngNm || '-'}
            </InfoField>
          </InfoRow>
        </InfoTable>
      </InfoSection>

      <InfoSection number={3} title={t('auction.sections.amountConditions')}>
        <InfoTable>
          <InfoRow>
            <InfoField label={t('auction.fields.startingPrice')}>
              {moneyText(auction.lowstBidPrc, currency)}
            </InfoField>
            <InfoField label={t('auction.fields.depositRatePercent')}>
              {amountText(auction.granteAmtRt)}
            </InfoField>
            <InfoField label={t('auction.fields.depositAmount')}>
              {moneyText(deposit, currency)}
            </InfoField>
          </InfoRow>
          <InfoRow>
            <InfoField label={t('auction.fields.participationFee')}>
              {moneyText(auction.ptcpFeeAmt, currency)}
            </InfoField>
          </InfoRow>
          <InfoRow>
            <InfoField label={t('auction.fields.bidIncrement')}>
              {moneyText(auction.lowstBidUntprc, currency)}
            </InfoField>
          </InfoRow>
        </InfoTable>
      </InfoSection>

      <InfoSection number={4} title={t('auction.sections.schedule')}>
        <InfoTable>
          <InfoRow>
            <InfoField label={t('auction.fields.noticeStart')}>
              {formatSysDateTime(auction.pbancBgngDt ?? auction.pbancBgngDate)}
            </InfoField>
            <InfoField label={t('auction.fields.applicationDeadline')}>
              {formatSysDateTime(auction.aplyEndDt)}
            </InfoField>
          </InfoRow>
          <InfoRow>
            <InfoField label={t('auction.fields.auctionStart')}>
              {formatSysDateTime(auction.auctnBgngDt)}
            </InfoField>
            <InfoField label={t('auction.fields.auctionEnd')}>
              {formatSysDateTime(auction.auctnEndDt)}
            </InfoField>
          </InfoRow>
        </InfoTable>
      </InfoSection>

      <InfoSection number={5} title={t('auction.sections.additionalInformation')}>
        <InfoTable>
          <InfoRow>
            <InfoField label={t('auction.fields.thumbnail')}>
              {auction.thumbnailFiles?.length ? (
                <AuctionFileList files={auction.thumbnailFiles} />
              ) : (
                auction.infoRlsUrlAddr || '-'
              )}
            </InfoField>
          </InfoRow>
          <InfoRow>
            <InfoField label={t('auction.fields.rulesAndNotice')}>
              <AuctionFileList files={auction.documentFiles} />
            </InfoField>
          </InfoRow>
          <InfoRow>
            <InfoField label={t('auction.fields.details')}>
              <RichContent content={auction.infoRlsCn} />
            </InfoField>
          </InfoRow>
        </InfoTable>
      </InfoSection>
    </>
  );
}

/** Section 6: the last approval session of the notice, read only. */
function ApprovalSection({ auction, atrzHstryId }: { auction: AuctionItem; atrzHstryId: string }) {
  const { t } = useTranslation();
  const { data: session } = useApprovalDetail(atrzHstryId);
  const steps = session?.steps ?? [];
  const approver = session && steps.find((s) => s.stpNo === approverStepOf(session.atrzProcCd));
  const rejected = steps.find((s) => s.status === 'REJECTED');
  const rows = [
    [t('auction.fields.approvalNo'), session?.atrzNo],
    [
      t('auction.fields.approvalRound'),
      session?.atrzRound && t('auction.fields.round', { round: session.atrzRound }),
    ],
    [
      t('auction.fields.requestDate'),
      formatSysDateTime(requestOf(session)?.at, { dateOnly: true }),
    ],
    [t('auction.fields.approver'), approver?.empNm || auction.approverEmpNo],
    [t('auction.fields.approvalStatus'), codeText(AUCTION_APPROVAL_STATUS, auction.pbancSttsCd)],
    ...(session?.atrzCmptnDt
      ? [
          [
            t('auction.fields.resultDate'),
            formatSysDateTime(session.atrzCmptnDt, { dateOnly: true }),
          ],
        ]
      : []),
    ...(rejected ? [[t('auction.fields.rejectionReason'), rejected.comment]] : []),
  ];
  return (
    <InfoSection number={6} title={t('auction.fields.approval')}>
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
