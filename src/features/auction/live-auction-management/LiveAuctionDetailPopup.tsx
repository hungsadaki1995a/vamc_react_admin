import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import type { TFunction } from 'i18next';
import dayjs from 'dayjs';
import LoadingSpinner from '@/components/common/loading/LoadingSpinner';
import { SysButton } from '@/components/common/sys-ui/SysListUi';
import { useNotify } from '@/hooks/use-notify';
import { useSysDialogs } from '@/hooks/use-sys-dialogs';
import { SYS_DIALOG_LABELS } from '@/config/sys-messages';
import { CollapsibleBlock } from '@/features/trade/_shared/ApplicationFields';
import { useStepBlocks } from '@/features/trade/_shared/use-step-blocks';
import type { AuctionItem, LiveAuctionAction, LiveAuctionSummary } from '@/api/auction/auction-api';
import { errorMessage, formatSysDateTime } from '@/utils/system-utils';
import { AuctionSummary, CodeBadge } from '../_shared/AuctionParts';
import {
  AUCTION_RESULT,
  AUCTION_STATUS,
  TASK_STATUS,
  amountText,
  auctionResultOf,
  auctionStatusOf,
  codeText,
  countdownText,
  isAuctionEnded,
  isLiveStatus,
  moneyText,
  numberText,
  phaseText,
  timeText,
} from '../_shared/auction-constants';
import { AUCTION_MESSAGES } from '../_shared/auction-messages';
import AuctionPopup from '../_shared/AuctionPopup';
import { InfoField, InfoRow, InfoSection, InfoTable, ReadonlyBox } from '../_shared/InfoTable';
import { StepCards } from '../_shared/StepCards';
import { phaseOf } from '../_shared/step-phase';
import AuctionDocumentPopup from './AuctionDocumentPopup';
import AuctionFollowUpStep from './AuctionFollowUpStep';
import AuctionHistoryPopup from './AuctionHistoryPopup';
import LiveBidStatusPopup from './LiveBidStatusPopup';
import LiveParticipants from './LiveParticipants';
import { toFollowUpForm, toFollowUpRequest, validateFollowUp } from './follow-up-form';
import type { FollowUpErrors, FollowUpForm } from './follow-up-form';
import { currentStepOf, roomOpenAt, serverNowOf } from './live-auction-form';
import ResendRoomPasswordPopup from './ResendRoomPasswordPopup';
import {
  useAuctionFollowUp,
  useCloseLiveAuction,
  useCompleteAuction,
  useLiveAuction,
  useNow,
  useOpenAuctionMinutes,
  useSaveFollowUp,
  useStartLiveAuction,
} from './use-live-auctions';
import type { AuctionDocumentKind } from './use-live-auctions';
import styles from '../_shared/auction.module.scss';

// Live Auction Management Detail popup (VPA060503P01): four steps, the current one open, and the session controls
// the server offers (`availableActions`: START, CLOSE, RECORD, CERTIFICATE). [Suspend Auction] is in Live Bid Status,
// [Forced Removal] / [Re-entry] / [Resend Bidding Room Password] in the participant list. [Edit] opens the input of
// step 4, Auction Follow-up, until the auction is completed.

type SubPopup = 'monitor' | 'history' | 'resend' | AuctionDocumentKind | null;

