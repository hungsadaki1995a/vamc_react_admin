import { useState } from 'react';
import dayjs from 'dayjs';
import LoadingSpinner from '@/components/common/loading/LoadingSpinner';
import {
  SysField,
  SysFieldGrid,
  SysFormModal,
  SysFormSection,
} from '@/components/common/sys-ui/SysFormUi';
import { SysButton } from '@/components/common/sys-ui/SysListUi';
import AppCheckbox from '@/components/inputs/AppCheckbox';
import AppDatePicker from '@/components/inputs/AppDatePicker';
import AppRadio from '@/components/inputs/AppRadio';
import TextArea from '@/components/inputs/TextArea';
import { SYS_DATE_FORMAT } from '@/config/sys-constants';
import { SYS_DIALOG_LABELS, SYS_MESSAGES } from '@/config/sys-messages';
import { useNotify } from '@/hooks/use-notify';
import { useSysDialogs } from '@/hooks/use-sys-dialogs';
import type {
  BidderAction,
  BidderItem,
  DepositChangeReasonType,
  DepositProcessing,
} from '@/api/auction/auction-api';
import { errorMessage, formatSysDateTime } from '@/utils/system-utils';
import { AuctionFileField, AuctionFileList } from '../_shared/AuctionFiles';
import { AuctionSummary, CodeBadge } from '../_shared/AuctionParts';
import { StepCards } from '../_shared/StepCards';
import {
  BIDDER_DEPOSIT_STATUS,
  BIDDER_DOCUMENT_STATUS,
  BIDDER_QUALIFICATION,
  DEPOSIT_CHANGE_OPTIONS,
  DEPOSIT_CHANGE_REASON_OPTIONS,
  DEPOSIT_PROCESSING,
  STEP_STATUS,
  bidderResultText,
  depositPaymentOf,
  depositReasonText,
  isAuctionEnded,
  moneyText,
} from '../_shared/auction-constants';
import { AUCTION_MESSAGES } from '../_shared/auction-messages';
import {
  BIDDER_REASON_MAX,
  toBidderForm,
  toBidderRequest,
  validateBidderForm,
} from './bidder-form';
import type { BidderForm, BidderFormErrors } from './bidder-form';
import { useBidder, useRefundDeposit, useSaveBidder } from './use-bidders';
import styles from '../_shared/auction.module.scss';

// Bidder Detail popup (VPA060502P03): application, approval and deposit processing of one bidder. View only until
// [Edit]; one [Save] sends every input. The server decides what can be edited (`availableActions`).

