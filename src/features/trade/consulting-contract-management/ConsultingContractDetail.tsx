import { useState } from 'react';
import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { LockOutlined } from '@ant-design/icons';
import ActionButton from '@/components/common/actions/ActionButton';
import StatusBadge from '@/components/common/badge/StatusBadge';
import LoadingSpinner from '@/components/common/loading/LoadingSpinner';
import Popup from '@/components/common/popup/Popup';
import { useNotify } from '@/hooks/use-notify';
import { RECEIPT_OFFICER_STEP } from '@/api/common/approval-api';
import type { ConsultingContract } from '@/api/trade/consulting-contract-api';
import { tradeProcessCode } from '@/api/trade/trade-api';
import { CONSULTING_REPORT_PROCESS } from '@/api/trade/trade-contract-api';
import ApprovalDecisionPopup from '@/features/approval/_shared/ApprovalDecisionPopup';
import ApprovalRequestPopup from '@/features/approval/_shared/ApprovalRequestPopup';
import AssignOfficerPopup from '@/features/approval/_shared/AssignOfficerPopup';
import MemberDetailModal from '@/features/member/member-list/MemberDetailModal';
import { memberItemFor } from '@/features/member/member-list/use-members';
import { errorMessage } from '@/utils/system-utils';
import { CollapsibleBlock, Field } from '../_shared/ApplicationFields';
import { common, dateText } from '../_shared/application-display';
import BrokerageContractHistory from '../_shared/BrokerageContractHistory';
import {
  ContractFile,
  CounterpartyText,
  FeeScheduleTable,
  Slashed,
  SubTitle,
} from '../_shared/BrokerageContractParts';
import {
  approvalRoundText,
  approvalRounds,
  bc,
  documentState,
  draftState,
  draftingRoundText,
  finalState,
} from '../_shared/brokerage-contract-display';
import { feeSchedule, feeText } from '../_shared/brokerage-contract-form';
import {
  discontinuationText,
  terminationReasonCode,
  terminationReasonText,
} from '../_shared/sale-contract-display';
import { TerminationBlock } from '../_shared/SaleContractBlocks';
import {
  useBrokerageMember,
  useRequestBrokerageApproval,
} from '../_shared/use-brokerage-contracts';
import { useContractFiles } from '../_shared/use-contract-files';
import { useStepBlocks } from '../_shared/use-step-blocks';
import { useTradeApplication } from '../_shared/use-trade-applications';
import {
  useAssignConsultant,
  useChangeContractOfficer,
  useContractApprovalHistories,
  useRequestReportApproval,
} from '../_shared/use-trade-contract-actions';
import {
  STEPS,
  activeStep,
  cc,
  feeSummary,
  payments,
  progressText,
  stepPhase,
  subjectParts,
} from './consulting-contract-display';
import { ConsultingStepper, ConsultingSummary, PaymentTable } from './ConsultingContractParts';
import ConsultingContractView from './ConsultingContractView';
import { FollowUps, ReportFee, ReportView } from './ConsultingSteps';
import { useConsultingContract } from './use-consulting-contracts';
import form from '../_shared/application-form.module.scss';
import parts from '../_shared/application-parts.module.scss';
import styles from '../_shared/brokerage-contract.module.scss';

// Consulting Contract Details (VPA050203P02, Figma 5029:185616, policies 5029:186290). Read only apart from the
// approval requests and the approver's decision; [Edit] hands over to Edit (VPA050203P01).

interface Props {
  id: string;
  canWrite: boolean;
  onClose: () => void;
  onEdit: () => void;
}

export default function ConsultingContractDetail(props: Props) {
  const { t } = useTranslation();
  const { data, isFetching, isError } = useConsultingContract(props.id);
  const detail = data && data.srvcCtrtCd === props.id ? data : undefined;

  if (!detail) {
    return (
      <Popup
        open
        width={1200}
        title={cc('detailTitle')}
        onCancel={props.onClose}
        cancelText={t('messages.dialog.close')}
      >
        <LoadingSpinner spinning={isFetching}>
          <div style={{ minHeight: 240 }}>{isError ? bc('loadFailed') : null}</div>
        </LoadingSpinner>
      </Popup>
    );
  }
  return <Details key={props.id} detail={detail} {...props} />;
}

