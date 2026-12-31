import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import type { TFunction } from 'i18next';
import dayjs from 'dayjs';
import ActionButton from '@/components/common/actions/ActionButton';
import LoadingSpinner from '@/components/common/loading/LoadingSpinner';
import { SysButton } from '@/components/common/sys-ui/SysListUi';
import AppCheckbox from '@/components/inputs/AppCheckbox';
import AppDatePicker from '@/components/inputs/AppDatePicker';
import AppRadio from '@/components/inputs/AppRadio';
import { SYS_DATE_FORMAT } from '@/config/sys-constants';
import { SYS_DIALOG_LABELS, SYS_MESSAGES } from '@/config/sys-messages';
import { useNotify } from '@/hooks/use-notify';
import { useSysDialogs } from '@/hooks/use-sys-dialogs';
import { CollapsibleBlock } from '@/features/trade/_shared/ApplicationFields';
import { useStepBlocks } from '@/features/trade/_shared/use-step-blocks';
import type {
  BidderAction,
  BidderItem,
  DepositChangeReasonType,
  DepositProcessing,
} from '@/api/auction/auction-api';
import { errorMessage, formatSysDateTime } from '@/utils/system-utils';
import { AuctionFileArea, AuctionFileAreaField } from '../_shared/AuctionFiles';
import { AuctionSummary, CodeBadge } from '../_shared/AuctionParts';
import {
  BIDDER_DEPOSIT_STATUS,
  BIDDER_DOCUMENT_STATUS,
  BIDDER_QUALIFICATION,
  DEPOSIT_PROCESSING,
  TASK_STATUS,
  bidderResultText,
  codeText,
  depositChangeOptions,
  depositChangeReasonOptions,
  depositPaymentOf,
  depositReasonText,
  isAuctionEnded,
  memberTypeText,
  moneyText,
} from '../_shared/auction-constants';
import { AUCTION_MESSAGES } from '../_shared/auction-messages';
import AuctionPopup from '../_shared/AuctionPopup';
import {
  CountedTextArea,
  InfoField,
  InfoRow,
  InfoSection,
  InfoTable,
  ReadonlyBox,
} from '../_shared/InfoTable';
import { StepCards } from '../_shared/StepCards';
import { phaseOf } from '../_shared/step-phase';
import {
  BIDDER_REASON_MAX,
  toBidderForm,
  toBidderRequest,
  validateBidderForm,
} from './bidder-form';
import type { BidderForm, BidderFormErrors } from './bidder-form';
import BidderApplicationPopup from './BidderApplicationPopup';
import BidderHistoryPopup from './BidderHistoryPopup';
import { useBidder, useRefundDeposit, useSaveBidder } from './use-bidders';
import styles from '../_shared/auction.module.scss';

// Bidder Detail popup (VPA060502P03): application, approval and deposit processing of one bidder. View only until
// [Edit]; one [Save] sends every input. The server decides what can be edited (`availableActions`).

const submittedOptions = () => [
  { value: false, label: codeText(BIDDER_DOCUMENT_STATUS, 'NR') },
  { value: true, label: codeText(BIDDER_DOCUMENT_STATUS, 'RC') },
];
const paidOptions = () => [
  { value: false, label: codeText(BIDDER_DEPOSIT_STATUS, 'UN') },
  { value: true, label: codeText(BIDDER_DEPOSIT_STATUS, 'PA') },
];
const stepTitlesOf = (t: TFunction) => [
  t('auction.sections.participationApplication'),
  t('auction.sections.participationApproval'),
  t('auction.fields.depositProcessing'),
];

export interface BidderDetailPopupProps {
  bdrNo: string;
  canWrite: boolean;
  /** Deposit to pay (starting price × deposit rate), shown until the deposit is paid. */
  depositDue?: number;
  currency?: string;
  onClose: () => void;
}

