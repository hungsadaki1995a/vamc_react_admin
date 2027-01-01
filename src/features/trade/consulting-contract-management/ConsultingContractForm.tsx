import { useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { LockOutlined } from '@ant-design/icons';
import ActionButton from '@/components/common/actions/ActionButton';
import StatusBadge from '@/components/common/badge/StatusBadge';
import LoadingSpinner from '@/components/common/loading/LoadingSpinner';
import Popup from '@/components/common/popup/Popup';
import AppDatePicker from '@/components/inputs/AppDatePicker';
import AppSelect from '@/components/inputs/AppSelect';
import TextInput from '@/components/inputs/TextInput';
import { useCommonCodes } from '@/hooks/use-common-codes';
import { useNotify } from '@/hooks/use-notify';
import { approverStepOf } from '@/api/common/approval-api';
import type { BrokerageMember } from '@/api/trade/brokerage-contract-api';
import type { ConsultingContract } from '@/api/trade/consulting-contract-api';
import { tradeProcessCode } from '@/api/trade/trade-api';
import type { TradeApplicationDetail } from '@/api/trade/trade-api';
import EmployeeSearchPopup from '@/features/approval/_shared/EmployeeSearchPopup';
import MemberDetailModal from '@/features/member/member-list/MemberDetailModal';
import { memberItemFor } from '@/features/member/member-list/use-members';
import { isSameQuery } from '@/utils/query-utils';
import { errorMessage } from '@/utils/system-utils';
import { CollapsibleBlock, Field, LimitedTextArea, PickInput } from '../_shared/ApplicationFields';
import { common, text } from '../_shared/application-display';
import BrokerageContractHistory from '../_shared/BrokerageContractHistory';
import { CounterpartyText, SubTitle } from '../_shared/BrokerageContractParts';
import BrokerageFeeFields from '../_shared/BrokerageFeeFields';
import {
  approvalRoundText,
  approvalRounds,
  bc,
  documentState,
  draftState,
  draftingRoundText,
  finalState,
} from '../_shared/brokerage-contract-display';
import { REASON_MAX, feeText } from '../_shared/brokerage-contract-form';
import { ConsultingTargets } from '../_shared/ConsultingTargets';
import ExecutedCopySection from '../_shared/ExecutedCopySection';
import { EditFooter } from '../_shared/PopupFooters';
import {
  discontinuationText,
  isTerminationApproved,
  terminationReasonText,
} from '../_shared/sale-contract-display';
import { TerminationDraftSection, TerminationFinalSection } from '../_shared/SaleEditSections';
import {
  useBrokerageMember,
  useConfirmBrokerageFee,
  useDiscontinueContract,
  useSaveContractDraft,
} from '../_shared/use-brokerage-contracts';
import { useContractFiles } from '../_shared/use-contract-files';
import { useSaveTermination } from '../_shared/use-sale-contract';
import { useTerminationForm } from '../_shared/use-sale-edit';
import { useStepBlocks } from '../_shared/use-step-blocks';
import { useTradeApplication } from '../_shared/use-trade-applications';
import {
  useContractApprovalHistories,
  useSaveConsultingReport,
} from '../_shared/use-trade-contract-actions';
import {
  STEPS,
  activeStep,
  cc,
  lotOf,
  payments,
  progressText,
  stepPhase,
} from './consulting-contract-display';
import {
  issueDeadline,
  toConsultingDraft,
  toConsultingRequest,
  validateConsultingDraft,
} from './consulting-contract-form';
import type { ConsultingDraft, ConsultingErrors } from './consulting-contract-form';
import {
  ConsultingBadges,
  ConsultingStepper,
  ConsultingSummary,
  PaymentTable,
} from './ConsultingContractParts';
import ConsultingContractView from './ConsultingContractView';
import { FollowUps, ReportFee, ReportForm, ReportView } from './ConsultingSteps';
import { useConsultingContract } from './use-consulting-contracts';
import { useReportForm } from './use-report-form';
import form from '../_shared/application-form.module.scss';
import parts from '../_shared/application-parts.module.scss';
import styles from '../_shared/brokerage-contract.module.scss';

// Edit Consulting Contract (VPA050203P01, Figma 5029:187230, policies 5029:187943): the draft contract with its
// fee, the fully executed copy, the advance and the discontinuation; then the report, the follow-ups and the
// termination confirmation the contract has reached.

/** Block the list action button lands on. */
export type ConsultingFocus = 'draft' | 'final' | 'advance' | 'fee' | 'additional' | 'termination';

const FOCUS_STEP: Record<ConsultingFocus, number> = {
  draft: 0,
  final: 0,
  advance: 0,
  fee: 1,
  additional: 2,
  termination: 3,
};

const BANK_CODES = 'BANK_TYPE_CD';

interface Props {
  id: string;
  canWrite: boolean;
  focus?: ConsultingFocus;
  /** [Cancel] and [Save] both go back to the details. */
  onClose: () => void;
}

export default function ConsultingContractForm(props: Props) {
  const { data, isFetching, isError } = useConsultingContract(props.id);
  const detail = data && data.srvcCtrtCd === props.id ? data : undefined;

  if (!detail) {
    return (
      <Popup
        open
        width={1200}
        className={form.popup}
        title={cc('editTitle')}
        onCancel={props.onClose}
        footer={<EditFooter disabled onCancel={props.onClose} />}
      >
        <LoadingSpinner spinning={isFetching}>
          <div style={{ minHeight: 240 }}>{isError ? bc('loadFailed') : null}</div>
        </LoadingSpinner>
      </Popup>
    );
  }
  return <Edit key={props.id} detail={detail} {...props} />;
}

type SubPopup =
  | 'history'
  | 'member'
  | 'consultant'
  | 'approver'
  | 'terminationApprover'
  | 'preview'
  | 'print'
  | 'terminationPreview';

function Edit({ id, detail: d, canWrite, focus, onClose }: Props & { detail: ConsultingContract }) {
  const { t } = useTranslation();
  const { toast, dialog } = useNotify();
  const title = cc('editTitle');
  const member = useBrokerageMember('consulting', id).data ?? undefined;
  const application = useTradeApplication('consulting', d.srvcAplyId ?? null).data ?? undefined;
  const histories = useContractApprovalHistories('consulting-contracts', id).data ?? [];
  const save = useSaveContractDraft();
  const saveReport = useSaveConsultingReport();
  const saveEnd = useSaveTermination();
  const discontinue = useDiscontinueContract();
  const pay = useConfirmBrokerageFee();
  const files = useContractFiles();
  const terminationForm = useTerminationForm(d, 'consulting');
  const reportForm = useReportForm(d);

  const [values, setValues] = useState<ConsultingDraft>(() => toConsultingDraft(d));
  const [errors, setErrors] = useState<ConsultingErrors>({});
  const [discontinuing, setDiscontinuing] = useState(false);
  const [reason, setReason] = useState('');
  const [reasonError, setReasonError] = useState('');
  const [sub, setSub] = useState<SubPopup | null>(null);
  const close = () => setSub(null);

  const actions = d.availableActions ?? [];
  const can = (action: string) => canWrite && actions.includes(action);
  const writing = d.documentCd === 'DRAFT_CONTRACT';
  const inApproval = writing && d.documentStatusCd === 'IN_APPROVAL';
  const editable = can('UPDATE_DRAFT') && !inApproval;
  const reportEditable = can('SAVE_REPORT');
  const canUpload = can('UPLOAD_EXECUTED_COPY') || can('REPLACE_EXECUTED_COPY');
  const approved = draftState(d) === 'APPROVED';
  const executed = finalState(d) === 'COMPLETED';
  const discontinued = d.progressLabelCd === 'DISCONTINUED';
  // The document number may be missing long before step 4 opens.
  const terminationEditable =
    stepPhase(d, 3) !== 'disabled' &&
    (can('SAVE_TERMINATION') || (canWrite && terminationForm.documentNoMissing)) &&
    !isTerminationApproved(d) &&
    d.termination?.docStatusCd !== 'IN_APPROVAL';
  const canUploadTermination = can('UPLOAD_TERMINATION_COPY') || can('REPLACE_TERMINATION_COPY');
  const fees = payments(d);

  const current = activeStep(d);
  const terminationFinal = focus === 'final' && (d.documentCd === 'TERMINATION' || current === 3);
  // A contract whose whole fee is due after the execution pays it in step 1.
  const focusStep = terminationFinal
    ? 3
    : focus === 'fee' && fees.afterReport.length === 0
      ? 0
      : focus
        ? FOCUS_STEP[focus]
        : current;
  const blocks = useStepBlocks(current);
  const finalRef = useRef<HTMLDivElement>(null);
  const paymentRef = useRef<HTMLDivElement>(null);
  const terminationFinalRef = useRef<HTMLDivElement>(null);

  // [Upload Executed Copy], [Paid], … in the list open Edit on that block.
  useEffect(() => {
    if (!focus || focus === 'draft') return;
    if (terminationFinal) {
      if (!blocks.isOpen(3)) blocks.goTo(3);
      const timer = window.setTimeout(
        () => terminationFinalRef.current?.scrollIntoView({ behavior: 'smooth' }),
        100,
      );
      return () => window.clearTimeout(timer);
    }
    if (focusStep > 0) {
      blocks.goTo(focusStep);
      return;
    }
    // Both targets sit in step 1, which is collapsed once the contract has moved on: open it first.
    if (!blocks.isOpen(0)) blocks.goTo(0);
    const target = focus === 'final' ? finalRef : paymentRef;
    const timer = window.setTimeout(
      () => target.current?.scrollIntoView({ behavior: 'smooth' }),
      100,
    );
    return () => window.clearTimeout(timer);
    // Once, when Edit opens.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const change = (next: ConsultingDraft) => {
    setValues(next);
    setErrors({});
  };

  const run = async (work: () => Promise<unknown>, message: string) => {
    try {
      await work();
      toast.success(message);
      return true;
    } catch (error) {
      toast.error(errorMessage(error));
      return false;
    }
  };

  const handleSave = async () => {
    if (discontinuing) {
      if (!reason.trim()) {
        setReasonError(text('messages.sys.fieldRequired', { label: bc('discontinue.reason') }));
        return;
      }
      // Discontinuing ends the contract: an unfinished draft is not saved with it.
      const unsaved =
        (editable && !isSameQuery(values, toConsultingDraft(d))) ||
        (reportEditable && reportForm.dirty) ||
        (terminationEditable && terminationForm.dirty);
      dialog.confirm({
        content: bc(unsaved ? 'messages.confirmDiscontinueUnsaved' : 'messages.confirmDiscontinue'),
        onOk: async () => {
          const done = await run(
            () => discontinue.mutateAsync({ kind: 'consulting', id, reason: reason.trim() }),
            bc('messages.discontinued'),
          );
          if (done) onClose();
        },
      });
      return;
    }
    if (!editable) {
      // The report and the termination confirmation are rarely open together: an untouched one is then left alone.
      const withReport = reportEditable && (reportForm.dirty || !d.cnsltRptpFileUnqId);
      const withTermination = terminationEditable && (terminationForm.dirty || !withReport);
      if (!withReport && !withTermination) {
        toast.info(t('messages.trade.noChanges'));
        return;
      }
      if (withReport && !reportForm.validate()) {
        blocks.goTo(1);
        return;
      }
      if (withTermination && !terminationForm.validate()) {
        blocks.goTo(3);
        return;
      }
      const done = await run(
        async () => {
          if (withReport) await saveReport.mutateAsync(reportForm.input());
          if (withTermination)
            await saveEnd.mutateAsync({
              kind: 'consulting',
              id,
              documentNo: terminationForm.documentNo(),
              body: terminationForm.body(),
            });
        },
        t(withTermination ? 'messages.trade.saleSaved' : 'messages.trade.reportSaved'),
      );
      if (done) onClose();
      return;
    }
    const next = validateConsultingDraft(values, d);
    setErrors(next);
    if (Object.keys(next).length > 0) return;
    const done = await run(
      () => save.mutateAsync({ kind: 'consulting', id, body: toConsultingRequest(values, d) }),
      t('messages.trade.saleSaved'),
    );
    if (done) onClose();
  };

  const onPaid = (feeId: string, paidDt?: string) => {
    const advance = fees.afterExecution.find((row) => row.feeId === feeId)?.key === 'advance';
    dialog.confirm({
      content: advance ? cc('messages.confirmAdvance') : bc('messages.confirmPaid'),
      onOk: async () => {
        await run(
          () => pay.mutateAsync({ kind: 'consulting', id, feeId, paidDt }),
          bc('messages.paid'),
        );
      },
    });
  };

  const footer = (
    <EditFooter
      saving={save.isPending || saveReport.isPending || saveEnd.isPending || discontinue.isPending}
      onCancel={onClose}
      onSave={() => void handleSave()}
    />
  );

  const contractStep = (
    <>
      <DraftSection
        detail={d}
        member={member}
        application={application}
        values={values}
        errors={errors}
        editable={editable}
        locked={inApproval}
        onChange={change}
        onPreview={() => setSub('preview')}
        onPrint={() => setSub('print')}
        onMember={() => setSub('member')}
      />
      <BrokerageFeeFields
        kind="consulting"
        detail={d}
        value={values}
        errors={errors}
        disabled={!editable}
        onChange={(next) => change({ ...values, ...next })}
      />
      <section>
        <h4>{t('trade.common.consultant')}</h4>
        <div className={form.table}>
          <div className={form.row}>
            <Field label={t('trade.common.consultant')}>
              <PickInput
                label={t('trade.common.consultant')}
                value={values.consultant?.empNm}
                placeholder={cc('selectConsultant')}
                disabled={!editable}
                clearLabel={t('trade.common.clear')}
                onOpen={() => setSub('consultant')}
                onClear={() => change({ ...values, consultant: null })}
              />
            </Field>
          </div>
          <div className={form.row}>
            <Field label={bc('approver')} required error={errors.approver}>
              <PickInput
                label={bc('approver')}
                value={values.approver?.empNm}
                placeholder={bc('approval.selectApprover')}
                disabled={!editable}
                invalid={!!errors.approver}
                clearLabel={t('trade.common.clear')}
                onOpen={() => setSub('approver')}
                onClear={() => change({ ...values, approver: null })}
              />
            </Field>
          </div>
          <div className={form.row}>
            <Field label={bc('approval.history')}>
              <ApprovalHistory
                detail={d}
                rounds={approvalRounds(histories, tradeProcessCode('consulting', 'CTRT'))}
              />
            </Field>
          </div>
        </div>
      </section>

      <div ref={finalRef}>
        {approved && !canUpload ? (
          <section>
            <SubTitle number={2} title={bc('final.title')} />
            <div className={form.table}>
              <div className={form.row}>
                <Field label={bc('final.executedCopy')}>{d.executedCopy?.fileNm ?? '-'}</Field>
              </div>
            </div>
          </section>
        ) : (
          <ExecutedCopySection
            kind="consulting"
            detail={d}
            number={2}
            disabled={!approved || !canUpload}
            note={approved ? undefined : bc('final.enterAfterDraft')}
            filePlaceholder={cc('executedCopyPlaceholder')}
            signatoryPlaceholder={cc('selectSignatory')}
            onPreview={files.preview}
          />
        )}
      </div>

      {fees.afterExecution.length > 0 && (
        <div ref={paymentRef}>
          <section>
            <SubTitle
              number={3}
              title={cc(
                fees.afterExecution[0].key === 'advance'
                  ? 'advanceConfirmation'
                  : 'feeConfirmationAfterExecution',
              )}
            />
            <div className={form.table}>
              <div className={form.row}>
                <Field label={bc('advisoryFee')}>{feeText(d.feeTerms)}</Field>
              </div>
              <div className={form.row}>
                <Field label={cc('paymentConfirmation')}>
                  <PaymentTable
                    rows={fees.afterExecution}
                    paidLabel={
                      fees.afterExecution[0].key === 'advance'
                        ? cc('actions.ADVANCE_PAID')
                        : bc('actions.PAID')
                    }
                    onPaid={can('CONFIRM_FEE') && executed ? onPaid : undefined}
                  />
                </Field>
              </div>
            </div>
          </section>
        </div>
      )}
    </>
  );

  const stepContent = (index: number) => {
    if (index === 0) return contractStep;
    if (index === 1) {
      return (
        <>
          {reportEditable ? (
            <ReportForm
              detail={d}
              reportForm={reportForm}
              onPreview={files.preview}
              onDownload={files.download}
            />
          ) : (
            <ReportView detail={d} onPreview={files.preview} onDownload={files.download} />
          )}
          <ReportFee detail={d} onPaid={can('CONFIRM_FEE') ? onPaid : undefined} />
        </>
      );
    }
    if (index === 2) {
      return <FollowUps detail={d} actions={canWrite ? actions : []} onPreview={files.preview} />;
    }
    return (
      <>
        <TerminationDraftSection
          kind="consulting"
          number={1}
          detail={d}
          histories={histories}
          terminationForm={terminationForm}
          editable={terminationEditable}
          onPickApprover={() => setSub('terminationApprover')}
          onPreview={() => setSub('terminationPreview')}
        />
        {d.termination?.finalBlockShown !== false && (
          <div ref={terminationFinalRef}>
            <TerminationFinalSection
              kind="consulting"
              number={2}
              detail={d}
              canUpload={canUploadTermination}
              onPreview={files.preview}
            />
          </div>
        )}
      </>
    );
  };

  return (
    <>
      <Popup
        open
        width={1200}
        className={form.popup}
        title={title}
        onCancel={onClose}
        footer={footer}
      >
        <div className={form.content}>
          <div className={form.titleRow}>
            <h2>{title}</h2>
            <ActionButton
              intent="quaternary"
              appearance="outlined"
              onClick={() => setSub('history')}
            >
              {common('detail.viewHistory')}
            </ActionButton>
          </div>

          <ConsultingSummary detail={d} />
          <ConsultingStepper detail={d} onSelect={blocks.goTo} />

          <div className={form.table}>
            <div className={form.row}>
              <Field label={bc('progressStatus')}>
                <div className={styles.statusRow}>
                  <span className={styles.badges}>
                    <ConsultingBadges detail={d} />
                  </span>
                  {can('DISCONTINUE') && (
                    <ActionButton
                      intent={discontinuing ? 'secondary' : 'danger'}
                      appearance="outlined"
                      onClick={() => {
                        setDiscontinuing((value) => !value);
                        setReason('');
                        setReasonError('');
                      }}
                    >
                      {bc(discontinuing ? 'discontinue.cancel' : 'discontinue.button')}
                    </ActionButton>
                  )}
                </div>
              </Field>
            </div>
            {discontinuing && (
              <div className={form.row}>
                <Field label={bc('discontinue.reason')} required error={reasonError}>
                  <LimitedTextArea
                    label={bc('discontinue.reason')}
                    value={reason}
                    max={REASON_MAX}
                    rows={5}
                    placeholder={bc('discontinue.placeholder')}
                    invalid={!!reasonError}
                    onChange={(value) => {
                      setReason(value);
                      setReasonError('');
                    }}
                  />
                </Field>
              </div>
            )}
            {discontinued && (
              <div className={form.row}>
                <Field label={bc('discontinue.reason')}>
                  <div className={parts.pre}>{d.discontinuation?.reason || '-'}</div>
                </Field>
              </div>
            )}
          </div>

          {/* Drafting shows its sections on their own, as the design does. */}
          {current === 0 && focusStep === 0 && !discontinued
            ? contractStep
            : STEPS.map((step, index) => {
                const disabled = stepPhase(d, index) === 'disabled';
                return (
                  <CollapsibleBlock
                    key={step}
                    blockRef={blocks.keepRef(index)}
                    number={index + 1}
                    title={progressText(step)}
                    phase={stepPhase(d, index)}
                    disabled={disabled}
                    open={blocks.isOpen(index)}
                    onToggle={() => blocks.toggle(index)}
                  >
                    {!disabled && stepContent(index)}
                  </CollapsibleBlock>
                );
              })}
        </div>
      </Popup>

      {sub === 'history' && (
        <BrokerageContractHistory
          kind="consulting"
          id={id}
          number={d.srvcCtrtNo || d.srvcCtrtCd}
          status={d.progressLabelCd ? progressText(d.progressLabelCd) : '-'}
          onClose={close}
        />
      )}
      {sub === 'member' && d.mbrNo && (
        <MemberDetailModal visible member={memberItemFor(d.mbrNo, d.mbrNm)} onClose={close} />
      )}
      {(sub === 'preview' || sub === 'print') && (
        <ConsultingContractView
          detail={editable ? withDraft(d, values) : d}
          member={member}
          application={application}
          print={sub === 'print'}
          onClose={close}
        />
      )}
      {sub === 'terminationPreview' && (
        <ConsultingContractView
          detail={d}
          member={member}
          application={application}
          termination={{
            reason: terminationReasonText(terminationForm.values.reason),
            discontinuation: discontinued ? discontinuationText(d) : undefined,
          }}
          onClose={close}
        />
      )}
      {sub === 'consultant' && (
        <EmployeeSearchPopup
          // Any employed staff member but the officer in charge.
          source={{ type: 'employees' }}
          excludeEmpNos={d.tkcgEmpNo ? [d.tkcgEmpNo] : []}
          title={t('trade.contract.popup.consultantSearch')}
          onSelect={(consultant) => {
            change({ ...values, consultant });
            close();
          }}
          onClose={close}
        />
      )}
      {(sub === 'approver' || sub === 'terminationApprover') && (
        <EmployeeSearchPopup
          source={{
            type: 'candidates',
            atrzProcCd: tradeProcessCode(
              'consulting',
              sub === 'terminationApprover' ? 'END' : 'CTRT',
            ),
            stpNo: approverStepOf(
              tradeProcessCode('consulting', sub === 'terminationApprover' ? 'END' : 'CTRT'),
            ),
          }}
          title={t('approval.request.approverSearch')}
          onSelect={(approver) => {
            if (sub === 'terminationApprover') terminationForm.change({ approver });
            else change({ ...values, approver });
            close();
          }}
          onClose={close}
        />
      )}
    </>
  );
}

/** The contract as it would read with the values being typed (Preview / Print of Edit). */
function withDraft(d: ConsultingContract, values: ConsultingDraft): ConsultingContract {
  const body = toConsultingRequest(values, d);
  return {
    ...d,
    ctrDocNum: values.docNo.trim(),
    ctrtBgngDmy: values.contractDate?.format('DDMMYYYY'),
    feeBnkNam: values.bank.trim(),
    feeAccNum: values.accountNo.trim(),
    cnsltEmpNm: values.consultant?.empNm,
    cnsltEmpNo: values.consultant?.empNo,
    feeTerms: { ...body, crncCd: d.feeTerms?.crncCd || d.crncCd },
  };
}

function ApprovalHistory({
  detail: d,
  rounds,
}: {
  detail: ConsultingContract;
  rounds: ReturnType<typeof approvalRounds>;
}) {
  const state = documentState(draftState(d));
  if (rounds.length === 0) {
    if (d.documentCd !== 'DRAFT_CONTRACT') return <>-</>;
    return (
      <span className={styles.inline}>
        {draftingRoundText(d.tkcgEmpNm)}
        {state?.code === 'REJECTED' && <StatusBadge color={state.color}>{state.text}</StatusBadge>}
      </span>
    );
  }
  return (
    <>
      {rounds.map((item, index) => (
        <div key={item.atrzHstryId}>{approvalRoundText(item, index, d.tkcgEmpNm)}</div>
      ))}
    </>
  );
}

function DraftSection({
  detail: d,
  member,
  application,
  values,
  errors,
  editable,
  locked,
  onChange,
  onPreview,
  onPrint,
  onMember,
}: {
  detail: ConsultingContract;
  member?: BrokerageMember;
  application?: TradeApplicationDetail;
  values: ConsultingDraft;
  errors: ConsultingErrors;
  editable: boolean;
  locked: boolean;
  onChange: (next: ConsultingDraft) => void;
  onPreview: () => void;
  onPrint: () => void;
  onMember: () => void;
}) {
  const { t } = useTranslation();
  const banks = useCommonCodes(BANK_CODES);
  /** The contract keeps the bank by its name. */
  const bankNames = banks.map((bank) => bank.label);
  if (values.bank && !bankNames.includes(values.bank)) bankNames.push(values.bank);

  return (
    <>
      <section>
        <SubTitle number={1} title={cc('draftTitle')}>
          <ActionButton intent="quaternary" appearance="outlined" onClick={onPreview}>
            {t('trade.common.preview')}
          </ActionButton>
          <ActionButton intent="quaternary" appearance="outlined" onClick={onPrint}>
            {t('trade.common.print')}
          </ActionButton>
        </SubTitle>
        {locked && (
          <div className={styles.lockNote}>
            <LockOutlined /> {bc('draft.locked')}
          </div>
        )}
        <div className={form.table}>
          <div className={form.row}>
            <Field label={bc('contractNo')}>{d.srvcCtrtNo || '-'}</Field>
            <Field label={cc('contractDate')}>
              <AppDatePicker
                className={styles.date}
                aria-label={cc('contractDate')}
                format="DD-MM-YYYY"
                placeholder="DD-MM-YYYY"
                disabled={!editable}
                value={values.contractDate}
                onChange={(contractDate) => onChange({ ...values, contractDate })}
              />
            </Field>
          </div>
          <div className={form.row}>
            <Field label={bc('documentNo')} required error={errors.docNo}>
              <TextInput
                aria-label={bc('documentNo')}
                maxLength={50}
                disabled={!editable}
                status={errors.docNo ? 'error' : undefined}
                value={values.docNo}
                onChange={(e) => onChange({ ...values, docNo: e.target.value })}
              />
            </Field>
          </div>
        </div>
      </section>

      <section>
        <h4>{cc('counterpartyInfo')}</h4>
        <div className={form.table}>
          <div className={form.row}>
            <Field label={bc('counterparty')}>
              <CounterpartyText detail={d} member={member} withPhone onMember={onMember} />
            </Field>
          </div>
          <div className={form.row}>
            <Field label={cc('bank')} required error={errors.bank}>
              {banks.length > 0 ? (
                <AppSelect<string>
                  className={styles.wideSelect}
                  aria-label={cc('bank')}
                  showSearch
                  placeholder={cc('select')}
                  disabled={!editable}
                  status={errors.bank ? 'error' : undefined}
                  value={values.bank || undefined}
                  options={bankNames.map((name) => ({ value: name, label: name }))}
                  onChange={(bank) => onChange({ ...values, bank })}
                />
              ) : (
                <TextInput
                  aria-label={cc('bank')}
                  maxLength={100}
                  disabled={!editable}
                  status={errors.bank ? 'error' : undefined}
                  value={values.bank}
                  onChange={(e) => onChange({ ...values, bank: e.target.value })}
                />
              )}
            </Field>
            <Field label={cc('accountNo')} required error={errors.accountNo}>
              <TextInput
                aria-label={cc('accountNo')}
                maxLength={50}
                disabled={!editable}
                status={errors.accountNo ? 'error' : undefined}
                value={values.accountNo}
                onChange={(e) => onChange({ ...values, accountNo: e.target.value })}
              />
            </Field>
          </div>
        </div>
      </section>

      <section>
        <ConsultingTargets
          npls={d.npls}
          lot={lotOf(d, application)}
          collaterals={application?.collaterals}
          title={(summary) => cc('targets', { summary })}
        />
      </section>

      <section>
        <h4>{cc('reportDeadline')}</h4>
        <div className={form.table}>
          <div className={form.row}>
            <Field label={cc('issueDeadline')}>{issueDeadline(values.contractDate)}</Field>
          </div>
        </div>
      </section>
    </>
  );
}
