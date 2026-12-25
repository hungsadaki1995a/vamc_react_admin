import { useEffect, useRef, useState } from 'react';
import type { ReactNode, RefObject } from 'react';
import { useTranslation } from 'react-i18next';
import { LockOutlined } from '@ant-design/icons';
import ActionButton from '@/components/common/actions/ActionButton';
import StatusBadge from '@/components/common/badge/StatusBadge';
import LoadingSpinner from '@/components/common/loading/LoadingSpinner';
import Popup from '@/components/common/popup/Popup';
import { SysNotAvailable } from '@/components/common/sys-ui/SysListUi';
import TextInput from '@/components/inputs/TextInput';
import { useNotify } from '@/hooks/use-notify';
import { approverStepOf } from '@/api/common/approval-api';
import type {
  BrokerageContract,
  BrokerageKind,
  BrokerageMember,
} from '@/api/trade/brokerage-contract-api';
import { TRADE_CONTRACT_KIND, tradeProcessCode } from '@/api/trade/trade-api';
import EmployeeSearchPopup from '@/features/approval/_shared/EmployeeSearchPopup';
import MemberDetailModal from '@/features/member/member-list/MemberDetailModal';
import { memberItemFor } from '@/features/member/member-list/use-members';
import { isSameQuery } from '@/utils/query-utils';
import { errorMessage } from '@/utils/system-utils';
import { CollapsibleBlock, Field, LimitedTextArea, PickInput } from './ApplicationFields';
import { common, moneyText, text } from './application-display';
import {
  ContractBadges,
  ContractStepper,
  ContractSummary,
  CounterpartyText,
  LaterStep,
  SubTitle,
} from './BrokerageContractParts';
import BrokerageContractHistory from './BrokerageContractHistory';
import BrokerageContractView from './BrokerageContractView';
import BrokerageFeeFields from './BrokerageFeeFields';
import ExecutedCopySection from './ExecutedCopySection';
import {
  CONTRACT_STEPS,
  approvalRoundText,
  approvalRounds,
  bc,
  currentStepIndex,
  documentState,
  draftState,
  draftingRoundText,
  isMasterAnnex,
  periodRuleText,
  priceLabel,
  progressText,
  targetLines,
} from './brokerage-contract-display';
import { REASON_MAX, toDraftForm, toDraftRequest, validateDraft } from './brokerage-contract-form';
import type { DraftErrors, DraftForm } from './brokerage-contract-form';
import {
  useBrokerageContract,
  useBrokerageMember,
  useConfirmBrokerageFee,
  useDiscontinueContract,
  useSaveContractDraft,
} from './use-brokerage-contracts';
import { useContractFiles } from './use-contract-files';
import { useStepBlocks } from './use-step-blocks';
import { useContractApprovalHistories } from './use-trade-contract-actions';
import form from './application-form.module.scss';
import parts from './application-parts.module.scss';
import styles from './brokerage-contract.module.scss';

// Edit Debt Purchase / Sale Brokerage Contract (VPA050201P01 / VPA050202P01, Figma 5029:169902 / 5029:178054,
// policies 5029:170653 / 5029:179025): the draft contract with its fee, the fully executed copy and the
// discontinuation. Steps 2–4 show what the server holds.

/** Block the list action button lands on. */
export type ContractFocus = 'draft' | 'final' | 'sale' | 'fee' | 'termination';

const FOCUS_STEP: Record<ContractFocus, number> = {
  draft: 0,
  final: 0,
  sale: 1,
  fee: 2,
  termination: 3,
};

interface Props {
  kind: BrokerageKind;
  id: string;
  canWrite: boolean;
  focus?: ContractFocus;
  /** Back to what was behind Edit: the details, or the list. */
  onClose: () => void;
}

