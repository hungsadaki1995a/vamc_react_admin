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
import type { BrokerageContract, BrokerageKind } from '@/api/trade/brokerage-contract-api';
import { TRADE_CONTRACT_KIND, tradeProcessCode } from '@/api/trade/trade-api';
import ApprovalDecisionPopup from '@/features/approval/_shared/ApprovalDecisionPopup';
import ApprovalRequestPopup from '@/features/approval/_shared/ApprovalRequestPopup';
import AssignOfficerPopup from '@/features/approval/_shared/AssignOfficerPopup';
import MemberDetailModal from '@/features/member/member-list/MemberDetailModal';
import { memberItemFor } from '@/features/member/member-list/use-members';
import { errorMessage } from '@/utils/system-utils';
import { CollapsibleBlock, Field } from './ApplicationFields';
import { common, dateText, moneyText } from './application-display';
import {
  ContractFile,
  ContractStepper,
  ContractSummary,
  CounterpartyText,
  FeeScheduleTable,
  LaterStep,
  SubTitle,
} from './BrokerageContractParts';
import BrokerageContractView from './BrokerageContractView';
import type { ContractFocus } from './BrokerageContractForm';
import BrokerageContractHistory from './BrokerageContractHistory';
import {
  CONTRACT_STEPS,
  approvalRoundText,
  approvalRounds,
  bc,
  counterpartyName,
  currentStepIndex,
  documentState,
  draftState,
  draftingRoundText,
  finalState,
  isMasterAnnex,
  periodRuleText,
  priceLabel,
  progressText,
  remainingBadge,
  targetLines,
} from './brokerage-contract-display';
import { feeSchedule, feeText } from './brokerage-contract-form';
import {
  anyDate,
  approvedOn,
  discontinuationText,
  isExpired,
  isStepReached,
  rejectionText,
  stepPhase,
  terminationReasonCode,
  terminationReasonText,
} from './sale-contract-display';
import { SaleFeeBlock, SaleProgressBlock, SaleTerminationBlock } from './SaleContractBlocks';
import { Note, RejectionRow } from './SaleContractParts';
import {
  useBrokerageContract,
  useBrokerageMember,
  useRequestBrokerageApproval,
} from './use-brokerage-contracts';
import { useContractFiles } from './use-contract-files';
import { useContractAnnexes } from './use-sale-contract';
import { useStepBlocks } from './use-step-blocks';
import {
  useChangeContractOfficer,
  useContractApprovalHistories,
} from './use-trade-contract-actions';
import form from './application-form.module.scss';
import parts from './application-parts.module.scss';
import styles from './brokerage-contract.module.scss';

// Debt Purchase / Sale Brokerage Contract Details (VPA050201P02 / VPA050202P02, Figma 5029:168240 and
// 5029:182628 … 5029:181102, policies 5029:168659 / 5029:177956). Read only apart from the approval requests and,
// on a purchase contract, the approver's decision (a sale contract is decided on the Approval Management page);
// [Edit] hands over to Edit (…P01).

interface Props {
  kind: BrokerageKind;
  id: string;
  canWrite: boolean;
  onClose: () => void;
  /** `focus`: the block Edit opens on. */
  onEdit: (focus?: ContractFocus) => void;
}

