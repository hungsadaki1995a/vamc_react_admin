import { useState } from 'react';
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
  DEPOSIT_CHANGE_REASON_OPTIONS,
  DEPOSIT_PROCESSING,
  TASK_STATUS,
  bidderResultText,
  codeText,
  depositChangeOptions,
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

const SUBMITTED_OPTIONS = [
  { value: false, label: 'Not Submitted' },
  { value: true, label: 'Submitted' },
];
const STEP_TITLES = ['Participation Application', 'Participation Approval', 'Deposit Processing'];
const PAID_OPTIONS = [
  { value: false, label: 'Not Paid' },
  { value: true, label: 'Paid' },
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
  const { data: bidder, isFetching, isError } = useBidder(props.bdrNo);
  if (bidder) return <BidderDetail {...props} bidder={bidder} />;
  return (
    <AuctionPopup title="Bidder Detail" onCancel={props.onClose}>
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
  const block = (index: number) => ({
    number: index + 1,
    title: STEP_TITLES[index],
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
      okText: form.withdrawal ? 'Withdraw' : 'Change',
      cancelText: SYS_DIALOG_LABELS.cancel,
      danger: Boolean(form.withdrawal),
      onOk: submit,
    });
  };

  const handleRefund = (rfndCmptnDate: string) =>
    confirm({
      content: AUCTION_MESSAGES.confirmRefund,
      okText: 'Refund Completed',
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
              options={PAID_OPTIONS}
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
      title="Bidder Detail"
      headingActions={<SysButton onClick={() => setSubPopup('history')}>View History</SysButton>}
      onCancel={form ? () => setForm(null) : onClose}
      cancelText={form ? SYS_DIALOG_LABELS.cancel : SYS_DIALOG_LABELS.close}
      onSubmit={form ? handleSave : canEdit ? startEdit : undefined}
      submitText={form ? 'Save' : 'Edit'}
      submitting={saveBidder.isPending}
    >
      <AuctionSummary
        items={[
          {
            label: 'Bidder No.',
            value: bidder.bdrNo,
            badge: <CodeBadge specs={BIDDER_QUALIFICATION} code={bidder.qlfcSttsCd} />,
            sub: bidder.auctnNo,
          },
          {
            label: 'Member Name',
            value: bidder.aplcntNm || '-',
            sub: memberTypeText(bidder),
          },
          {
            label: 'Login ID',
            value: bidder.lgnId || '-',
            sub: (
              <span className={styles.nowrap}>
                Application Date {formatSysDateTime(bidder.dcmntAplyDt)}
              </span>
            ),
          },
          { label: 'Deposit', value: deposit },
          { label: 'Participation Fee', value: fee },
        ]}
      />
      <StepCards
        onSelect={blocks.goTo}
        steps={[
          {
            title: STEP_TITLES[0],
            phase: phaseOf(0, current),
            items: [
              { label: 'Identity Check', value: done(Boolean(bidder.idntyCnfmDt)) },
              { label: 'Application', value: done(Boolean(bidder.dcmntAplyDt)) },
            ],
          },
          {
            title: STEP_TITLES[1],
            phase: phaseOf(1, current),
            items: [
              { label: 'Documents', value: done(bidder.dcmntRcptSttsCd === 'RC') },
              { label: 'Deposit', value: done(paid === 'PA') },
              {
                label: 'Participation Fee',
                value: hasFee ? done(Boolean(bidder.ptcpFeePayDt)) : '-',
              },
            ],
          },
          {
            title: STEP_TITLES[2],
            phase: phaseOf(2, current),
            disabled: !settling,
            items: [
              {
                label: 'Refund / Forfeit',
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
          title="Application Information"
          actions={
            <SysButton onClick={() => setSubPopup('application')}>View Application</SysButton>
          }
        >
          <InfoTable>
            <InfoRow>
              <InfoField label="Identity Check" required={Boolean(approval)}>
                <AppCheckbox
                  disabled={!approval}
                  checked={approval ? approval.identityChecked : Boolean(bidder.idntyCnfmDt)}
                  onChange={(e) => patch({ identityChecked: e.target.checked })}
                >
                  Identity Checked
                </AppCheckbox>
              </InfoField>
            </InfoRow>
          </InfoTable>
        </InfoSection>
      </CollapsibleBlock>

      <CollapsibleBlock {...block(1)}>
        <InfoTable>
          <InfoRow>
            <InfoField label="Document Submission" look={approval ? 'control' : 'text'}>
              {approval ? (
                <div className={styles.inline}>
                  <AppRadio.Group
                    value={approval.documentSubmitted}
                    options={SUBMITTED_OPTIONS}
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
          {paymentRow('Deposit Payment', 'depositPaid', {
            isPaid: paid === 'PA',
            amount: approval ? `Deposit ${deposit}` : deposit,
            paidAt: bidder.grntePayDt,
          })}
          {hasFee ? (
            paymentRow('Fee Payment', 'feePaid', {
              isPaid: Boolean(bidder.ptcpFeePayDt),
              amount: approval ? `Participation Fee ${fee}` : fee,
              paidAt: bidder.ptcpFeePayDt,
            })
          ) : (
            <InfoRow>
              <InfoField label="Fee Payment">-</InfoField>
            </InfoRow>
          )}
          {bidder.qlfcSttsCd === 'DQ' && (
            <InfoRow>
              <InfoField label="Reason">{bidder.dqRsn || '-'}</InfoField>
            </InfoRow>
          )}
        </InfoTable>

        {approval ? (
          <AuctionFileAreaField
            title="Submitted Documents"
            kind="BIDDER"
            files={bidder.documentFiles}
            draft={approval.documents}
            error={errors.documents}
            onChange={(documents) => patch({ documents })}
          />
        ) : (
          <AuctionFileArea title="Submitted Documents" files={bidder.documentFiles} />
        )}

        {withdrawn && (
          <InfoSection title="Participation Withdrawn">
            <InfoTable>
              <InfoRow>
                <InfoField label="Withdrawal Request Date">
                  {formatSysDateTime(bidder.wthdrRqstDt, { dateOnly: true })}
                </InfoField>
              </InfoRow>
              <InfoRow>
                <InfoField label="Withdrawal Reason">{bidder.wthdrRsn || '-'}</InfoField>
              </InfoRow>
            </InfoTable>
          </InfoSection>
        )}
        {form && can('WITHDRAW') && (
          <InfoSection
            title="Participation Withdrawn"
            actions={
              form.withdrawal ? (
                <ActionButton
                  intent="secondary"
                  appearance="outlined"
                  onClick={() => patch({ withdrawal: null })}
                >
                  Cancel Withdrawal
                </ActionButton>
              ) : (
                <SysButton onClick={() => patch({ withdrawal: { date: dayjs(), reason: '' } })}>
                  Participation Withdrawn
                </SysButton>
              )
            }
          >
            {form.withdrawal && (
              <InfoTable>
                <InfoRow>
                  <InfoField label="Withdrawal Request Date" required look="control">
                    <AppDatePicker
                      aria-label="Withdrawal Request Date"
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
                    label="Withdrawal Reason"
                    required
                    look="control"
                    error={errors.withdrawalReason}
                  >
                    <CountedTextArea
                      label="Withdrawal Reason"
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
        <InfoSection number={1} title="Auction Participation Result">
          <InfoTable>
            <InfoRow>
              <InfoField label="Present">
                {ended && bidder.qlfcSttsCd === 'AV'
                  ? bidder.entered
                    ? 'Present'
                    : 'Absent'
                  : '-'}
              </InfoField>
            </InfoRow>
            <InfoRow>
              <InfoField label="Result">{bidderResultText(bidder)}</InfoField>
            </InfoRow>
            <InfoRow>
              <InfoField label="Highest Bid">{moneyText(bidder.highestBid, currency)}</InfoField>
            </InfoRow>
          </InfoTable>
        </InfoSection>
        <InfoSection
          number={2}
          title="Deposit Processing"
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
                  {processing.change ? 'Cancel Change' : 'Change Processing'}
                </ActionButton>
                <ActionButton
                  intent="secondary"
                  appearance="outlined"
                  disabled={!can('DEPOSIT_REFUND') || Boolean(processing.change)}
                  loading={refundDeposit.isPending}
                  onClick={() => handleRefund(processing.refundDate.format('YYYY-MM-DD'))}
                >
                  Refund Completed
                </ActionButton>
              </>
            )
          }
        >
          <InfoTable>
            <InfoRow>
              <InfoField label="Processing Type">
                {codeText(DEPOSIT_PROCESSING, bidder.dpstPrcsCd)}
              </InfoField>
            </InfoRow>
            <InfoRow>
              <InfoField label="Reason">{depositReasonText(bidder)}</InfoField>
            </InfoRow>
            {processing?.change && (
              <>
                <InfoRow>
                  <InfoField label="Change Type" required look="control" error={errors.changeType}>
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
                    label="Reason Type"
                    required
                    look="control"
                    error={errors.changeReasonType}
                  >
                    <AppRadio.Group
                      value={processing.change.reasonType}
                      options={DEPOSIT_CHANGE_REASON_OPTIONS}
                      onChange={(e) =>
                        changeProcessing({ reasonType: e.target.value as DepositChangeReasonType })
                      }
                    />
                  </InfoField>
                </InfoRow>
                <InfoRow>
                  <InfoField
                    label="Change Reason"
                    required
                    look="control"
                    error={errors.changeReason}
                  >
                    <CountedTextArea
                      label="Change Reason"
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
              <InfoField label="Refund Deadline">
                {formatSysDateTime(bidder.grnteRfndDueDt, { dateOnly: true })}
              </InfoField>
            </InfoRow>
            <InfoRow>
              {processing && can('DEPOSIT_REFUND') ? (
                <InfoField label="Refund Completion Date" required look="control">
                  <AppDatePicker
                    aria-label="Refund Completion Date"
                    format={SYS_DATE_FORMAT}
                    allowClear={false}
                    maxDate={dayjs()}
                    value={processing.refundDate}
                    onChange={(date) => date && patch({ refundDate: date })}
                  />
                </InfoField>
              ) : (
                <InfoField label="Refund Completion Date">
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
