import { useState } from 'react';
import LoadingSpinner from '@/components/common/loading/LoadingSpinner';
import {
  SysField,
  SysFieldGrid,
  SysFormModal,
  SysFormSection,
} from '@/components/common/sys-ui/SysFormUi';
import { SysButton } from '@/components/common/sys-ui/SysListUi';
import { useNotify } from '@/hooks/use-notify';
import { useSysDialogs } from '@/hooks/use-sys-dialogs';
import type { AuctionItem, LiveAuctionAction } from '@/api/auction/auction-api';
import { errorMessage, formatSysDateTime } from '@/utils/system-utils';
import { AuctionSummary, CodeBadge } from '../_shared/AuctionParts';
import {
  AUCTION_PHASE_LABELS,
  AUCTION_RESULT,
  AUCTION_STATUS,
  auctionResultOf,
  auctionStatusOf,
  auctionTargetText,
  isLiveStatus,
  isMinutesInfoOpen,
  moneyText,
} from '../_shared/auction-constants';
import { AUCTION_MESSAGES } from '../_shared/auction-messages';
import AuctionDocumentPopup from './AuctionDocumentPopup';
import LiveBidStatusPopup from './LiveBidStatusPopup';
import LiveParticipants from './LiveParticipants';
import MinutesInfoPopup from './MinutesInfoPopup';
import {
  useCloseLiveAuction,
  useLiveAuction,
  useOpenAuctionMinutes,
  useStartLiveAuction,
} from './use-live-auctions';
import type { AuctionDocumentKind } from './use-live-auctions';
import styles from '../_shared/auction.module.scss';

// Live Auction Management Detail popup (VPA060503P01): schedule, live figures, result and the session controls
// the server offers (`availableActions`: START, CLOSE, RECORD, CERTIFICATE). [Suspend Auction] is in Live Bid Status,
// [Forced Removal] / [Re-entry] in the participant list.

type SubPopup = 'monitor' | 'minutesInfo' | AuctionDocumentKind | null;

export interface LiveAuctionDetailPopupProps {
  /** Row of the board: static auction data (collateral, staff, currency). */
  auction: AuctionItem;
  canWrite: boolean;
  onClose: () => void;
}