export default function BrokerageContractDetail(props: Props) {
  const { t } = useTranslation();
  const { data, isFetching, isError } = useBrokerageContract(props.kind, props.id);
  const detail = data && data.srvcCtrtCd === props.id ? data : undefined;

  if (!detail) {
    return (
      <Popup
        open
        width={1200}
        title={bc(`${props.kind}.detailTitle`)}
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
  | 'draft'
  | 'termination'
  | 'approve'
  | 'reject'
  | 'preview'
  | 'print'
  | 'terminationPreview'
  | 'terminationPrint';

function Details({
  kind,
  id,
  detail: d,
  canWrite,
  onClose,
  onEdit,
}: Props & { detail: BrokerageContract }) {
  const { t } = useTranslation();
  const { toast } = useNotify();
  const title = bc(`${kind}.detailTitle`);
  const sale = kind === 'sale';
  const member = useBrokerageMember(kind, id).data ?? undefined;
  const histories = useContractApprovalHistories(TRADE_CONTRACT_KIND[kind], id).data ?? [];
  const { annexes, loading: loadingAnnexes } = useContractAnnexes(d);
  const request = useRequestBrokerageApproval();
  const changeOfficer = useChangeContractOfficer();
  const files = useContractFiles();
  const current = currentStepIndex(d);
  const discontinued = d.progressLabelCd === 'DISCONTINUED';
  /** Past its end date: the termination confirmation is open next to the current step. */
  const expired = sale && isExpired(d);
  const blocks = useStepBlocks(sale && discontinued ? 3 : current, expired ? 3 : undefined);
  const [sub, setSub] = useState<SubPopup | null>(null);
  /** The extension annex whose approval is being requested. */
  const [annexRequest, setAnnexRequest] = useState<BrokerageContract | null>(null);
  const close = () => setSub(null);

  const actions = d.availableActions ?? [];
  const annex = isMasterAnnex(d.ctrtSeCd);
  const writing = d.documentCd === 'DRAFT_CONTRACT';
  const inApproval = writing && d.documentStatusCd === 'IN_APPROVAL';
  const draft = documentState(draftState(d));
  const approved = draftState(d) === 'APPROVED';
  const signing = finalState(d);
  const final = documentState(signing)!;
  const schedule = feeSchedule(d.feeTerms);
  const rounds = approvalRounds(histories, tradeProcessCode(kind, 'CTRT'));
  // The session [Approve] / [Reject] act on here; none on a sale contract.
  const decisionId = !sale && actions.includes('DECIDE') ? d.openAtrzHstryId : undefined;
  const termination = d.termination;
  // A discontinued sale contract still has its termination confirmation to write.
  const canEdit =
    canWrite &&
    (sale || !discontinued) &&
    d.progressLabelCd !== 'BROKERAGE_COMPLETED' &&
    (!d.availableActions ||
      actions.some((action) => action !== 'DECIDE' && (!sale || action !== 'CHANGE_OFFICER')));
  const days = sale && current === 1 && (d.remainingDays ?? 31) <= 30 ? remainingBadge(d) : null;

  /** The request carries no body: it uses what was saved in Edit. */
  const requestDraft = () => {
    if (!d.ctrDocNum) toast.error(bc('errors.saveDocumentNoFirst'));
    else if (!d.atrzEmpNo) toast.error(bc('errors.saveApproverFirst'));
    else setSub('draft');
  };

  const requestAnnex = (target: BrokerageContract) => {
    if (!target.atrzEmpNo) toast.error(bc('errors.saveApproverFirst'));
    else setAnnexRequest(target);
  };

  const requestTermination = () => {
    if (!termination?.atrzEmpNo) toast.error(bc('errors.saveApproverFirst'));
    else setSub('termination');
  };

  const send = async (target: 'draft' | 'termination', contractId = id) => {
    await request.mutateAsync({ kind, id: contractId, target });
    toast.success(bc('messages.requested'));
    close();
    setAnnexRequest(null);
  };

  const onOfficer = async (empNo: string) => {
    try {
      await changeOfficer.mutateAsync({ kind: TRADE_CONTRACT_KIND[kind], ctrtCd: id, empNo });
      toast.success(t('messages.trade.officerChanged'));
      close();
    } catch (error) {
      toast.error(errorMessage(error));
    }
  };

  const block = (index: number, children: ReactNode, badge?: ReactNode, action?: ReactNode) => {
    const reached = sale ? isStepReached(d, index) : index <= current;
    const purchasePhase = index > current ? 'disabled' : index < current ? 'completed' : 'current';
    return (
      <CollapsibleBlock
        key={index}
        blockRef={blocks.keepRef(index)}
        number={index + 1}
        title={progressText(CONTRACT_STEPS[index])}
        phase={sale ? (reached ? stepPhase(d, index) : 'disabled') : purchasePhase}
        disabled={!reached}
        badge={badge}
        action={action}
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
      {decisionId && (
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
        <ActionButton intent="primary" appearance="filled" onClick={() => onEdit()}>
          {t('common.edit')}
        </ActionButton>
      )}
    </div>
  );

  const targetDetails = [
    { label: bc('contractNo'), value: d.srvcCtrtNo || d.srvcCtrtCd },
    { label: bc('counterparty'), value: counterpartyName(d, member) },
    { label: priceLabel(kind), value: moneyText(d.prpPrc, d.crncCd) },
  ];

  const draftSection = (number: number) => (
    <section>
      <SubTitle number={number} title={bc(annex ? 'draft.annexTitle' : 'draft.title')}>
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
      {sale && approved && (
        <Note icon="done">
          {bc('draft.lockedApproved', { date: approvedOn(rounds, d.sgnRqstDt) })}
        </Note>
      )}
      <div className={form.table}>
        <div className={form.row}>
          <Field label={bc('counterparty')}>
            <CounterpartyText detail={d} member={member} onMember={() => setSub('member')} />
          </Field>
        </div>
        <div className={form.row}>
          <Field label={bc('targets')}>
            {targetLines(kind, d).length
              ? targetLines(kind, d).map((line) => <div key={line}>{line}</div>)
              : '-'}
          </Field>
        </div>
        <div className={form.row}>
          <Field label={priceLabel(kind)}>{moneyText(d.prpPrc, d.crncCd)}</Field>
        </div>
        {annex && (
          <div className={form.row}>
            <Field label={bc('masterAgreementNo')}>{d.baseCtrtNo || '-'}</Field>
          </div>
        )}
        <div className={form.row}>
          <Field label={bc('brokerageFee')}>
            <span className={styles.inline}>
              {feeText(d.feeTerms)}
              {d.feeTerms?.feeYn === 'Y' && d.feeTerms.feeUnfxYn === 'Y' && (
                <span className={styles.faint}>{bc('fee.notYetFixed')}</span>
              )}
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
        {!annex && (
          <div className={form.row}>
            <Field label={bc('contractPeriod')}>{periodRuleText(kind)}</Field>
          </div>
        )}
        <div className={form.row}>
          <Field label={bc('approval.history')}>
            {rounds.length === 0 && !writing ? (
              '-'
            ) : rounds.length === 0 ? (
              <span className={styles.inline}>
                {draftingRoundText(d.tkcgEmpNm)}
                {draft?.code === 'REJECTED' && (
                  <StatusBadge color={draft.color}>{draft.text}</StatusBadge>
                )}
              </span>
            ) : (
              rounds.map((item, index) => (
                <div key={item.atrzHstryId}>
                  {approvalRoundText(item, index, d.tkcgEmpNm, !sale)}
                </div>
              ))
            )}
          </Field>
        </div>
        {sale && <RejectionRow text={rejectionText(rounds)} />}
      </div>
    </section>
  );

  const finalSection = (number: number) => (
    <section>
      <SubTitle number={number} title={bc('final.title')}>
        {approved && printButtons}
      </SubTitle>
      <div className={form.table}>
        <div className={form.row}>
          <Field label={bc('status')}>
            <span className={styles.inline}>
              <StatusBadge color={final.color}>{final.text}</StatusBadge>
              {!approved && <span className={styles.faint}>{bc('final.afterDraft')}</span>}
              {signing === 'AWAITING_SIGNATURE' && d.sgnRqstDt && (
                <span className={styles.faint}>
                  {bc(sale ? 'final.requested' : 'approval.requested', {
                    date: dateText(d.sgnRqstDt),
                  })}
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
  );

  // A sale contract puts the signed contract first once the draft is approved.
  const signedFirst = sale && approved;
  const stepOne = signedFirst ? (
    <>
      {finalSection(1)}
      {draftSection(2)}
    </>
  ) : (
    <>
      {draftSection(1)}
      {finalSection(2)}
    </>
  );

  const laterStep = (index: 1 | 2 | 3) => (
    <LaterStep detail={d} index={index} onPreview={files.preview} onDownload={files.download} />
  );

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

          <ContractSummary
            kind={kind}
            detail={d}
            member={member}
            onStaff={
              canWrite && actions.includes('CHANGE_OFFICER') ? () => setSub('officer') : undefined
            }
          />
          <ContractStepper kind={kind} detail={d} onSelect={blocks.goTo} />

          {discontinued && !sale && (
            <div className={form.table}>
              <div className={form.row}>
                <Field label={common('detail.discontinuationReason')}>
                  <div className={parts.pre}>{d.discontinuation?.reason || '-'}</div>
                </Field>
              </div>
            </div>
          )}

          {block(0, stepOne)}
          {block(
            1,
            sale ? (
              <SaleProgressBlock
                detail={d}
                annexes={annexes}
                loading={loadingAnnexes}
                canWrite={canWrite}
                onRequestAnnex={requestAnnex}
                onPreview={files.preview}
                onDownload={files.download}
              />
            ) : (
              laterStep(1)
            ),
            days && <StatusBadge color={days.color}>{days.text}</StatusBadge>,
            sale && canWrite && d.extensionAvailable && actions.includes('CREATE_ANNEX') && (
              <ActionButton
                intent="quaternary"
                appearance="outlined"
                onClick={() => onEdit('annex')}
              >
                {bc('documents.EXTENSION_ANNEX')}
              </ActionButton>
            ),
          )}
          {block(2, sale ? <SaleFeeBlock detail={d} annexes={annexes} /> : laterStep(2))}
          {block(
            3,
            sale ? (
              <SaleTerminationBlock
                detail={d}
                histories={histories}
                canWrite={canWrite}
                onRequest={requestTermination}
                onSheet={(print) => setSub(print ? 'terminationPrint' : 'terminationPreview')}
                onPreview={files.preview}
                onDownload={files.download}
              />
            ) : (
              <section>
                {canWrite && actions.includes('REQUEST_TERMINATION_APPROVAL') && (
                  <div className={styles.inline}>
                    <ActionButton
                      intent="secondary"
                      appearance="outlined"
                      onClick={() => setSub('termination')}
                    >
                      {t('trade.common.requestApproval')}
                    </ActionButton>
                  </div>
                )}
                {laterStep(3)}
              </section>
            ),
          )}
        </div>
      </Popup>

      {sub === 'history' && (
        <BrokerageContractHistory
          kind={kind}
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
        <BrokerageContractView
          kind={kind}
          detail={d}
          member={member}
          terms={d.feeTerms}
          documentNo={d.ctrDocNum}
          print={sub === 'print'}
          onClose={close}
        />
      )}
      {(sub === 'terminationPreview' || sub === 'terminationPrint') && (
        <BrokerageContractView
          kind={kind}
          detail={d}
          member={member}
          documentNo={d.ctrDocNum}
          termination={{
            reason: terminationReasonText(terminationReasonCode(d)),
            endDate: anyDate(termination?.endDmy),
            discontinuation: discontinued ? discontinuationText(d) : undefined,
          }}
          print={sub === 'terminationPrint'}
          onClose={close}
        />
      )}
      {sub === 'officer' && (
        <AssignOfficerPopup
          atrzProcCd={tradeProcessCode(kind, 'RCPT')}
          stpNo={RECEIPT_OFFICER_STEP}
          title={t('trade.common.changeOfficerTitle')}
          confirmText={t('trade.common.change')}
          details={targetDetails}
          currentEmpNo={d.tkcgEmpNo}
          submitting={changeOfficer.isPending}
          onSubmit={(empNo) => void onOfficer(empNo)}
          onClose={close}
        />
      )}
      {sub === 'draft' && d.atrzEmpNo && (
        <ApprovalRequestPopup
          atrzProcCd={tradeProcessCode(kind, 'CTRT')}
          storedApprover={{ empNo: d.atrzEmpNo, name: d.atrzEmpNm || d.atrzEmpNo }}
          details={targetDetails}
          onSubmit={() => send('draft')}
          onClose={close}
        />
      )}
      {annexRequest?.atrzEmpNo && (
        <ApprovalRequestPopup
          atrzProcCd={tradeProcessCode(kind, 'ANX')}
          storedApprover={{
            empNo: annexRequest.atrzEmpNo,
            name: annexRequest.atrzEmpNm || annexRequest.atrzEmpNo,
          }}
          details={[
            ...targetDetails.slice(0, 2),
            {
              label: bc('salePrice'),
              value: moneyText(annexRequest.prpPrc, annexRequest.crncCd),
            },
          ]}
          onSubmit={() => send('draft', annexRequest.srvcCtrtCd)}
          onClose={() => setAnnexRequest(null)}
        />
      )}
      {sub === 'termination' && termination?.atrzEmpNo && (
        <ApprovalRequestPopup
          atrzProcCd={tradeProcessCode(kind, 'END')}
          storedApprover={{
            empNo: termination.atrzEmpNo,
            name: termination.atrzEmpNm || termination.atrzEmpNo,
          }}
          details={targetDetails}
          onSubmit={() => send('termination')}
          onClose={close}
        />
      )}
      {(sub === 'approve' || sub === 'reject') && decisionId && (
        <ApprovalDecisionPopup
          atrzHstryId={decisionId}
          mode={sub}
          details={targetDetails}
          target={d.srvcCtrtNo}
          onClose={close}
        />
      )}
      {/* Read by the approval tests and hand-offs: which contract is open. */}
      <span hidden data-record-key={d.srvcCtrtCd} />
    </>
  );
}
