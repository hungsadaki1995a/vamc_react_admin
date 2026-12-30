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
import { SYS_DIALOG_LABELS } from '@/config/sys-messages';
import type { AuctionItem, LiveAuctionAction } from '@/api/auction/auction-api';
import { errorMessage, formatSysDateTime } from '@/utils/system-utils';
import { AuctionSummary, CodeBadge } from '../_shared/AuctionParts';
import { StepCards } from '../_shared/StepCards';
import {
  AUCTION_PHASE_LABELS,
  AUCTION_RESULT,
  AUCTION_STATUS,
  STEP_STATUS,
  auctionResultOf,
  auctionStatusOf,
  auctionTargetText,
  isAuctionEnded,
  isLiveStatus,
  moneyText,
} from '../_shared/auction-constants';
import { AUCTION_MESSAGES } from '../_shared/auction-messages';
import AuctionDocumentPopup from './AuctionDocumentPopup';
import AuctionFollowUpStep from './AuctionFollowUpStep';
import AuctionHistoryPopup from './AuctionHistoryPopup';
import LiveBidStatusPopup from './LiveBidStatusPopup';
import LiveParticipants from './LiveParticipants';
import { toFollowUpForm, toFollowUpRequest, validateFollowUp } from './follow-up-form';
import type { FollowUpErrors, FollowUpForm } from './follow-up-form';
import { currentStepOf, isRoomOpened } from './live-auction-form';
import {
  useAuctionFollowUp,
  useCloseLiveAuction,
  useCompleteAuction,
  useLiveAuction,
  useOpenAuctionMinutes,
  useSaveFollowUp,
  useStartLiveAuction,
} from './use-live-auctions';
import type { AuctionDocumentKind } from './use-live-auctions';
import styles from '../_shared/auction.module.scss';

// Live Auction Management Detail popup (VPA060503P01): four steps, the current one expanded, and the session controls
// the server offers (`availableActions`: START, CLOSE, RECORD, CERTIFICATE). [Suspend Auction] is in Live Bid Status,
// [Forced Removal] / [Re-entry] / [Resend Bidding Room Password] in the participant list. [Edit] opens the input of
// step 4, Auction Follow-up, until the auction is completed.