export default function BrokerageContractForm(props: Props) {
  const { t } = useTranslation();
  const { data, isFetching, isError } = useBrokerageContract(props.kind, props.id);
  const detail = data && data.srvcCtrtCd === props.id ? data : undefined;

  if (!detail) {
    return (
      <Popup
        open
        width={1200}
        title={bc(`${props.kind}.editTitle`)}
        onCancel={props.onClose}
        cancelText={t('messages.dialog.cancel')}
      >
        <LoadingSpinner spinning={isFetching}>
          <div style={{ minHeight: 240 }}>{isError ? bc('loadFailed') : null}</div>
        </LoadingSpinner>
      </Popup>
    );
  }
  return <Edit key={props.id} detail={detail} {...props} />;
}

type SubPopup = 'history' | 'member' | 'approver' | 'preview' | 'print';

function Edit({
  kind,
  id,
  detail: d,
  canWrite,
  focus,
  onClose,
}: Props & { detail: BrokerageContract }) {
  const { t } = useTranslation();
  const { toast, dialog } = useNotify();
  const title = bc(`${kind}.editTitle`);
  const member = useBrokerageMember(kind, id).data ?? undefined;
  const histories = useContractApprovalHistories(TRADE_CONTRACT_KIND[kind], id).data ?? [];
  const save = useSaveContractDraft();
  const discontinue = useDiscontinueContract();
  const pay = useConfirmBrokerageFee();
  const files = useContractFiles();

  const [values, setValues] = useState<DraftForm>(() => toDraftForm(d));
  const [errors, setErrors] = useState<DraftErrors>({});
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
  const canUpload = can('UPLOAD_EXECUTED_COPY') || can('REPLACE_EXECUTED_COPY');
  const approved = draftState(d) === 'APPROVED';
  const discontinued = d.progressLabelCd === 'DISCONTINUED';

  const current = currentStepIndex(d);
  const last = Math.max(current, focus ? FOCUS_STEP[focus] : 0);
  const blocks = useStepBlocks(current);
  const finalRef = useRef<HTMLDivElement>(null);

  // [Upload Executed Copy], [Paid], … in the list open Edit on that block.
  useEffect(() => {
    if (!focus || focus === 'draft') return;
    if (FOCUS_STEP[focus] > 0) {
      blocks.goTo(FOCUS_STEP[focus]);
      return;
    }
    const timer = window.setTimeout(() => finalRef.current?.scrollIntoView(), 100);
    return () => window.clearTimeout(timer);
    // Once, when Edit opens.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const change = (next: DraftForm) => {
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
      const unsaved = editable && !isSameQuery(values, toDraftForm(d));
      dialog.confirm({
        content: bc(unsaved ? 'messages.confirmDiscontinueUnsaved' : 'messages.confirmDiscontinue'),
        onOk: async () => {
          const done = await run(
            () => discontinue.mutateAsync({ kind, id, reason: reason.trim() }),
            bc('messages.discontinued'),
          );
          if (done) onClose();
        },
      });
      return;
    }
    const next = validateDraft(values, d);
    setErrors(next);
    if (Object.keys(next).length > 0) return;
    const done = await run(
      () => save.mutateAsync({ kind, id, body: toDraftRequest(values, d) }),
      t('messages.trade.saleSaved'),
    );
    if (done) onClose();
  };

  const onPaid = (feeId: string) =>
    dialog.confirm({
      content: bc('messages.confirmPaid'),
      onOk: async () => {
        await run(() => pay.mutateAsync({ kind, id, feeId }), bc('messages.paid'));
      },
    });

  const footer = (
    <div className={parts.footer}>
      <ActionButton intent="primary" appearance="outlined" onClick={onClose}>
        {t('messages.dialog.cancel')}
      </ActionButton>
      <ActionButton
        intent="primary"
        appearance="filled"
        loading={save.isPending || discontinue.isPending}
        disabled={!editable && !discontinuing}
        onClick={() => void handleSave()}
      >
        {t('common.save')}
      </ActionButton>
    </div>
  );

  const draftAndFinal = (
    <>
      <DraftSection
        kind={kind}
        detail={d}
        member={member}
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
        kind={kind}
        detail={d}
        value={values}
        errors={errors}
        disabled={!editable}
        onChange={change}
      />
      <ApprovalSection
        kind={kind}
        detail={d}
        values={values}
        errors={errors}
        editable={editable}
        rounds={approvalRounds(histories, tradeProcessCode(kind, 'CTRT'))}
        onPick={() => setSub('approver')}
        onClear={() => change({ ...values, approver: null })}
      />
      <FinalSection anchor={finalRef}>
        {approved && canUpload ? (
          <ExecutedCopySection kind={kind} detail={d} number={2} onPreview={files.preview} />
        ) : (
          <section>
            <SubTitle number={2} title={bc('final.title')} />
            <div className={form.table}>
              <div className={form.row}>
                <Field label={bc('final.executedCopy')}>
                  {approved ? (
                    (d.executedCopy?.fileNm ?? '-')
                  ) : (
                    <span className={styles.faint}>{bc('final.enterAfterDraft')}</span>
                  )}
                </Field>
              </div>
            </div>
          </section>
        )}
      </FinalSection>
    </>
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

          <ContractSummary kind={kind} detail={d} member={member} />
          <ContractStepper kind={kind} detail={d} onSelect={blocks.goTo} />

          <div className={form.table}>
            <div className={form.row}>
              <Field label={bc('progressStatus')}>
                <div className={styles.statusRow}>
                  <span className={styles.badges}>
                    <ContractBadges kind={kind} detail={d} />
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

          {last === 0
            ? draftAndFinal
            : CONTRACT_STEPS.map((step, index) => (
                <CollapsibleBlock
                  key={step}
                  blockRef={blocks.keepRef(index)}
                  number={index + 1}
                  title={progressText(step)}
                  phase={index > last ? 'disabled' : index < current ? 'completed' : 'current'}
                  disabled={index > last}
                  open={blocks.isOpen(index)}
                  onToggle={() => blocks.toggle(index)}
                >
                  {index === 0 && draftAndFinal}
                  {index > 0 && (
                    <section>
                      {(index === 1 || index === 3) && (
                        <div>
                          <SysNotAvailable variant="inline">
                            {bc('entryNotAvailable')}
                          </SysNotAvailable>
                        </div>
                      )}
                      <LaterStep
                        detail={d}
                        index={index as 1 | 2 | 3}
                        onPaid={index === 2 && can('CONFIRM_FEE') ? onPaid : undefined}
                        onPreview={files.preview}
                        onDownload={files.download}
                      />
                    </section>
                  )}
                </CollapsibleBlock>
              ))}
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
          terms={
            editable
              ? { ...toDraftRequest(values, d), crncCd: d.feeTerms?.crncCd || d.crncCd }
              : d.feeTerms
          }
          documentNo={editable ? values.docNo.trim() : d.ctrDocNum}
          print={sub === 'print'}
          onClose={close}
        />
      )}
      {sub === 'approver' && (
        <EmployeeSearchPopup
          source={{
            type: 'candidates',
            atrzProcCd: tradeProcessCode(kind, 'CTRT'),
            stpNo: approverStepOf(tradeProcessCode(kind, 'CTRT')),
          }}
          title={t('approval.request.approverSearch')}
          onSelect={(approver) => {
            change({ ...values, approver });
            close();
          }}
          onClose={close}
        />
      )}
    </>
  );
}