export default function LiveAuctionDetailPopup({
  auction,
  canWrite,
  onClose,
}: LiveAuctionDetailPopupProps) {
  const { toast } = useNotify();
  const { confirm } = useSysDialogs();
  const { auctnNo } = auction;
  const { data: summary, isFetching, isError } = useLiveAuction(auctnNo);
  const startLiveAuction = useStartLiveAuction();
  const closeLiveAuction = useCloseLiveAuction();
  const openMinutes = useOpenAuctionMinutes();
  const [subPopup, setSubPopup] = useState<SubPopup>(null);

  const currency = auction.crncCd ?? 'VND';
  const can = (action: LiveAuctionAction) => Boolean(summary?.availableActions?.includes(action));

  const handleControl = (action: 'start' | 'close') =>
    confirm({
      content:
        action === 'start'
          ? AUCTION_MESSAGES.confirmStartLive(auctnNo)
          : AUCTION_MESSAGES.confirmCloseLive(auctnNo),
      okText: action === 'start' ? 'Start Auction' : 'Close Auction',
      danger: action === 'close',
      onOk: async () => {
        try {
          if (action === 'start') {
            await startLiveAuction.mutateAsync(auctnNo);
            toast.success(AUCTION_MESSAGES.started);
            return;
          }
          const { data } = await closeLiveAuction.mutateAsync(auctnNo);
          // With a highest bid the auction goes on with the award response.
          toast.success(
            data?.auctnPhsCd === 'AR' && isLiveStatus(data.auctnSttsCd)
              ? AUCTION_MESSAGES.awardResponseStarted
              : AUCTION_MESSAGES.closed,
          );
        } catch (error) {
          toast.error(errorMessage(error));
        }
      },
    });

  return (
    <SysFormModal
      open
      title="Live Auction Management Detail"
      width={1100}
      onCancel={onClose}
      extraActions={
        canWrite && (
          <>
            {can('START') && (
              <SysButton
                look="navy"
                loading={startLiveAuction.isPending}
                onClick={() => handleControl('start')}
              >
                Start Auction
              </SysButton>
            )}
            {can('CLOSE') && (
              <SysButton
                look="navy"
                loading={closeLiveAuction.isPending}
                onClick={() => handleControl('close')}
              >
                Close Auction
              </SysButton>
            )}
          </>
        )
      }
    >
      <LoadingSpinner spinning={isFetching && !summary}>
        {!summary ? (
          <div className={styles.notice}>{isError ? AUCTION_MESSAGES.loadFailed : null}</div>
        ) : (
          <>
            <AuctionSummary
              items={[
                {
                  label: 'Auction No.',
                  value: summary.auctnNo,
                  sub: summary.ntcNo && `Notice No. ${summary.ntcNo}`,
                },
                {
                  label: 'Auction Status',
                  value: (
                    <CodeBadge specs={AUCTION_STATUS} code={auctionStatusOf(summary.auctnSttsCd)} />
                  ),
                  sub:
                    isLiveStatus(summary.auctnSttsCd) &&
                    AUCTION_PHASE_LABELS[summary.auctnPhsCd ?? ''],
                },
                {
                  label: 'Auction Name',
                  value: summary.auctnNm ?? auction.auctnNm,
                  sub: auctionTargetText(auction),
                },
                {
                  label: 'Winning Price',
                  value: moneyText(summary.scsbdAmt, currency),
                  sub: summary.winnerNm,
                },
                {
                  label: 'Auction Date',
                  value: formatSysDateTime(summary.auctnBgngDt),
                  sub: `~ ${formatSysDateTime(summary.auctnEndDt)}`,
                },
                { label: 'Staff in Charge', value: auction.picNm || '-' },
              ]}
            />

            <SysFormSection title="Bidding Room">
              <SysFieldGrid columns={2} labelWidth={170}>
                <SysField label="Auction Start">{formatSysDateTime(summary.auctnBgngDt)}</SysField>
                <SysField label="Auction End">{formatSysDateTime(summary.auctnEndDt)}</SysField>
                <SysField label="Actual Start">
                  {formatSysDateTime(summary.actlBgngDt, { withSeconds: true })}
                </SysField>
                <SysField label="Actual End">
                  {formatSysDateTime(summary.actlEndDt, { withSeconds: true })}
                </SysField>
                <SysField label="Participation Confirmed">{summary.registeredCount ?? 0}</SysField>
                <SysField label="Auction Round">{summary.auctnCycl ?? '-'}</SysField>
              </SysFieldGrid>
            </SysFormSection>

            <SysFormSection
              title="Live Status"
              actions={
                <SysButton onClick={() => setSubPopup('monitor')}>Live Bid Status</SysButton>
              }
            >
              <SysFieldGrid columns={2} labelWidth={170}>
                <SysField label="Starting Price">
                  {moneyText(summary.lowstBidPrc, currency)}
                </SysField>
                <SysField label="Current Highest Bid">
                  {moneyText(summary.currentHighestBid, currency)}
                </SysField>
                <SysField label="Bids">{(summary.totalBids ?? 0).toLocaleString('en-US')}</SysField>
                <SysField label="Participants">
                  Bidding {summary.participatingCount ?? 0} / Participation Confirmed{' '}
                  {summary.registeredCount ?? 0}
                </SysField>
              </SysFieldGrid>
            </SysFormSection>

            <LiveParticipants
              auctnNo={auctnNo}
              auctnSttsCd={summary.auctnSttsCd}
              canWrite={canWrite}
            />

            <SysFormSection
              title="Auction Minutes Information"
              actions={
                canWrite &&
                isMinutesInfoOpen(summary.auctnSttsCd) && (
                  <SysButton onClick={() => setSubPopup('minutesInfo')}>Edit</SysButton>
                )
              }
            >
              <SysFieldGrid columns={2} labelWidth={170}>
                <SysField label="Auctioneer">{summary.auctnrNm || '-'}</SysField>
                <SysField label="License No.">{summary.auctnrLcnsNo || '-'}</SysField>
                <SysField label="Auction Rules" span="full">
                  {summary.auctnRuleNo || '-'}
                </SysField>
              </SysFieldGrid>
            </SysFormSection>

            <SysFormSection
              title="Auction Result"
              actions={
                <div className={styles.rowActions}>
                  {can('RECORD') && (
                    <SysButton onClick={() => setSubPopup('record')}>View Auction Record</SysButton>
                  )}
                  {can('CERTIFICATE') && (
                    <SysButton
                      loading={openMinutes.isPending}
                      onClick={() => openMinutes.mutate(auctnNo)}
                    >
                      View Auction Minutes
                    </SysButton>
                  )}
                  {can('CERTIFICATE') && (
                    <SysButton onClick={() => setSubPopup('certificate')}>
                      Winning Bid Certificate
                    </SysButton>
                  )}
                </div>
              }
            >
              <SysFieldGrid columns={2} labelWidth={170}>
                <SysField label="Auction Result">
                  <CodeBadge specs={AUCTION_RESULT} code={auctionResultOf(summary.auctnSttsCd)} />
                  {summary.awrdMthCd === 'DR' && ' Draw'}
                </SysField>
                <SysField label="Winning Price">{moneyText(summary.scsbdAmt, currency)}</SysField>
                <SysField label="Winning Bidder">{summary.winnerNm || '-'}</SysField>
                <SysField label="Winning Bidder No.">{summary.winnerBdrNo || '-'}</SysField>
                {auction.itrpRsn && (
                  <SysField label="Suspension Reason" span="full">
                    <span className={styles.multiline}>{auction.itrpRsn}</span>
                  </SysField>
                )}
              </SysFieldGrid>
            </SysFormSection>
          </>
        )}
      </LoadingSpinner>

      {subPopup === 'monitor' && (
        <LiveBidStatusPopup
          auctnNo={auctnNo}
          currency={currency}
          canWrite={canWrite}
          onClose={() => setSubPopup(null)}
        />
      )}
      {subPopup === 'minutesInfo' && summary && (
        <MinutesInfoPopup
          auctnNo={auctnNo}
          info={{
            auctnrNm: summary.auctnrNm,
            auctnrLcnsNo: summary.auctnrLcnsNo,
            auctnRuleNo: summary.auctnRuleNo,
          }}
          onClose={() => setSubPopup(null)}
        />
      )}
      {(subPopup === 'record' || subPopup === 'certificate') && (
        <AuctionDocumentPopup kind={subPopup} auctnNo={auctnNo} onClose={() => setSubPopup(null)} />
      )}
    </SysFormModal>
  );
}