type SubPopup = 'monitor' | 'history' | AuctionDocumentKind | null;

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
  const { alert, confirm } = useSysDialogs();
  const { auctnNo } = auction;
  const { data: summary, isFetching, isError } = useLiveAuction(auctnNo);
  const startLiveAuction = useStartLiveAuction();
  const closeLiveAuction = useCloseLiveAuction();
  const openMinutes = useOpenAuctionMinutes();
  const [subPopup, setSubPopup] = useState<SubPopup>(null);
  /** Expanded step blocks; null = the current step of the auction. */
  const [steps, setSteps] = useState<number[] | null>(null);
  /** Input of the Auction Follow-up step; null = view mode. */
  const [form, setForm] = useState<FollowUpForm | null>(null);
  const [errors, setErrors] = useState<FollowUpErrors>({});

  const ended = isAuctionEnded(summary?.auctnSttsCd);
  const followUpQuery = useAuctionFollowUp(auctnNo, ended);
  const followUp = followUpQuery.data;
  const saveFollowUp = useSaveFollowUp(auctnNo);
  const completeAuction = useCompleteAuction(auctnNo);

  const expanded = steps ?? [summary ? currentStepOf(summary) : 0];
  const toggleStep = (index: number) =>
    setSteps(expanded.includes(index) ? expanded.filter((i) => i !== index) : [...expanded, index]);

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

  const closeForm = () => {
    setErrors({});
    setForm(null);
  };

  const showFollowUp = () => setSteps(expanded.includes(3) ? expanded : [...expanded, 3]);

  const startEdit = () => {
    if (!followUp) return;
    setErrors({});
    showFollowUp();
    setForm(toFollowUpForm(followUp));
  };

  /** The validated request, or null after showing the field errors. */
  const readForm = () => {
    if (!form || !followUp) return null;
    const invalid = validateFollowUp(form, followUp.won);
    setErrors(invalid);
    if (Object.keys(invalid).length) {
      showFollowUp();
      return null;
    }
    return toFollowUpRequest(form, followUp.won);
  };

  const handleSave = async () => {
    const request = readForm();
    if (!request) return;
    try {
      await saveFollowUp.mutateAsync(request);
      toast.success(AUCTION_MESSAGES.followUpSaved);
      closeForm();
    } catch (error) {
      alert(errorMessage(error));
    }
  };

  const handleComplete = () => {
    const request = readForm();
    if (!request) return;
    confirm({
      content: AUCTION_MESSAGES.confirmComplete,
      okText: 'Complete Auction',
      cancelText: SYS_DIALOG_LABELS.cancel,
      onOk: async () => {
        try {
          await completeAuction.mutateAsync(request);
          toast.success(AUCTION_MESSAGES.completed);
          closeForm();
        } catch (error) {
          alert(errorMessage(error));
        }
      },
    });
  };

  const done = (completed: boolean) => (
    <CodeBadge specs={STEP_STATUS} code={completed ? 'Y' : 'N'} />
  );

  return (
    <SysFormModal
      open
      title="Live Auction Management Detail"
      width={1100}
      onCancel={form ? closeForm : onClose}
      onSubmit={form ? () => void handleSave() : undefined}
      submitText="Save"
      submitting={saveFollowUp.isPending}
      leftActions={<SysButton onClick={() => setSubPopup('history')}>View History</SysButton>}
      extraActions={
        canWrite &&
        !form && (
          <>
            {followUp?.editable && (
              <SysButton look="outline" onClick={startEdit}>
                Edit
              </SysButton>
            )}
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
                  value: <CodeBadge specs={AUCTION_STATUS} code={auctionStatusOf(summary)} />,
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

            <StepCards
              expanded={expanded}
              onToggle={toggleStep}
              steps={[
                {
                  title: 'Awaiting Auction',
                  items: [{ label: 'Bidding Room Open', value: done(isRoomOpened(summary)) }],
                },
                {
                  title: 'Auction in Progress',
                  items: [{ label: 'Bid', value: done(ended && Boolean(summary.actlBgngDt)) }],
                },
                { title: 'Auction Result', items: [{ label: 'Result', value: done(ended) }] },
                {
                  title: 'Auction Follow-up',
                  items: [
                    {
                      label: 'Minutes Signature',
                      value:
                        ended && followUp && !followUp.won
                          ? '-'
                          : done(Boolean(followUp?.sgndCpySttsCd)),
                    },
                    { label: 'Auction Completed', value: done(Boolean(summary.cmptnDt)) },
                  ],
                },
              ]}
            />

            {expanded.includes(0) && (
              <SysFormSection title="Bidding Room">
                <SysFieldGrid columns={2} labelWidth={170}>
                  <SysField label="Auction Start">
                    {formatSysDateTime(summary.auctnBgngDt)}
                  </SysField>
                  <SysField label="Auction End">{formatSysDateTime(summary.auctnEndDt)}</SysField>
                  <SysField label="Actual Start">
                    {formatSysDateTime(summary.actlBgngDt, { withSeconds: true })}
                  </SysField>
                  <SysField label="Actual End">
                    {formatSysDateTime(summary.actlEndDt, { withSeconds: true })}
                  </SysField>
                  <SysField label="Participation Confirmed">
                    {summary.registeredCount ?? 0}
                  </SysField>
                  <SysField label="Auction Round">{summary.auctnCycl ?? '-'}</SysField>
                </SysFieldGrid>
              </SysFormSection>
            )}

            {/* [Live Bid Status] stays available when the step is collapsed. */}
            <SysFormSection
              title="Live Status"
              actions={
                <SysButton onClick={() => setSubPopup('monitor')}>Live Bid Status</SysButton>
              }
            >
              {expanded.includes(1) && (
                <SysFieldGrid columns={2} labelWidth={170}>
                  <SysField label="Starting Price">
                    {moneyText(summary.lowstBidPrc, currency)}
                  </SysField>
                  <SysField label="Current Highest Bid">
                    {moneyText(summary.currentHighestBid, currency)}
                  </SysField>
                  <SysField label="Bids">
                    {(summary.totalBids ?? 0).toLocaleString('en-US')}
                  </SysField>
                  <SysField label="Participants">
                    Bidding {summary.participatingCount ?? 0} / Participation Confirmed{' '}
                    {summary.registeredCount ?? 0}
                  </SysField>
                </SysFieldGrid>
              )}
            </SysFormSection>

            {/* Attendance and password before the start, removal and re-entry during the auction. */}
            {(expanded.includes(0) || expanded.includes(1)) && (
              <LiveParticipants
                auctnNo={auctnNo}
                auctnSttsCd={summary.auctnSttsCd}
                canWrite={canWrite}
                canResendPassword={can('RESEND_ROOM_PASSWORD')}
              />
            )}

            {expanded.includes(2) && (
              <SysFormSection
                title="Auction Result"
                actions={
                  <div className={styles.rowActions}>
                    {can('RECORD') && (
                      <SysButton onClick={() => setSubPopup('record')}>
                        View Auction Record
                      </SysButton>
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
            )}

            {expanded.includes(3) &&
              (followUp ? (
                <AuctionFollowUpStep
                  followUp={followUp}
                  form={form}
                  errors={errors}
                  completing={completeAuction.isPending}
                  minutesLoading={openMinutes.isPending}
                  onChange={(next) => {
                    setErrors({});
                    setForm((prev) => prev && { ...prev, ...next });
                  }}
                  onComplete={handleComplete}
                  onViewMinutes={() => openMinutes.mutate(auctnNo)}
                />
              ) : (
                <div className={styles.notice}>
                  {followUpQuery.isError
                    ? errorMessage(followUpQuery.error)
                    : !ended && AUCTION_MESSAGES.followUpAfterEnd}
                </div>
              ))}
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
      {subPopup === 'history' && (
        <AuctionHistoryPopup auctnNo={auctnNo} onClose={() => setSubPopup(null)} />
      )}
      {(subPopup === 'record' || subPopup === 'certificate') && (
        <AuctionDocumentPopup kind={subPopup} auctnNo={auctnNo} onClose={() => setSubPopup(null)} />
      )}
    </SysFormModal>
  );
}