export default function BidderDetailPopup(props: BidderDetailPopupProps) {
  const { t } = useTranslation();
  const { data: bidder, isFetching, isError } = useBidder(props.bdrNo);
  if (bidder) return <BidderDetail {...props} bidder={bidder} />;
  return (
    <AuctionPopup title={t('auction.titles.bidderDetail')} onCancel={props.onClose}>
      <LoadingSpinner spinning={isFetching}>
        <div className={styles.notice}>{isError ? AUCTION_MESSAGES.loadFailed : null}</div>
      </LoadingSpinner>
    </AuctionPopup>
  );
}

function BidderDetail({
  bidder,
  canWrite,
  depositDue,
  currency = 'VND',
  onClose,
}: BidderDetailPopupProps & { bidder: BidderItem }) {
  const { t } = useTranslation();
  const { toast } = useNotify();
  const { confirm } = useSysDialogs();
  const saveBidder = useSaveBidder();
  const refundDeposit = useRefundDeposit();
  /** null = view mode. */
  const [form, setForm] = useState<BidderForm | null>(null);
  const [errors, setErrors] = useState<BidderFormErrors>({});
  const [subPopup, setSubPopup] = useState<'history' | 'application' | null>(null);

  const can = (action: BidderAction) =>
    canWrite && Boolean(bidder.availableActions?.includes(action));
  const canEdit = can('EDIT_APPROVAL') || can('CHANGE_PROCESSING');
  const ended = isAuctionEnded(bidder.auctnSttsCd);
  const approval = can('EDIT_APPROVAL') ? form : null;
  const processing = can('CHANGE_PROCESSING') ? form : null;
  const hasFee = Boolean(bidder.ptcpFeeAmt);
  const deposit = moneyText(bidder.grnteAmt ?? depositDue, currency);
  const fee = moneyText(bidder.ptcpFeeAmt, currency);

  // Applied → checked → settled. The deposit of a withdrawal is settled before the auction ends.
  const withdrawn = bidder.qlfcSttsCd === 'WD';
  const current = ended || bidder.qlfcSttsCd === 'DQ' ? 2 : withdrawn || bidder.idntyCnfmDt ? 1 : 0;
  // The approval is edited together with the identity check.
  const alsoOpen = approval ? (current === 0 ? 1 : 0) : withdrawn ? 2 : undefined;
  const blocks = useStepBlocks(current, alsoOpen);
  const settling = current === 2 || withdrawn;
  const stepTitles = stepTitlesOf(t);
  const block = (index: number) => ({
    number: index + 1,
    title: stepTitles[index],
    phase: form && index === 2 && !settling ? ('disabled' as const) : phaseOf(index, current),
    open: blocks.isOpen(index),
    disabled: index === 2 && !settling,
    onToggle: () => blocks.toggle(index),
    blockRef: blocks.keepRef(index),
  });

  const patch = (next: Partial<BidderForm>) => {
    setErrors({});
    setForm((prev) => prev && { ...prev, ...next });
  };

  const startEdit = () => {
    setErrors({});
    setForm(toBidderForm(bidder));
  };

  const submit = async () => {
    if (!form) return;
    try {
      await saveBidder.mutateAsync({
        bdrNo: bidder.bdrNo,
        request: toBidderRequest(bidder, form),
        documents: form.documents,
      });
      toast.success(SYS_MESSAGES.updated);
      setForm(null);
    } catch (error) {
      toast.error(errorMessage(error));
    }
  };

  const handleSave = () => {
    if (!form) return;
    const invalid = validateBidderForm(bidder, form);
    setErrors(invalid);
    if (Object.keys(invalid).length > 0) {
      blocks.goTo(invalid.changeType || invalid.changeReasonType || invalid.changeReason ? 2 : 1);
      return;
    }
    if (!form.withdrawal && !form.change) {
      void submit();
      return;
    }
    confirm({
      content: form.withdrawal
        ? AUCTION_MESSAGES.confirmWithdraw
        : AUCTION_MESSAGES.confirmChangeProcessing,
      okText: form.withdrawal ? t('auction.actions.withdraw') : t('auction.actions.change'),
      cancelText: SYS_DIALOG_LABELS.cancel,
      danger: Boolean(form.withdrawal),
      onOk: submit,
    });
  };

  const handleRefund = (rfndCmptnDate: string) =>
    confirm({
      content: AUCTION_MESSAGES.confirmRefund,
      okText: t('auction.actions.completeRefund'),
      cancelText: SYS_DIALOG_LABELS.cancel,
      onOk: async () => {
        try {
          await refundDeposit.mutateAsync({ bdrNo: bidder.bdrNo, rfndCmptnDate });
          toast.success(SYS_MESSAGES.updated);
          setForm(null);
        } catch (error) {
          toast.error(errorMessage(error));
        }
      },
    });

  const done = (completed: boolean) => (
    <CodeBadge specs={TASK_STATUS} code={completed ? 'Y' : 'N'} />
  );
  const paid = depositPaymentOf(bidder.gramtPrcsSeCd);
  const changeProcessing = (values: Partial<NonNullable<BidderForm['change']>>) =>
    patch({ change: { type: null, reason: '', ...form?.change, ...values } });

  /** Status, amount and date of one payment. */
  const paymentRow = (
    label: string,
    field: 'depositPaid' | 'feePaid',
    { isPaid, amount, paidAt }: { isPaid: boolean; amount: string; paidAt?: string },
  ) => (
    <InfoRow>
      <InfoField label={label} look={approval ? 'control' : 'text'}>
        {approval ? (
          <div className={styles.inline}>
            <AppRadio.Group
              value={approval[field]}
              options={paidOptions()}
              onChange={(e) => patch({ [field]: Boolean(e.target.value) })}
            />
            <ReadonlyBox width={196}>{amount}</ReadonlyBox>
            <ReadonlyBox>{formatSysDateTime(paidAt)}</ReadonlyBox>
          </div>
        ) : (
          [
            codeText(BIDDER_DEPOSIT_STATUS, isPaid ? 'PA' : 'UN'),
            amount,
            paidAt && formatSysDateTime(paidAt),
          ]
            .filter(Boolean)
            .join(' ')
        )}
      </InfoField>
    </InfoRow>
  );

  return (
    <AuctionPopup
      title={t('auction.titles.bidderDetail')}
      headingActions={
        <SysButton onClick={() => setSubPopup('history')}>
          {t('auction.actions.viewHistory')}
        </SysButton>
      }
      onCancel={form ? () => setForm(null) : onClose}
      cancelText={form ? t('common.cancel') : t('common.close')}
      onSubmit={form ? handleSave : canEdit ? startEdit : undefined}
      submitText={form ? t('common.save') : t('common.edit')}
      submitting={saveBidder.isPending}
    >
      <AuctionSummary
        items={[
          {
            label: t('auction.fields.bidderNo'),
            value: bidder.bdrNo,
            badge: <CodeBadge specs={BIDDER_QUALIFICATION} code={bidder.qlfcSttsCd} />,
            sub: bidder.auctnNo,
          },
          {
            label: t('auction.fields.memberName'),
            value: bidder.aplcntNm || '-',
            sub: memberTypeText(bidder),
          },
          {
            label: t('auction.fields.loginId'),
            value: bidder.lgnId || '-',
            sub: (
              <span className={styles.nowrap}>
                {t('auction.fields.applicationDate')} {formatSysDateTime(bidder.dcmntAplyDt)}
              </span>
            ),
          },
          { label: t('auction.fields.deposit'), value: deposit },
          { label: t('auction.fields.participationFee'), value: fee },
        ]}
      />
      <StepCards
        onSelect={blocks.goTo}
        steps={[
          {
            title: stepTitles[0],
            phase: phaseOf(0, current),
            items: [
              {
                label: t('auction.fields.identityCheck'),
                value: done(Boolean(bidder.idntyCnfmDt)),
              },
              { label: t('auction.titles.application'), value: done(Boolean(bidder.dcmntAplyDt)) },
            ],
          },
          {
            title: stepTitles[1],
            phase: phaseOf(1, current),
            items: [
              {
                label: t('auction.fields.documents'),
                value: done(bidder.dcmntRcptSttsCd === 'RC'),
              },
              { label: t('auction.fields.deposit'), value: done(paid === 'PA') },
              {
                label: t('auction.fields.participationFee'),
                value: hasFee ? done(Boolean(bidder.ptcpFeePayDt)) : '-',
              },
            ],
          },
          {
            title: stepTitles[2],
            phase: phaseOf(2, current),
            disabled: !settling,
            items: [
              {
                label: t('auction.fields.refundOrForfeit'),
                value: bidder.dpstPrcsCd && (
                  <CodeBadge specs={DEPOSIT_PROCESSING} code={bidder.dpstPrcsCd} />
                ),
              },
            ],
          },
        ]}
      />

      <CollapsibleBlock {...block(0)}>
        <InfoSection
          number={1}
          title={t('auction.sections.applicationInformation')}
          actions={
            <SysButton onClick={() => setSubPopup('application')}>
              {t('auction.actions.viewApplication')}
            </SysButton>
          }
        >
          <InfoTable>
            <InfoRow>
              <InfoField label={t('auction.fields.identityCheck')} required={Boolean(approval)}>
                <AppCheckbox
                  disabled={!approval}
                  checked={approval ? approval.identityChecked : Boolean(bidder.idntyCnfmDt)}
                  onChange={(e) => patch({ identityChecked: e.target.checked })}
                >
                  {t('auction.form.identityChecked')}
                </AppCheckbox>
              </InfoField>
            </InfoRow>
          </InfoTable>
        </InfoSection>
      </CollapsibleBlock>

      <CollapsibleBlock {...block(1)}>
        <InfoTable>
          <InfoRow>
            <InfoField
              label={t('auction.fields.documentSubmission')}
              look={approval ? 'control' : 'text'}
            >
              {approval ? (
                <div className={styles.inline}>
                  <AppRadio.Group
                    value={approval.documentSubmitted}
                    options={submittedOptions()}
                    onChange={(e) => patch({ documentSubmitted: Boolean(e.target.value) })}
                  />
                  <ReadonlyBox>{formatSysDateTime(bidder.dcmntRcptDt)}</ReadonlyBox>
                </div>
              ) : (
                [
                  codeText(BIDDER_DOCUMENT_STATUS, bidder.dcmntRcptSttsCd),
                  bidder.dcmntRcptDt && formatSysDateTime(bidder.dcmntRcptDt),
                ]
                  .filter(Boolean)
                  .join(' ')
              )}
            </InfoField>
          </InfoRow>
          {paymentRow(t('auction.fields.depositPayment'), 'depositPaid', {
            isPaid: paid === 'PA',
            amount: approval ? `${t('auction.fields.deposit')} ${deposit}` : deposit,
            paidAt: bidder.grntePayDt,
          })}
          {hasFee ? (
            paymentRow(t('auction.fields.feePayment'), 'feePaid', {
              isPaid: Boolean(bidder.ptcpFeePayDt),
              amount: approval ? `${t('auction.fields.participationFee')} ${fee}` : fee,
              paidAt: bidder.ptcpFeePayDt,
            })
          ) : (
            <InfoRow>
              <InfoField label={t('auction.fields.feePayment')}>-</InfoField>
            </InfoRow>
          )}
          {bidder.qlfcSttsCd === 'DQ' && (
            <InfoRow>
              <InfoField label={t('auction.fields.reason')}>{bidder.dqRsn || '-'}</InfoField>
            </InfoRow>
          )}
        </InfoTable>

        {approval ? (
          <AuctionFileAreaField
            title={t('auction.fields.submittedDocuments')}
            kind="BIDDER"
            files={bidder.documentFiles}
            draft={approval.documents}
            error={errors.documents}
            onChange={(documents) => patch({ documents })}
          />
        ) : (
          <AuctionFileArea
            title={t('auction.fields.submittedDocuments')}
            files={bidder.documentFiles}
          />
        )}

        {withdrawn && (
          <InfoSection title={t('auction.sections.participationWithdrawal')}>
            <InfoTable>
              <InfoRow>
                <InfoField label={t('auction.fields.withdrawalDate')}>
                  {formatSysDateTime(bidder.wthdrRqstDt, { dateOnly: true })}
                </InfoField>
              </InfoRow>
              <InfoRow>
                <InfoField label={t('auction.fields.withdrawalReason')}>
                  {bidder.wthdrRsn || '-'}
                </InfoField>
              </InfoRow>
            </InfoTable>
          </InfoSection>
        )}
        {form && can('WITHDRAW') && (
          <InfoSection
            title={t('auction.sections.participationWithdrawal')}
            actions={
              form.withdrawal ? (
                <ActionButton
                  intent="secondary"
                  appearance="outlined"
                  onClick={() => patch({ withdrawal: null })}
                >
                  {t('auction.actions.cancelWithdrawal')}
                </ActionButton>
              ) : (
                <SysButton onClick={() => patch({ withdrawal: { date: dayjs(), reason: '' } })}>
                  {t('auction.actions.withdrawParticipation')}
                </SysButton>
              )
            }
          >
            {form.withdrawal && (
              <InfoTable>
                <InfoRow>
                  <InfoField label={t('auction.fields.withdrawalDate')} required look="control">
                    <AppDatePicker
                      aria-label={t('auction.fields.withdrawalDate')}
                      format={SYS_DATE_FORMAT}
                      allowClear={false}
                      maxDate={dayjs()}
                      value={form.withdrawal.date}
                      onChange={(date) =>
                        date &&
                        patch({ withdrawal: { date, reason: form.withdrawal?.reason ?? '' } })
                      }
                    />
                  </InfoField>
                </InfoRow>
                <InfoRow>
                  <InfoField
                    label={t('auction.fields.withdrawalReason')}
                    required
                    look="control"
                    error={errors.withdrawalReason}
                  >
                    <CountedTextArea
                      label={t('auction.fields.withdrawalReason')}
                      max={BIDDER_REASON_MAX}
                      value={form.withdrawal.reason}
                      invalid={Boolean(errors.withdrawalReason)}
                      onChange={(reason) =>
                        patch({ withdrawal: { date: form.withdrawal?.date ?? dayjs(), reason } })
                      }
                    />
                  </InfoField>
                </InfoRow>
              </InfoTable>
            )}
          </InfoSection>
        )}
      </CollapsibleBlock>

      <CollapsibleBlock {...block(2)}>
        <InfoSection number={1} title={t('auction.sections.participationResult')}>
          <InfoTable>
            <InfoRow>
              <InfoField label={t('auction.fields.present')}>
                {ended && bidder.qlfcSttsCd === 'AV'
                  ? bidder.entered
                    ? t('auction.fields.present')
                    : t('auction.participationResult.AB')
                  : '-'}
              </InfoField>
            </InfoRow>
            <InfoRow>
              <InfoField label={t('auction.fields.result')}>{bidderResultText(bidder)}</InfoField>
            </InfoRow>
            <InfoRow>
              <InfoField label={t('auction.fields.highestBid')}>
                {moneyText(bidder.highestBid, currency)}
              </InfoField>
            </InfoRow>
          </InfoTable>
        </InfoSection>
        <InfoSection
          number={2}
          title={t('auction.fields.depositProcessing')}
          actions={
            processing && (
              <>
                <ActionButton
                  intent="secondary"
                  appearance="outlined"
                  onClick={() =>
                    patch({ change: processing.change ? null : { type: null, reason: '' } })
                  }
                >
                  {processing.change
                    ? t('auction.actions.cancelChange')
                    : t('auction.actions.changeProcessing')}
                </ActionButton>
                <ActionButton
                  intent="secondary"
                  appearance="outlined"
                  disabled={!can('DEPOSIT_REFUND') || Boolean(processing.change)}
                  loading={refundDeposit.isPending}
                  onClick={() => handleRefund(processing.refundDate.format('YYYY-MM-DD'))}
                >
                  {t('auction.actions.completeRefund')}
                </ActionButton>
              </>
            )
          }
        >
          <InfoTable>
            <InfoRow>
              <InfoField label={t('auction.fields.processingType')}>
                {codeText(DEPOSIT_PROCESSING, bidder.dpstPrcsCd)}
              </InfoField>
            </InfoRow>
            <InfoRow>
              <InfoField label={t('auction.fields.reason')}>{depositReasonText(bidder)}</InfoField>
            </InfoRow>
            {processing?.change && (
              <>
                <InfoRow>
                  <InfoField
                    label={t('auction.fields.changeType')}
                    required
                    look="control"
                    error={errors.changeType}
                  >
                    <AppRadio.Group
                      value={processing.change.type}
                      options={depositChangeOptions(bidder)}
                      onChange={(e) =>
                        changeProcessing({ type: e.target.value as DepositProcessing })
                      }
                    />
                  </InfoField>
                </InfoRow>
                <InfoRow>
                  <InfoField
                    label={t('auction.fields.reasonType')}
                    required
                    look="control"
                    error={errors.changeReasonType}
                  >
                    <AppRadio.Group
                      value={processing.change.reasonType}
                      options={depositChangeReasonOptions()}
                      onChange={(e) =>
                        changeProcessing({ reasonType: e.target.value as DepositChangeReasonType })
                      }
                    />
                  </InfoField>
                </InfoRow>
                <InfoRow>
                  <InfoField
                    label={t('auction.fields.changeReason')}
                    required
                    look="control"
                    error={errors.changeReason}
                  >
                    <CountedTextArea
                      label={t('auction.fields.changeReason')}
                      max={BIDDER_REASON_MAX}
                      value={processing.change.reason}
                      invalid={Boolean(errors.changeReason)}
                      onChange={(reason) => changeProcessing({ reason })}
                    />
                  </InfoField>
                </InfoRow>
              </>
            )}
            <InfoRow>
              <InfoField label={t('auction.fields.refundDeadline')}>
                {formatSysDateTime(bidder.grnteRfndDueDt, { dateOnly: true })}
              </InfoField>
            </InfoRow>
            <InfoRow>
              {processing && can('DEPOSIT_REFUND') ? (
                <InfoField label={t('auction.fields.refundDate')} required look="control">
                  <AppDatePicker
                    aria-label={t('auction.fields.refundDate')}
                    format={SYS_DATE_FORMAT}
                    allowClear={false}
                    maxDate={dayjs()}
                    value={processing.refundDate}
                    onChange={(date) => date && patch({ refundDate: date })}
                  />
                </InfoField>
              ) : (
                <InfoField label={t('auction.fields.refundDate')}>
                  {bidder.dpstPrcsCd === 'RF'
                    ? formatSysDateTime(bidder.grntePrcsDt, { dateOnly: true })
                    : '-'}
                </InfoField>
              )}
            </InfoRow>
          </InfoTable>
        </InfoSection>
      </CollapsibleBlock>

      {subPopup === 'history' && (
        <BidderHistoryPopup bdrNo={bidder.bdrNo} onClose={() => setSubPopup(null)} />
      )}
      {subPopup === 'application' && (
        <BidderApplicationPopup bdrNo={bidder.bdrNo} onClose={() => setSubPopup(null)} />
      )}
    </AuctionPopup>
  );
}