/** Scroll target of the Final Contract. */
function FinalSection({
  anchor,
  children,
}: {
  anchor: RefObject<HTMLDivElement | null>;
  children: ReactNode;
}) {
  return <div ref={anchor}>{children}</div>;
}

function DraftSection({
  kind,
  detail: d,
  member,
  values,
  errors,
  editable,
  locked,
  onChange,
  onPreview,
  onPrint,
  onMember,
}: {
  kind: BrokerageKind;
  detail: BrokerageContract;
  member?: BrokerageMember;
  values: DraftForm;
  errors: DraftErrors;
  editable: boolean;
  locked: boolean;
  onChange: (next: DraftForm) => void;
  onPreview: () => void;
  onPrint: () => void;
  onMember: () => void;
}) {
  const { t } = useTranslation();
  const annex = isMasterAnnex(d.ctrtSeCd);
  /** The sale design draws the values it cannot change as disabled inputs. */
  const readOnly = (content: ReactNode) =>
    kind === 'sale' ? <div className={styles.readonlyBox}>{content}</div> : content;
  const preview = (
    <ActionButton intent="quaternary" appearance="outlined" onClick={onPreview}>
      {t('trade.common.preview')}
    </ActionButton>
  );
  const targets = targetLines(kind, d);

  return (
    <section>
      <SubTitle number={1} title={bc(annex ? 'draft.annexTitle' : 'draft.title')}>
        {kind === 'purchase' && preview}
      </SubTitle>
      {locked && (
        <div className={styles.lockNote}>
          <LockOutlined /> {bc('draft.locked')}
        </div>
      )}
      <div className={form.table}>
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
        {annex && (
          <div className={form.row}>
            <Field label={bc('masterAgreementNo')}>{readOnly(d.baseCtrtNo || '-')}</Field>
          </div>
        )}
        <div className={form.row}>
          <Field label={bc('counterparty')}>
            {readOnly(<CounterpartyText detail={d} member={member} onMember={onMember} />)}
          </Field>
        </div>
        <div className={form.row}>
          <Field label={bc('targets')}>
            {readOnly(targets.length ? targets.map((line) => <div key={line}>{line}</div>) : '-')}
          </Field>
        </div>
        <div className={form.row}>
          <Field label={priceLabel(kind)}>{readOnly(moneyText(d.prpPrc, d.crncCd))}</Field>
        </div>
        {!annex && (
          <div className={form.row}>
            <Field label={bc('contractPeriod')}>
              <div className={styles.readonlyBox}>{periodRuleText(kind)}</div>
            </Field>
          </div>
        )}
        {kind === 'sale' && (
          <div className={form.row}>
            <Field label={bc('contract')}>
              <span className={styles.inline}>
                {preview}
                <ActionButton intent="quaternary" appearance="outlined" onClick={onPrint}>
                  {t('trade.common.print')}
                </ActionButton>
              </span>
            </Field>
          </div>
        )}
      </div>
    </section>
  );
}