type SubPopup =
  | 'history'
  | 'member'
  | 'officer'
  | 'consultant'
  | 'draft'
  | 'report'
  | 'termination'
  | 'approve'
  | 'reject'
  | 'preview'
  | 'print'
  | 'terminationPreview'
  | 'terminationPrint';

function Details({
  id,
  detail: d,
  canWrite,
  onClose,
  onEdit,
}: Props & { detail: ConsultingContract }) {
  const { t } = useTranslation();
  const { toast } = useNotify();
  const title = cc('detailTitle');
  const member = useBrokerageMember('consulting', id).data ?? undefined;
  // The application names the LOT and the consulting item of the contract.
  const application = useTradeApplication('consulting', d.srvcAplyId ?? null).data ?? undefined;
  const histories = useContractApprovalHistories('consulting-contracts', id).data ?? [];
  const request = useRequestBrokerageApproval();
  const requestReport = useRequestReportApproval();
  const changeOfficer = useChangeContractOfficer();
  const assignConsultant = useAssignConsultant();
  const files = useContractFiles();
  const blocks = useStepBlocks(activeStep(d));
  const [sub, setSub] = useState<SubPopup | null>(null);
  const close = () => setSub(null);

  const actions = d.availableActions ?? [];
  const can = (action: string) => canWrite && actions.includes(action);
  const discontinued = d.progressLabelCd === 'DISCONTINUED';
  const writing = d.documentCd === 'DRAFT_CONTRACT';
  const inApproval = writing && d.documentStatusCd === 'IN_APPROVAL';
  const draft = documentState(draftState(d));
  const approved = draftState(d) === 'APPROVED';
  const signing = finalState(d);
  const final = documentState(signing)!;
  const schedule = feeSchedule(d.feeTerms, 'RPT');
  const subject = subjectParts(d, application);
  const advance = payments(d).afterExecution;
  const rounds = approvalRounds(histories, tradeProcessCode('consulting', 'CTRT'));
  const sessionId = d.openAtrzHstryId;
  const termination = d.termination;
  const closed = d.ctrtSttsCd === 'CMPTN' || d.ctrtSttsCd === 'CNCLN';
  const canEdit =
    canWrite &&
    (d.availableActions
      ? actions.some(
          (action) =>
            action !== 'DECIDE' &&
            action !== 'CHANGE_OFFICER' &&
            action !== 'PREVIEW_TERMINATION' &&
            action !== 'REQUEST_DRAFT_APPROVAL' &&
            action !== 'REQUEST_REPORT_APPROVAL' &&
            action !== 'REQUEST_TERMINATION_APPROVAL',
        )
      : !closed);

  /** The request carries no body: it uses what was saved in Edit. */
  const requestDraft = () => {
    if (!d.ctrDocNum) toast.error(bc('errors.saveDocumentNoFirst'));
    else if (!d.atrzEmpNo) toast.error(bc('errors.saveApproverFirst'));
    else setSub('draft');
  };

  const requestTermination = () => {
    if (!termination?.atrzEmpNo) toast.error(bc('errors.saveApproverFirst'));
    else setSub('termination');
  };

  const send = async (target: 'draft' | 'termination') => {
    await request.mutateAsync({ kind: 'consulting', id, target });
    toast.success(bc('messages.requested'));
    close();
  };

  const sendReport = async () => {
    await requestReport.mutateAsync({ ctrtCd: id });
    toast.success(bc('messages.requested'));
    close();
  };

  const onOfficer = async (empNo: string) => {
    try {
      await changeOfficer.mutateAsync({ kind: 'consulting-contracts', ctrtCd: id, empNo });
      toast.success(t('messages.trade.officerChanged'));
      close();
    } catch (error) {
      toast.error(errorMessage(error));
    }
  };

  const onConsultant = async (empNo: string) => {
    try {
      await assignConsultant.mutateAsync({ ctrtCd: id, empNo });
      toast.success(t('messages.trade.consultantAssigned'));
      close();
    } catch (error) {
      toast.error(errorMessage(error));
    }
  };

  const block = (index: number, children: ReactNode) => {
    const disabled = stepPhase(d, index) === 'disabled';
    return (
      <CollapsibleBlock
        key={index}
        blockRef={blocks.keepRef(index)}
        number={index + 1}
        title={progressText(STEPS[index])}
        phase={stepPhase(d, index)}
        disabled={disabled}
        open={blocks.isOpen(index)}
        onToggle={() => blocks.toggle(index)}
      >
        {children}
      </CollapsibleBlock>
    );
  };

  const printButtons = (
    <>
      <ActionButton intent="quaternary" appearance="outlined" onClick={() => setSub('preview')}>
        {t('trade.common.preview')}
      </ActionButton>
      <ActionButton intent="quaternary" appearance="outlined" onClick={() => setSub('print')}>
        {t('trade.common.print')}
      </ActionButton>
    </>
  );

  const footer = (
    <div className={parts.footer}>
      <ActionButton intent="primary" appearance="outlined" onClick={onClose}>
        {t('messages.dialog.close')}
      </ActionButton>
      {actions.includes('DECIDE') && sessionId && (
        <>
          <ActionButton intent="danger" appearance="outlined" onClick={() => setSub('reject')}>
            {t('trade.common.reject')}
          </ActionButton>
          <ActionButton intent="primary" appearance="filled" onClick={() => setSub('approve')}>
            {t('trade.common.approve')}
          </ActionButton>
        </>
      )}
      {canEdit && (
        <ActionButton intent="primary" appearance="filled" onClick={onEdit}>
          {t('common.edit')}
        </ActionButton>
      )}
    </div>
  );

  const approvalDetails = [
    { label: bc('contractNo'), value: d.srvcCtrtNo || d.srvcCtrtCd },
    { label: bc('counterparty'), value: d.mbrNm || d.companyNm || '-' },
    { label: cc('consultingFee'), value: feeSummary(d).value },
  ];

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

          <ConsultingSummary
            detail={d}
            onStaff={can('CHANGE_OFFICER') ? () => setSub('officer') : undefined}
          />
          <ConsultingStepper detail={d} onSelect={blocks.goTo} />

          {discontinued && (
            <div className={form.table}>
              <div className={form.row}>
                <Field label={common('detail.discontinuationReason')}>
                  <div className={parts.pre}>{d.discontinuation?.reason || '-'}</div>
                </Field>
              </div>
            </div>
          )}

          {block(
            0,
            <>
              <section>
                <SubTitle number={1} title={cc('draftTitle')}>
                  {printButtons}
                  {canWrite && writing && !discontinued && (
                    <ActionButton
                      intent="secondary"
                      appearance="outlined"
                      disabled={inApproval || !actions.includes('REQUEST_DRAFT_APPROVAL')}
                      onClick={requestDraft}
                    >
                      {t('trade.common.requestApproval')}
                    </ActionButton>
                  )}
                </SubTitle>
                {inApproval && (
                  <div className={styles.lockNote}>
                    <LockOutlined /> {bc('draft.locked')}
                  </div>
                )}
                <div className={form.table}>
                  <div className={form.row}>
                    <Field label={bc('counterparty')}>
                      <CounterpartyText
                        detail={d}
                        member={member}
                        withPhone
                        onMember={() => setSub('member')}
                      />
                    </Field>
                  </div>
                  <div className={form.row}>
                    <Field label={cc('bank')}>{d.feeBnkNam || '-'}</Field>
                    <Field label={cc('accountNo')}>{d.feeAccNum || '-'}</Field>
                  </div>
                  <div className={form.row}>
                    <Field label={cc('subjectAndScope')}>
                      <Slashed items={subject} />
                    </Field>
                  </div>
                  <div className={form.row}>
                    <Field label={cc('reportDeadlineArticle')}>{cc('withinContractDate')}</Field>
                    <Field label={t('trade.common.consultant')}>
                      {can('ASSIGN_CONSULTANT') ? (
                        <button
                          type="button"
                          className={styles.link}
                          onClick={() => setSub('consultant')}
                        >
                          {d.cnsltEmpNm || d.cnsltEmpNo || cc('selectConsultant')}
                        </button>
                      ) : (
                        d.cnsltEmpNm || d.cnsltEmpNo || '-'
                      )}
                    </Field>
                  </div>
                  <div className={form.row}>
                    <Field label={cc('advisoryFeeArticle')}>
                      <span className={styles.inline}>
                        {feeText(d.feeTerms)}
                        {d.feeTerms?.feeYn === 'N' && (
                          <span className={styles.faint}>{d.feeTerms.feeExmptRsn}</span>
                        )}
                      </span>
                    </Field>
                  </div>
                  {schedule.rows.length > 0 && (
                    <div className={form.row}>
                      <Field label={bc('paymentSchedule')}>
                        <FeeScheduleTable {...schedule} />
                      </Field>
                    </div>
                  )}
                  {d.feeTerms?.feeYn === 'Y' && d.feeTerms.payTermNote && (
                    <div className={form.row}>
                      <Field label={bc('paymentNote')}>
                        <div className={parts.pre}>{d.feeTerms.payTermNote}</div>
                      </Field>
                    </div>
                  )}
                  <div className={form.row}>
                    <Field label={bc('approval.history')}>
                      {rounds.length === 0 && !writing ? (
                        '-'
                      ) : rounds.length === 0 ? (
                        <span className={styles.inline}>
                          {draftingRoundText(d.tkcgEmpNm, d.atrzEmpNm)}
                          {draft?.code === 'REJECTED' && (
                            <StatusBadge color={draft.color}>{draft.text}</StatusBadge>
                          )}
                        </span>
                      ) : (
                        rounds.map((item, index) => (
                          <div key={item.atrzHstryId}>
                            {approvalRoundText(item, index, d.tkcgEmpNm)}
                          </div>
                        ))
                      )}
                    </Field>
                  </div>
                </div>
              </section>

              <section>
                <SubTitle number={2} title={bc('final.title')}>
                  {approved && printButtons}
                </SubTitle>
                <div className={form.table}>
                  <div className={form.row}>
                    <Field label={bc('status')}>
                      <span className={styles.inline}>
                        <StatusBadge color={final.color}>{final.text}</StatusBadge>
                        {!approved && (
                          <span className={styles.faint}>{bc('final.afterDraft')}</span>
                        )}
                        {signing === 'AWAITING_SIGNATURE' && d.sgnRqstDt && (
                          <span className={styles.faint}>
                            {bc('approval.requested', { date: dateText(d.sgnRqstDt) })}
                          </span>
                        )}
                      </span>
                    </Field>
                  </div>
                  <div className={form.row}>
                    <Field label={bc('final.executedCopy')}>
                      <ContractFile
                        file={d.executedCopy}
                        onPreview={files.preview}
                        onDownload={files.download}
                      />
                    </Field>
                    <Field label={bc('final.signatory')}>{d.sgntrEmpNm || '-'}</Field>
                  </div>
                  <div className={form.row}>
                    <Field label={bc('final.approvalDate')}>{dateText(d.sgnAprvDt)}</Field>
                  </div>
                </div>
              </section>

              {advance.length > 0 && (
                <section>
                  <SubTitle
                    number={3}
                    title={cc(
                      advance[0].key === 'advance'
                        ? 'advanceConfirmation'
                        : 'feeConfirmationAfterExecution',
                    )}
                  />
                  <div className={form.table}>
                    <div className={form.row}>
                      <Field label={cc('paymentConfirmation')}>
                        <PaymentTable rows={advance} paidLabel={bc('actions.PAID')} />
                      </Field>
                    </div>
                  </div>
                </section>
              )}
            </>,
          )}

          {block(
            1,
            <>
              <ReportView
                detail={d}
                onRequest={can('REQUEST_REPORT_APPROVAL') ? () => setSub('report') : undefined}
                onPreview={files.preview}
                onDownload={files.download}
              />
              <ReportFee detail={d} />
            </>,
          )}
          {block(2, <FollowUps detail={d} onPreview={files.preview} />)}
          {block(
            3,
            <TerminationBlock
              kind="consulting"
              detail={d}
              histories={histories}
              canWrite={canWrite}
              onRequest={requestTermination}
              onSheet={(print) => setSub(print ? 'terminationPrint' : 'terminationPreview')}
              onPreview={files.preview}
              onDownload={files.download}
            />,
          )}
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
          detail={d}
          member={member}
          application={application}
          print={sub === 'print'}
          onClose={close}
        />
      )}
      {(sub === 'terminationPreview' || sub === 'terminationPrint') && (
        <ConsultingContractView
          detail={d}
          member={member}
          application={application}
          termination={{
            reason: terminationReasonText(terminationReasonCode(d)),
            discontinuation: discontinued ? discontinuationText(d) : undefined,
          }}
          print={sub === 'terminationPrint'}
          onClose={close}
        />
      )}
      {sub === 'officer' && (
        <AssignOfficerPopup
          atrzProcCd={tradeProcessCode('consulting', 'RCPT')}
          stpNo={RECEIPT_OFFICER_STEP}
          title={t('trade.common.changeOfficerTitle')}
          confirmText={t('trade.common.change')}
          details={approvalDetails}
          currentEmpNo={d.tkcgEmpNo}
          submitting={changeOfficer.isPending}
          onSubmit={(empNo) => void onOfficer(empNo)}
          onClose={close}
        />
      )}
      {sub === 'consultant' && (
        <AssignOfficerPopup
          atrzProcCd={tradeProcessCode('consulting', 'RCPT')}
          stpNo={RECEIPT_OFFICER_STEP}
          // Any employed staff member but the officer in charge.
          source={{ type: 'employees' }}
          label={t('trade.common.consultant')}
          placeholder={cc('selectConsultant')}
          searchTitle={t('trade.contract.popup.consultantSearch')}
          title={t('trade.contract.popup.assignConsultantTitle')}
          confirmText={t('trade.common.assign')}
          details={approvalDetails}
          currentEmpNo={d.cnsltEmpNo}
          excludeEmpNos={d.tkcgEmpNo ? [d.tkcgEmpNo] : []}
          submitting={assignConsultant.isPending}
          onSubmit={(empNo) => void onConsultant(empNo)}
          onClose={close}
        />
      )}
      {sub === 'draft' && d.atrzEmpNo && (
        <ApprovalRequestPopup
          atrzProcCd={tradeProcessCode('consulting', 'CTRT')}
          storedApprover={{ empNo: d.atrzEmpNo, name: d.atrzEmpNm || d.atrzEmpNo }}
          details={approvalDetails}
          onSubmit={() => send('draft')}
          onClose={close}
        />
      )}
      {sub === 'report' && d.rptpAtrzEmpNo && (
        <ApprovalRequestPopup
          atrzProcCd={CONSULTING_REPORT_PROCESS}
          storedApprover={{ empNo: d.rptpAtrzEmpNo, name: d.rptpAtrzEmpNm || d.rptpAtrzEmpNo }}
          details={approvalDetails}
          onSubmit={sendReport}
          onClose={close}
        />
      )}
      {sub === 'termination' && termination?.atrzEmpNo && (
        <ApprovalRequestPopup
          atrzProcCd={tradeProcessCode('consulting', 'END')}
          storedApprover={{
            empNo: termination.atrzEmpNo,
            name: termination.atrzEmpNm || termination.atrzEmpNo,
          }}
          details={approvalDetails}
          onSubmit={() => send('termination')}
          onClose={close}
        />
      )}
      {(sub === 'approve' || sub === 'reject') && sessionId && (
        <ApprovalDecisionPopup
          atrzHstryId={sessionId}
          mode={sub}
          details={approvalDetails}
          target={d.srvcCtrtNo}
          onClose={close}
        />
      )}
      {/* Read by the approval tests and hand-offs: which contract is open. */}
      <span hidden data-record-key={d.srvcCtrtCd} />
    </>
  );
}