const stepTitlesOf = (t: TFunction) => [
  codeText(AUCTION_STATUS, 'AWAITING'),
  codeText(AUCTION_STATUS, 'IN_PROGRESS'),
  t('auction.fields.auctionResult'),
  t('auction.sections.followUp'),
];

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
  const { t } = useTranslation();
  const { toast } = useNotify();
  const { alert, confirm } = useSysDialogs();
  const { auctnNo } = auction;
  const { data: summary, isFetching, isError, dataUpdatedAt } = useLiveAuction(auctnNo);
  const startLiveAuction = useStartLiveAuction();
  const closeLiveAuction = useCloseLiveAuction();
  const openMinutes = useOpenAuctionMinutes();
  const [subPopup, setSubPopup] = useState<SubPopup>(null);
  /** Input of the Auction Follow-up step; null = view mode. */
  const [form, setForm] = useState<FollowUpForm | null>(null);
  const [errors, setErrors] = useState<FollowUpErrors>({});

  const ended = isAuctionEnded(summary?.auctnSttsCd);
  const followUpQuery = useAuctionFollowUp(auctnNo, ended);
  const followUp = followUpQuery.data;
  const saveFollowUp = useSaveFollowUp(auctnNo);
  const completeAuction = useCompleteAuction(auctnNo);

  const current = summary ? currentStepOf(summary) : 0;
  const blocks = useStepBlocks(current);

  const currency = auction.crncCd ?? 'VND';
  const can = (action: LiveAuctionAction) => Boolean(summary?.availableActions?.includes(action));

  const handleControl = (action: 'start' | 'close') =>
    confirm({
      content:
        action === 'start'
          ? AUCTION_MESSAGES.confirmStartLive(auctnNo)
          : AUCTION_MESSAGES.confirmCloseLive(auctnNo),
      okText:
        action === 'start' ? t('auction.actions.startAuction') : t('auction.actions.closeAuction'),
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

  const startEdit = () => {
    if (!followUp) return;
    setErrors({});
    blocks.goTo(3);
    setForm(toFollowUpForm(followUp));
  };

  /** The validated request, or null after showing the field errors. */
  const readForm = () => {
    if (!form || !followUp) return null;
    const invalid = validateFollowUp(form, followUp.won);
    setErrors(invalid);
    if (Object.keys(invalid).length) {
      blocks.goTo(3);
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
      okText: t('auction.actions.completeAuction'),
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

  /** Step cards mark the finished items only. */
  const done = (completed: boolean) =>
    completed ? <CodeBadge specs={TASK_STATUS} code="Y" /> : null;
  const phase = (index: number) =>
    index === 3 && summary?.cmptnDt ? 'completed' : phaseOf(index, current);
  const stepTitles = stepTitlesOf(t);
  /** Props shared by the four step blocks. */
  const block = (index: number) => ({
    number: index + 1,
    title: stepTitles[index],
    phase: phase(index),
    open: blocks.isOpen(index),
    disabled: index > current,
    onToggle: () => blocks.toggle(index),
    blockRef: blocks.keepRef(index),
  });
  const canEdit = canWrite && Boolean(followUp?.editable);
  const won = auctionResultOf(summary?.auctnSttsCd) === 'WON';
  const drawn = summary?.awrdMthCd === 'DR';
  const phaseLabel = isLiveStatus(summary?.auctnSttsCd)
    ? phaseText(summary?.auctnPhsCd)
    : undefined;

  return (
    <AuctionPopup
      title={t('auction.titles.liveDetail')}
      headingActions={
        <SysButton onClick={() => setSubPopup('history')}>
          {t('auction.actions.viewHistory')}
        </SysButton>
      }
      onCancel={form ? closeForm : onClose}
      cancelText={form ? t('common.cancel') : t('common.close')}
      onSubmit={form ? () => void handleSave() : canEdit ? startEdit : undefined}
      submitText={form ? t('common.save') : t('common.edit')}
      submitting={saveFollowUp.isPending}
      extraActions={
        canWrite &&
        !form && (
          <>
            {can('START') && (
              <SysButton
                look="navy"
                loading={startLiveAuction.isPending}
                onClick={() => handleControl('start')}
              >
                {t('auction.actions.startAuction')}
              </SysButton>
            )}
            {can('CLOSE') && (
              <SysButton
                look="navy"
                loading={closeLiveAuction.isPending}
                onClick={() => handleControl('close')}
              >
                {t('auction.actions.closeAuction')}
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
          <div className={styles.stack}>
            <AuctionSummary
              items={[
                {
                  label: t('auction.fields.auctionNo'),
                  value: summary.auctnNo,
                  badge: <CodeBadge specs={AUCTION_STATUS} code={auctionStatusOf(summary)} />,
                  sub: phaseLabel ? (
                    <>
                      {phaseLabel}
                      <br />
                      <PhaseTimeLeft summary={summary} receivedAt={dataUpdatedAt} />
                    </>
                  ) : (
                    t('auction.live.ends', { time: timeText(summary.auctnEndDt) })
                  ),
                },
                {
                  label: t('auction.fields.auctionName'),
                  value: summary.auctnNm ?? auction.auctnNm,
                },
                {
                  label: t('auction.fields.winningPrice'),
                  value: moneyText(summary.scsbdAmt, currency),
                  sub:
                    summary.winnerNm && t('auction.live.winningBidder', { name: summary.winnerNm }),
                },
                {
                  label: t('auction.fields.auctionDate'),
                  value: formatSysDateTime(summary.auctnBgngDt),
                },
                { label: t('auction.fields.staffInCharge'), value: auction.picNm || '-' },
              ]}
            />

            <StepCards
              onSelect={blocks.goTo}
              steps={[
                [
                  { label: t('auction.fields.roomOpen'), value: null },
                  {
                    label: t('auction.fields.present'),
                    // `presentCount` counts everyone who entered the room, also after they left.
                    value: done(current > 0 && (summary.presentCount ?? 0) > 0),
                  },
                ],
                [
                  {
                    label: t('auction.fields.bid'),
                    value: done(current > 1 && Boolean(summary.actlBgngDt)),
                  },
                ],
                // Only the highest bidder of a regular auction answers.
                [
                  {
                    label: t('auction.fields.awardResponse'),
                    value: ended && (!won || drawn) ? '-' : done(won),
                  },
                ],
                [
                  {
                    label: t('auction.fields.minutesSignature'),
                    value: ended && !won ? '-' : done(Boolean(followUp?.sgndCpySttsCd)),
                  },
                ],
              ].map((items, index) => ({
                title: stepTitles[index],
                phase: phase(index),
                disabled: index > current,
                items,
              }))}
            />

            <CollapsibleBlock {...block(0)}>
              <InfoSection number={1} title={t('auction.sections.biddingRoom')}>
                <InfoTable>
                  <InfoRow>
                    <InfoField label={t('auction.fields.noticeStart')} look="box">
                      {formatSysDateTime(auction.pbancBgngDt ?? auction.pbancBgngDate)}
                    </InfoField>
                    <InfoField label={t('auction.fields.applicationDeadline')} look="box">
                      {formatSysDateTime(auction.aplyEndDt)}
                    </InfoField>
                  </InfoRow>
                  <InfoRow>
                    <InfoField label={t('auction.fields.roomOpen')} look="box">
                      {formatSysDateTime(roomOpenAt(summary.auctnBgngDt))}
                    </InfoField>
                    <InfoField label={t('auction.fields.auctionStart')} look="box">
                      {formatSysDateTime(summary.auctnBgngDt)}
                    </InfoField>
                    <InfoField label={t('auction.fields.auctionEnd')} look="box">
                      {formatSysDateTime(summary.auctnEndDt)}
                    </InfoField>
                  </InfoRow>
                </InfoTable>
              </InfoSection>
              <InfoSection
                number={2}
                title={t('auction.fields.present')}
                actions={
                  canWrite && (
                    <SysButton
                      disabled={current !== 0 || !can('RESEND_ROOM_PASSWORD')}
                      onClick={() => setSubPopup('resend')}
                    >
                      {t('auction.actions.resendPassword')}
                    </SysButton>
                  )
                }
              >
                <InfoTable>
                  <InfoRow>
                    <InfoField label={t('auction.fields.confirmedBidders')}>
                      {summary.registeredCount ?? 0}
                    </InfoField>
                  </InfoRow>
                  <InfoRow>
                    <InfoField label={t('auction.fields.present')}>
                      {summary.presentCount ?? 0}
                    </InfoField>
                  </InfoRow>
                </InfoTable>
              </InfoSection>
            </CollapsibleBlock>

            <CollapsibleBlock
              {...block(1)}
              action={
                <SysButton onClick={() => setSubPopup('monitor')}>
                  {t('auction.titles.liveBidStatus')}
                </SysButton>
              }
            >
              <InfoSection number={1} title={t('auction.sections.liveStatus')}>
                <InfoTable>
                  <InfoRow>
                    <InfoField label={t('auction.fields.currentHighestBid')}>
                      {moneyText(summary.currentHighestBid, currency)}
                    </InfoField>
                  </InfoRow>
                  <InfoRow>
                    <InfoField label={t('auction.fields.bidCount')}>
                      {numberText(summary.totalBids ?? 0)}
                    </InfoField>
                  </InfoRow>
                  <InfoRow>
                    <InfoField label={t('auction.fields.participants')}>
                      {t('auction.live.participants', {
                        present: numberText(summary.presentCount ?? 0),
                        confirmed: numberText(summary.registeredCount ?? 0),
                      })}
                    </InfoField>
                  </InfoRow>
                  <InfoRow>
                    <InfoField label={t('auction.fields.auctionEnd')}>
                      {timeText(summary.auctnEndDt)}
                    </InfoField>
                  </InfoRow>
                </InfoTable>
              </InfoSection>
              <LiveParticipants
                summary={summary}
                canWrite={canWrite}
                canResendPassword={can('RESEND_ROOM_PASSWORD')}
              />
            </CollapsibleBlock>

            <CollapsibleBlock {...block(2)}>
              <InfoSection
                number={1}
                title={t('auction.fields.auctionResult')}
                actions={
                  <>
                    {can('RECORD') && (
                      <SysButton onClick={() => setSubPopup('record')}>
                        {t('auction.actions.viewRecord')}
                      </SysButton>
                    )}
                    {can('CERTIFICATE') && (
                      <>
                        <SysButton onClick={() => setSubPopup('certificate')}>
                          {t('auction.titles.winningCertificate')}
                        </SysButton>
                        <SysButton
                          loading={openMinutes.isPending}
                          onClick={() => openMinutes.mutate(auctnNo)}
                        >
                          {t('auction.actions.viewMinutes')}
                        </SysButton>
                      </>
                    )}
                  </>
                }
              >
                <InfoTable>
                  <InfoRow>
                    <InfoField label={t('auction.fields.auctionResult')} look="control">
                      <div className={styles.inline}>
                        <ReadonlyBox width={102}>
                          {codeText(AUCTION_RESULT, auctionResultOf(summary.auctnSttsCd))}
                        </ReadonlyBox>
                        <ReadonlyBox>
                          {ended ? formatSysDateTime(summary.actlEndDt) : '-'}
                          {ended && drawn && ` ${t('auction.live.draw')}`}
                        </ReadonlyBox>
                      </div>
                    </InfoField>
                  </InfoRow>
                  {won && (
                    <InfoRow>
                      <InfoField label={t('auction.fields.winningBidder')} look="box">
                        {summary.winnerNm || '-'}
                      </InfoField>
                      <InfoField label={t('auction.fields.winningPrice')} look="box">
                        {amountText(summary.scsbdAmt)}
                      </InfoField>
                    </InfoRow>
                  )}
                  {auction.itrpRsn && (
                    <InfoRow>
                      <InfoField label={t('auction.fields.suspensionReason')}>
                        {auction.itrpRsn}
                      </InfoField>
                    </InfoRow>
                  )}
                </InfoTable>
              </InfoSection>
              {(!ended || (won && !drawn)) && (
                <AwardResponse summary={summary} receivedAt={dataUpdatedAt} currency={currency} />
              )}
            </CollapsibleBlock>

            <CollapsibleBlock {...block(3)}>
              {followUp ? (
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
                followUpQuery.isError && (
                  <div className={styles.notice}>{errorMessage(followUpQuery.error)}</div>
                )
              )}
            </CollapsibleBlock>
          </div>
        )}
      </LoadingSpinner>

      {subPopup === 'monitor' && (
        <LiveBidStatusPopup
          auctnNo={auctnNo}
          canWrite={canWrite}
          onClose={() => setSubPopup(null)}
        />
      )}
      {subPopup === 'history' && (
        <AuctionHistoryPopup auctnNo={auctnNo} onClose={() => setSubPopup(null)} />
      )}
      {subPopup === 'resend' && (
        <ResendRoomPasswordPopup
          auctnNo={auctnNo}
          auctnSttsCd={summary?.auctnSttsCd}
          onClose={() => setSubPopup(null)}
        />
      )}
      {(subPopup === 'record' || subPopup === 'certificate') && (
        <AuctionDocumentPopup kind={subPopup} auctnNo={auctnNo} onClose={() => setSubPopup(null)} />
      )}
    </AuctionPopup>
  );
}

/** "Time Left mm:ss" of the award response or the resumed bidding. */
function PhaseTimeLeft({
  summary,
  receivedAt,
}: {
  summary: LiveAuctionSummary;
  receivedAt: number;
}) {
  const { t } = useTranslation();
  const now = useNow();
  if (!summary.phsEndDt) return <>{t('auction.live.timeLeft', { time: '-' })}</>;
  const remaining = dayjs(summary.phsEndDt).valueOf() - serverNowOf(summary, receivedAt, now);
  return <>{t('auction.live.timeLeft', { time: countdownText(remaining) })}</>;
}

/** Answer of the highest bidder; no answer in time counts as a confirmation. */
function AwardResponse({
  summary,
  receivedAt,
  currency,
}: {
  summary: LiveAuctionSummary;
  receivedAt: number;
  currency: string;
}) {
  const { t } = useTranslation();
  const resumed = summary.auctnPhsCd === 'RB' && isLiveStatus(summary.auctnSttsCd);
  const answeredAt = summary.awrdRspnDt ? ` (${formatSysDateTime(summary.awrdRspnDt)})` : '';
  return (
    <InfoSection number={2} title={t('auction.fields.awardResponse')}>
      <InfoTable>
        <InfoRow>
          <InfoField label={t('auction.fields.awardResponse')}>
            {isAuctionEnded(summary.auctnSttsCd) ? (
              `${t(summary.awrdRspnCd === 'NR' ? 'auction.live.confirmedAutomatically' : 'auction.live.confirmed')}${answeredAt}`
            ) : resumed ? (
              `${t('auction.live.declined')}${answeredAt}`
            ) : (
              <>
                {t('auction.live.awaitingResponse')} (
                <PhaseTimeLeft summary={summary} receivedAt={receivedAt} />)
              </>
            )}
          </InfoField>
        </InfoRow>
        {resumed && (
          <InfoRow>
            <InfoField label={t('auction.fields.resumed')}>
              {t('auction.live.resumption', {
                price: moneyText(summary.nextHighestPrice, currency),
                time: timeText(summary.phsEndDt),
              })}
            </InfoField>
          </InfoRow>
        )}
      </InfoTable>
    </InfoSection>
  );
}