function ApprovalSection({
  kind,
  detail: d,
  values,
  errors,
  editable,
  rounds,
  onPick,
  onClear,
}: {
  kind: BrokerageKind;
  detail: BrokerageContract;
  values: DraftForm;
  errors: DraftErrors;
  editable: boolean;
  rounds: ReturnType<typeof approvalRounds>;
  onPick: () => void;
  onClear: () => void;
}) {
  const { t } = useTranslation();
  const state = documentState(draftState(d));
  const history =
    rounds.length === 0 && d.documentCd !== 'DRAFT_CONTRACT' ? (
      '-'
    ) : rounds.length === 0 ? (
      <span className={styles.inline}>
        {draftingRoundText(d.tkcgEmpNm)}
        {state?.code === 'REJECTED' && <StatusBadge color={state.color}>{state.text}</StatusBadge>}
      </span>
    ) : (
      rounds.map((item, index) => (
        <div key={item.atrzHstryId}>{approvalRoundText(item, index, d.tkcgEmpNm)}</div>
      ))
    );

  return (
    <section>
      <h4>{bc('approval.title')}</h4>
      <div className={form.table}>
        <div className={form.row}>
          <Field label={bc('approver')} required error={errors.approver}>
            <PickInput
              label={bc('approver')}
              value={values.approver?.empNm}
              placeholder={bc('approval.selectApprover')}
              disabled={!editable}
              invalid={!!errors.approver}
              clearLabel={t('trade.common.clear')}
              onOpen={onPick}
              onClear={onClear}
            />
          </Field>
        </div>
        <div className={form.row}>
          <Field label={bc('approval.history')}>
            {kind === 'sale' ? <div className={styles.readonlyBox}>{history}</div> : history}
          </Field>
        </div>
      </div>
    </section>
  );
}