const SUBMITTED_OPTIONS = [
  { value: false, label: 'Not Submitted' },
  { value: true, label: 'Submitted' },
];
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
    <SysFormModal open title="Bidder Detail" width={980} onCancel={props.onClose}>
      <LoadingSpinner spinning={isFetching}>
        <div className={styles.notice}>{isError ? AUCTION_MESSAGES.loadFailed : null}</div>
      </LoadingSpinner>
    </SysFormModal>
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
  /** Expanded step blocks; null = the steps in work. */
  const [steps, setSteps] = useState<number[] | null>(null);

  const can = (action: BidderAction) =>
    canWrite && Boolean(bidder.availableActions?.includes(action));
  const canEdit = can('EDIT_APPROVAL') || can('CHANGE_PROCESSING');
  const ended = isAuctionEnded(bidder.auctnSttsCd);
  const expanded = steps ?? (ended || bidder.qlfcSttsCd === 'WD' ? [2] : [0, 1]);
  const toggleStep = (index: number) =>
    setSteps(expanded.includes(index) ? expanded.filter((i) => i !== index) : [...expanded, index]);

  const approval = can('EDIT_APPROVAL') ? form : null;
  const processing = can('CHANGE_PROCESSING') ? form : null;
  const hasFee = Boolean(bidder.ptcpFeeAmt);
  const deposit = moneyText(bidder.grnteAmt ?? depositDue, currency);
  const fee = moneyText(bidder.ptcpFeeAmt, currency);
  const patch = (next: Partial<BidderForm>) => {
    setErrors({});
    setForm((prev) => prev && { ...prev, ...next });
  };

  const startEdit = () => {
    setErrors({});
    setSteps(can('EDIT_APPROVAL') ? [0, 1] : [2]);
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
      setSteps(null);
      setForm(null);
    } catch (error) {
      toast.error(errorMessage(error));
    }
  };

  const handleSave = () => {
    if (!form) return;
    const invalid = validateBidderForm(bidder, form);
    setErrors(invalid);
    if (Object.keys(invalid).length > 0) return;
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
    <CodeBadge specs={STEP_STATUS} code={completed ? 'Y' : 'N'} />
  );
  const paid = depositPaymentOf(bidder.gramtPrcsSeCd);
  const changeProcessing = (values: Partial<NonNullable<BidderForm['change']>>) =>
    patch({ change: { type: null, reason: '', ...form?.change, ...values } });

  const reasonArea = (value: string, invalid: boolean, onChange: (reason: string) => void) => (
    <TextArea
      className={styles.counted}
      rows={3}
      showCount
      maxLength={BIDDER_REASON_MAX}
      value={value}
      status={invalid ? 'error' : undefined}
      onChange={(e) => onChange(e.target.value)}
    />
  );

  return (
    <SysFormModal
      open
      title="Bidder Detail"
      width={980}
      onCancel={form ? () => setForm(null) : onClose}
      onSubmit={form ? handleSave : undefined}
      submitText="Save"
      submitting={saveBidder.isPending}
      extraActions={
        !form &&
        canEdit && (
          <SysButton look="outline" onClick={startEdit}>
            Edit
          </SysButton>
        )
      }
    >
      <AuctionSummary
        items={[
          {
            label: 'Bidder No.',
            value: bidder.bdrNo,
            sub: <CodeBadge specs={BIDDER_QUALIFICATION} code={bidder.qlfcSttsCd} />,
          },
          { label: 'Auction No.', value: bidder.auctnNo },
          { label: 'Member Name', value: bidder.aplcntNm || '-' },
          {
            label: 'Login ID',
            value: bidder.lgnId || '-',
            sub: formatSysDateTime(bidder.dcmntAplyDt),
          },
          { label: 'Deposit', value: deposit },
          { label: 'Participation Fee', value: fee },
        ]}
      />
      <StepCards
        expanded={expanded}
        onToggle={toggleStep}
        steps={[
          {
            title: 'Participation Application',
            items: [
              { label: 'Identity Check', value: done(Boolean(bidder.idntyCnfmDt)) },
              { label: 'Application', value: done(Boolean(bidder.dcmntAplyDt)) },
            ],
          },
          {
            title: 'Participation Approval',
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
            title: 'Deposit Processing',
            items: [
              {
                label: 'Processing Type',
                value: <CodeBadge specs={DEPOSIT_PROCESSING} code={bidder.dpstPrcsCd} />,
              },
            ],
          },
        ]}
      />

      {expanded.includes(0) && (
        <SysFormSection title="Participation Application">
          <SysFieldGrid columns={2} labelWidth={170}>
            <SysField label="Phone">{bidder.aplcntTelno || '-'}</SysField>
            <SysField label="E-mail">{bidder.aplcntEmlAddr || '-'}</SysField>
            <SysField label="Identity Check" required={Boolean(approval)} span="full">
              {approval ? (
                <AppCheckbox
                  checked={approval.identityChecked}
                  onChange={(e) => patch({ identityChecked: e.target.checked })}
                >
                  Identity Checked
                </AppCheckbox>
              ) : (
                <>
                  {done(Boolean(bidder.idntyCnfmDt))}{' '}
                  {bidder.idntyCnfmDt && formatSysDateTime(bidder.idntyCnfmDt)}
                </>
              )}
            </SysField>
          </SysFieldGrid>
        </SysFormSection>
      )}

      {expanded.includes(1) && (
        <SysFormSection title="Participation Approval">
          <SysFieldGrid columns={1} labelWidth={170}>
            <SysField label="Document Submission">
              <div className={styles.inline}>
                {approval ? (
                  <AppRadio.Group
                    value={approval.documentSubmitted}
                    options={SUBMITTED_OPTIONS}
                    onChange={(e) => patch({ documentSubmitted: Boolean(e.target.value) })}
                  />
                ) : (
                  <CodeBadge specs={BIDDER_DOCUMENT_STATUS} code={bidder.dcmntRcptSttsCd} />
                )}
                {bidder.dcmntRcptDt && formatSysDateTime(bidder.dcmntRcptDt)}
              </div>
            </SysField>
            <SysField label="Deposit Payment">
              <div className={styles.inline}>
                {approval ? (
                  <AppRadio.Group
                    value={approval.depositPaid}
                    options={PAID_OPTIONS}
                    onChange={(e) => patch({ depositPaid: Boolean(e.target.value) })}
                  />
                ) : (
                  <CodeBadge specs={BIDDER_DEPOSIT_STATUS} code={paid} />
                )}
                <span>{deposit}</span>
                {bidder.grntePayDt && formatSysDateTime(bidder.grntePayDt)}
              </div>
            </SysField>
            <SysField label="Participation Fee Payment">
              {hasFee ? (
                <div className={styles.inline}>
                  {approval ? (
                    <AppRadio.Group
                      value={approval.feePaid}
                      options={PAID_OPTIONS}
                      onChange={(e) => patch({ feePaid: Boolean(e.target.value) })}
                    />
                  ) : (
                    <CodeBadge
                      specs={BIDDER_DEPOSIT_STATUS}
                      code={bidder.ptcpFeePayDt ? 'PA' : 'UN'}
                    />
                  )}
                  <span>{fee}</span>
                  {bidder.ptcpFeePayDt && formatSysDateTime(bidder.ptcpFeePayDt)}
                </div>
              ) : (
                '-'
              )}
            </SysField>
            <SysField label="Submitted Documents" error={errors.documents}>
              {approval ? (
                <AuctionFileField
                  kind="BIDDER"
                  files={bidder.documentFiles}
                  draft={approval.documents}
                  onChange={(documents) => patch({ documents })}
                />
              ) : (
                <AuctionFileList files={bidder.documentFiles} />
              )}
            </SysField>
            {bidder.qlfcSttsCd === 'DQ' && (
              <SysField label="Reason">
                <span className={styles.multiline}>{bidder.dqRsn || '-'}</span>
              </SysField>
            )}
            {bidder.qlfcSttsCd === 'WD' && (
              <>
                <SysField label="Withdrawal Request Date">
                  {formatSysDateTime(bidder.wthdrRqstDt, { dateOnly: true })}
                </SysField>
                <SysField label="Withdrawal Reason">
                  <span className={styles.multiline}>{bidder.wthdrRsn || '-'}</span>
                </SysField>
              </>
            )}
            {form?.withdrawal && (
              <>
                <SysField label="Withdrawal Request Date" required>
                  <AppDatePicker
                    format={SYS_DATE_FORMAT}
                    allowClear={false}
                    maxDate={dayjs()}
                    value={form.withdrawal.date}
                    onChange={(date) =>
                      date && patch({ withdrawal: { date, reason: form.withdrawal?.reason ?? '' } })
                    }
                  />
                </SysField>
                <SysField label="Withdrawal Reason" required error={errors.withdrawalReason}>
                  {reasonArea(form.withdrawal.reason, Boolean(errors.withdrawalReason), (reason) =>
                    patch({ withdrawal: { date: form.withdrawal?.date ?? dayjs(), reason } }),
                  )}
                </SysField>
              </>
            )}
          </SysFieldGrid>
          {form && can('WITHDRAW') && (
            <div className={styles.toolbar}>
              <SysButton
                look={form.withdrawal ? 'default' : 'danger'}
                onClick={() =>
                  patch({ withdrawal: form.withdrawal ? null : { date: dayjs(), reason: '' } })
                }
              >
                {form.withdrawal ? 'Cancel Withdrawal' : 'Withdraw Participation'}
              </SysButton>
            </div>
          )}
        </SysFormSection>
      )}

      {expanded.includes(2) && (
        <SysFormSection
          title="Deposit Processing"
          actions={
            processing && (
              <div className={styles.rowActions}>
                <SysButton
                  onClick={() =>
                    patch({ change: processing.change ? null : { type: null, reason: '' } })
                  }
                >
                  {processing.change ? 'Cancel Change' : 'Change Processing'}
                </SysButton>
                <SysButton
                  look="navy"
                  disabled={!can('DEPOSIT_REFUND') || Boolean(processing.change)}
                  loading={refundDeposit.isPending}
                  onClick={() => handleRefund(processing.refundDate.format('YYYY-MM-DD'))}
                >
                  Refund Completed
                </SysButton>
              </div>
            )
          }
        >
          <SysFieldGrid columns={2} labelWidth={170}>
            <SysField label="Attendance">
              {ended && bidder.qlfcSttsCd === 'AV' ? (bidder.entered ? 'Present' : 'Absent') : '-'}
            </SysField>
            <SysField label="Result">{bidderResultText(bidder)}</SysField>
            <SysField label="Highest Bid" span="full">
              {moneyText(bidder.highestBid, currency)}
            </SysField>
            <SysField label="Processing Type">
              <CodeBadge specs={DEPOSIT_PROCESSING} code={bidder.dpstPrcsCd} />
            </SysField>
            <SysField label="Reason">
              <span className={styles.multiline}>{depositReasonText(bidder)}</span>
            </SysField>
            {processing?.change && (
              <>
                <SysField label="Change Type" required span="full" error={errors.changeType}>
                  <AppRadio.Group
                    value={processing.change.type}
                    options={DEPOSIT_CHANGE_OPTIONS.filter(
                      ({ value }) => value !== bidder.dpstPrcsCd,
                    )}
                    onChange={(e) =>
                      changeProcessing({ type: e.target.value as DepositProcessing })
                    }
                  />
                </SysField>
                <SysField label="Reason Type" span="full">
                  <AppRadio.Group
                    value={processing.change.reasonType}
                    options={DEPOSIT_CHANGE_REASON_OPTIONS}
                    onChange={(e) =>
                      changeProcessing({ reasonType: e.target.value as DepositChangeReasonType })
                    }
                  />
                </SysField>
                <SysField label="Change Reason" required span="full" error={errors.changeReason}>
                  {reasonArea(processing.change.reason, Boolean(errors.changeReason), (reason) =>
                    changeProcessing({ reason }),
                  )}
                </SysField>
              </>
            )}
            <SysField label="Refund Deadline">
              {formatSysDateTime(bidder.grnteRfndDueDt, { dateOnly: true })}
            </SysField>
            <SysField label="Refund Completion Date">
              {processing && can('DEPOSIT_REFUND') ? (
                <AppDatePicker
                  className={styles.fill}
                  format={SYS_DATE_FORMAT}
                  allowClear={false}
                  maxDate={dayjs()}
                  value={processing.refundDate}
                  onChange={(date) => date && patch({ refundDate: date })}
                />
              ) : bidder.dpstPrcsCd === 'RF' ? (
                formatSysDateTime(bidder.grntePrcsDt, { dateOnly: true })
              ) : (
                '-'
              )}
            </SysField>
          </SysFieldGrid>
        </SysFormSection>
      )}
    </SysFormModal>
  );
}
