import { useEffect, useRef, useState } from 'react';
import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import ActionButton from '@/components/common/actions/ActionButton';
import StatusBadge from '@/components/common/badge/StatusBadge';
import LoadingSpinner from '@/components/common/loading/LoadingSpinner';
import Popup from '@/components/common/popup/Popup';
import { useNotify } from '@/hooks/use-notify';
import { approverStepOf } from '@/api/common/approval-api';
import type { BrokerageContract, BrokerageKind } from '@/api/trade/brokerage-contract-api';
import { TRADE_CONTRACT_KIND, tradeProcessCode } from '@/api/trade/trade-api';
import EmployeeSearchPopup from '@/features/approval/_shared/EmployeeSearchPopup';
import { errorMessage } from '@/utils/system-utils';
import { CollapsibleBlock } from './ApplicationFields';
import { common, moneyText } from './application-display';
import { ContractStepper, ContractSummary, SubTitle } from './BrokerageContractParts';
import BrokerageContractHistory from './BrokerageContractHistory';
import BrokerageContractView from './BrokerageContractView';
import {
  CONTRACT_STEPS,
  bc,
  currentStepIndex,
  progressText,
  remainingBadge,
} from './brokerage-contract-display';
import DiscontinueRows from './DiscontinueRows';
import ExecutedCopySection from './ExecutedCopySection';
import PurchaseSaleResultSection from './PurchaseSaleResultSection';
import {
  anyDate,
  annexState,
  discontinuationText,
  feeRows,
  isExpired,
  isFeeSkipped,
  isTerminationApproved,
  terminationReasonText,
} from './sale-contract-display';
import type { FeeRow } from './sale-contract-display';
import { FeeConfirmation, ListingTable } from './SaleContractParts';
import {
  AnnexEditSection,
  AnnexStartSection,
  SaleResultSection,
  TerminationDraftSection,
  TerminationFinalSection,
} from './SaleEditSections';
import {
  useBrokerageMember,
  useConfirmBrokerageFee,
  useSaveContractDraft,
} from './use-brokerage-contracts';
import { useContractFiles } from './use-contract-files';
import { useDiscontinuation } from './use-discontinuation';
import { useAnnexForm, useSaleResultForm, useTerminationForm } from './use-sale-edit';
import {
  useContractAnnexes,
  useCreateExtensionAnnex,
  useRegisterSaleResult,
  useSaveSaleResult,
  useSaveTermination,
} from './use-sale-contract';
import { useContractApprovalHistories } from './use-trade-contract-actions';
import type { ContractFocus } from './BrokerageContractForm';
import form from './application-form.module.scss';
import parts from './application-parts.module.scss';
import styles from './brokerage-contract.module.scss';

// Edit Debt Purchase / Sale Brokerage Contract after the draft step (VPA050201P01 / VPA050202P01): sale result, fee,
// termination confirmation and the extension annex of a sale contract. Purchase design 5029:170718, 5029:171008,
// 5029:171446; sale design 5029:179090, 5029:179988. Step 4 of both follows the purchase design (5029:171446), a
// sale contract adding its End Date. Step 1 is BrokerageContractForm.

type SubPopup = 'history' | 'annexApprover' | 'terminationApprover' | 'preview';

interface Section {
  /** Also what a list action or a stepper card scrolls to. */
  key: 'annex' | 'result' | 'listing' | 'fee' | 'termination' | 'final';
  render: (number: number) => ReactNode;
}

/** Section a list action button lands on. */
const FOCUS_SECTION: Partial<Record<ContractFocus, Section['key']>> = {
  annex: 'annex',
  sale: 'result',
  fee: 'fee',
};
/** Section of each stepper card; step 1 is the replaceable signed contract. */
const STEP_SECTION = ['drafting', 'result', 'fee', 'termination'];

/** "D-25" next to the extension annex that can be started. */
function DaysBadge({ detail }: { detail: BrokerageContract }) {
  const days = remainingBadge(detail);
  return days && <StatusBadge color={days.color}>{days.text}</StatusBadge>;
}

export default function ContractStepsEdit({
  kind,
  id,
  detail: d,
  canWrite,
  focus,
  onClose,
}: {
  kind: BrokerageKind;
  id: string;
  detail: BrokerageContract;
  canWrite: boolean;
  focus?: ContractFocus;
  onClose: () => void;
}) {
  const { t } = useTranslation();
  const { toast, dialog } = useNotify();
  const sale = kind === 'sale';
  const member = useBrokerageMember(kind, id).data ?? undefined;
  const histories = useContractApprovalHistories(TRADE_CONTRACT_KIND[kind], id).data ?? [];
  // A purchase contract lists no annex.
  const { annexes, loading } = useContractAnnexes(d);
  const files = useContractFiles();
  const discontinuation = useDiscontinuation(kind, id);
  const saveAnnex = useSaveContractDraft();
  const saveResult = useSaveSaleResult();
  const registerResult = useRegisterSaleResult();
  const createAnnex = useCreateExtensionAnnex();
  const saveEnd = useSaveTermination();
  const pay = useConfirmBrokerageFee();
  const [sub, setSub] = useState<SubPopup | null>(null);
  const [draftingOpen, setDraftingOpen] = useState(false);
  const close = () => setSub(null);

  const actions = d.availableActions ?? [];
  const can = (action: string) => canWrite && actions.includes(action);
  const discontinued = d.progressLabelCd === 'DISCONTINUED';
  /** 0-based: an expired or discontinued contract is left with its termination confirmation. */
  const step = discontinued || isExpired(d) || focus === 'termination' ? 3 : currentStepIndex(d);

  // ── Extension annex: the one in the works, else an executed one whose copy may be replaced. ──
  const latest = [...annexes].reverse();
  const open = latest.find((annex) => annexState(annex.detail) !== 'COMPLETED');
  const canCreate = !open && !!d.extensionAvailable && can('CREATE_ANNEX');
  const target =
    open ??
    (canCreate
      ? undefined
      : latest.find((annex) => annex.detail.availableActions?.includes('REPLACE_EXECUTED_COPY')));
  const openState = open && annexState(open.detail);
  const annexEditable =
    step === 1 &&
    canWrite &&
    !!openState &&
    !['IN_APPROVAL', 'APPROVED', 'AWAITING_SIGNATURE'].includes(openState) &&
    (!open.detail.availableActions || open.detail.availableActions.includes('UPDATE_DRAFT'));
  const annexUpload =
    canWrite &&
    !!target &&
    ['APPROVED', 'AWAITING_SIGNATURE', 'COMPLETED'].includes(annexState(target.detail)) &&
    (!target.detail.availableActions ||
      target.detail.availableActions.some(
        (action) => action === 'UPLOAD_EXECUTED_COPY' || action === 'REPLACE_EXECUTED_COPY',
      ));

  const annexForm = useAnnexForm(open?.detail, d);
  const resultForm = useSaleResultForm(d, kind);
  const terminationForm = useTerminationForm(d, kind);

  const resultEditable =
    step === 1
      ? can('SAVE_SALE_RESULT') || can('REGISTER_SALE_RESULT')
      : step === 2 && can('EDIT_SALE_RESULT') && d.saleResult?.editable !== false;
  const terminationStatus = d.termination?.docStatusCd || 'NOT_STARTED';
  // A confirmation not started yet is open even without SAVE_TERMINATION: the server checks [Save].
  const terminationEditable =
    step === 3 &&
    canWrite &&
    (terminationStatus === 'NOT_STARTED' ||
      can('SAVE_TERMINATION') ||
      terminationForm.documentNoMissing) &&
    !isTerminationApproved(d) &&
    terminationStatus !== 'IN_APPROVAL';

  const rows = feeRows(
    d,
    annexes.map((annex) => annex.detail),
  );
  const canPay =
    canWrite &&
    [d, ...annexes.map((annex) => annex.detail)].some((contract) =>
      contract.availableActions?.includes('CONFIRM_FEE'),
    );

  // ── Scrolling: a list action button or a stepper card lands on its section. ──
  const content = useRef<HTMLDivElement>(null);
  const scrollTo = (section: string, behavior?: ScrollBehavior) =>
    content.current?.querySelector(`[data-section="${section}"]`)?.scrollIntoView({ behavior });
  const landed = useRef(false);
  useEffect(() => {
    const section = focus && FOCUS_SECTION[focus];
    // The annexes decide which sections there are and in what order.
    if (landed.current || loading || !section) return;
    const timer = window.setTimeout(() => {
      landed.current = true;
      scrollTo(section);
    }, 200);
    return () => window.clearTimeout(timer);
  }, [focus, loading]);

  const goTo = (index: number) => {
    if (index === 0) setDraftingOpen(true);
    window.setTimeout(() => scrollTo(STEP_SECTION[index], 'smooth'), 0);
  };

  // ── Actions ──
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

  const register = () => {
    if (!resultForm.validate()) return;
    const purchase = d.saleResult?.purchaseResult;
    const { differs } = resultForm;
    dialog.confirm({
      content: (
        <>
          {bc(sale ? 'messages.confirmRegister' : 'purchase.confirmRegister')}
          {purchase && (differs.price || differs.date) && (
            <div className={styles.warning} role="alert">
              {bc('saleResult.differs', { no: purchase.srvcCtrtNo || purchase.srvcCtrtCd })}
              {differs.price && (
                <div>{`${bc('finalPrice')}: ${moneyText(purchase.rltrPrc, purchase.crncCd)}`}</div>
              )}
              {differs.date && (
                <div>{`${bc('saleResult.contractDate')}: ${anyDate(purchase.trdCnclsDt)}`}</div>
              )}
            </div>
          )}
        </>
      ),
      okText: bc('confirm.register'),
      onOk: async () => {
        const done = await run(
          () => registerResult.mutateAsync(resultForm.input()),
          bc('messages.registered'),
        );
        if (done) resultForm.saved();
      },
    });
  };

  const onPaid = (row: FeeRow, paidDt: string) =>
    dialog.confirm({
      content: bc('messages.confirmFeePaid'),
      okText: bc('actions.PAID'),
      onOk: async () => {
        await run(
          () => pay.mutateAsync({ kind, id: row.ownerId, feeId: row.feeId, paidDt }),
          bc('messages.paid'),
        );
      },
    });

  // [Save] stores what the step lets one type; it changes no status.
  const unsaved =
    (annexEditable && annexForm.dirty) ||
    (resultEditable && resultForm.dirty) ||
    (terminationEditable && terminationForm.dirty);
  const savable = step === 3 ? terminationEditable : step > 0 && (annexEditable || resultEditable);

  const handleSave = async () => {
    if (discontinuation.open) {
      discontinuation.submit(unsaved, onClose);
      return;
    }
    let work: () => Promise<unknown>;
    if (step === 3) {
      if (!terminationForm.validate()) return;
      work = () =>
        saveEnd.mutateAsync({
          kind,
          id,
          documentNo: terminationForm.documentNo(),
          body: terminationForm.body(),
        });
    } else {
      // A purchase contract stores its sale result on every [Save], a sale contract only what was typed.
      const withResult = resultEditable && (!sale || resultForm.dirty);
      // Once registered, no value of a purchase sale result can be cleared.
      if (!sale && withResult && step === 2 && !resultForm.validate()) return;
      // An untouched annex is left alone when only the sale result was typed.
      const withAnnex = annexEditable && (annexForm.dirty || !withResult);
      if (withAnnex && !annexForm.validate()) return;
      work = async () => {
        if (withAnnex)
          await saveAnnex.mutateAsync({
            kind: 'sale',
            id: open!.detail.srvcCtrtCd,
            body: annexForm.body(),
          });
        if (withResult) await saveResult.mutateAsync(resultForm.input());
      };
    }
    if (await run(work, t('messages.trade.saleSaved'))) onClose();
  };

  // ── Sections of the step, numbered as shown. ──
  const annexSection: Section = {
    key: 'annex',
    render: (number) =>
      target ? (
        <AnnexEditSection
          key={target.detail.srvcCtrtCd}
          number={number}
          detail={d}
          annexes={annexes}
          target={target}
          annexForm={annexForm}
          editable={annexEditable}
          canUpload={annexUpload}
          onPickApprover={() => setSub('annexApprover')}
          onPreview={files.preview}
        />
      ) : (
        <AnnexStartSection
          number={number}
          annexes={annexes}
          badge={canCreate && <DaysBadge detail={d} />}
          canCreate={canCreate}
          creating={createAnnex.isPending}
          onCreate={() =>
            void run(() => createAnnex.mutateAsync({ id }), bc('messages.annexCreated'))
          }
          onPreview={files.preview}
        />
      ),
  };
  const resultSection: Section = {
    key: 'result',
    render: (number) => {
      const props = {
        number,
        detail: d,
        resultForm,
        registered: step === 2,
        editable: resultEditable,
        canRegister: step === 1 && can('REGISTER_SALE_RESULT'),
        registering: registerResult.isPending,
        onRegister: register,
        onPreview: files.preview,
      };
      return sale ? (
        <SaleResultSection {...props} />
      ) : (
        <PurchaseSaleResultSection {...props} onDownload={files.download} />
      );
    },
  };
  const listingSection: Section = {
    key: 'listing',
    render: (number) => (
      <section>
        <SubTitle number={number} title={bc('listing.title')} />
        <ListingTable detail={d} boxed />
      </section>
    ),
  };
  const afterExecution = rows.filter((row) => row.afterExecution);
  const feeSection: Section = {
    key: 'fee',
    render: (number) =>
      step === 1 ? (
        <FeeConfirmation
          number={number}
          title={bc('fee.confirmationAfterExecution')}
          detail={d}
          annexes={annexes}
          rows={afterExecution}
          onPaid={canPay ? onPaid : undefined}
        />
      ) : (
        <FeeConfirmation
          number={number}
          title={bc('fee.confirmation')}
          detail={d}
          annexes={annexes}
          rows={rows}
          // No note above the table while the fee is being collected (design 5029:179988, 5029:171008).
          withNotes={step === 3}
          // Boxed while a sale contract collects its fee; otherwise only a "No" is.
          boxed={(sale && step === 2) || isFeeSkipped(d)}
          onPaid={step === 2 && canPay ? onPaid : undefined}
        />
      ),
  };
  const terminationDraft: Section = {
    key: 'termination',
    render: (number) => (
      <TerminationDraftSection
        kind={kind}
        number={number}
        detail={d}
        histories={histories}
        terminationForm={terminationForm}
        editable={terminationEditable}
        onPickApprover={() => setSub('terminationApprover')}
        onPreview={() => setSub('preview')}
      />
    ),
  };
  const terminationFinal: Section = {
    key: 'final',
    render: (number) => (
      <TerminationFinalSection
        kind={kind}
        number={number}
        detail={d}
        canUpload={can('UPLOAD_TERMINATION_COPY') || can('REPLACE_TERMINATION_COPY')}
        onPreview={files.preview}
      />
    ),
  };

  const sections: Section[] = [];
  if (step === 1) {
    // What is being worked on comes first: an annex being prepared (or about to be), else the sale result.
    if (open || canCreate) sections.push(annexSection, resultSection);
    else if (annexes.length) sections.push(resultSection, annexSection);
    else sections.push(resultSection);
    if (sale) sections.push(listingSection);
    if (afterExecution.length) sections.push(feeSection);
  } else if (step === 2) {
    sections.push(feeSection, resultSection);
  } else {
    sections.push(terminationDraft);
    // A contract discontinued before its final contract closes with the draft alone.
    if (d.termination?.finalBlockShown !== false) sections.push(terminationFinal);
    sections.push(feeSection);
  }

  const footer = (
    <div className={parts.footer}>
      <ActionButton intent="primary" appearance="outlined" onClick={onClose}>
        {t('messages.dialog.cancel')}
      </ActionButton>
      <ActionButton
        intent="primary"
        appearance="filled"
        loading={
          saveAnnex.isPending ||
          saveResult.isPending ||
          saveEnd.isPending ||
          discontinuation.pending
        }
        disabled={!savable && !discontinuation.open}
        onClick={() => void handleSave()}
      >
        {t('common.save')}
      </ActionButton>
    </div>
  );

  const title = bc(`${kind}.editTitle`);
  const annexApprovalCode = tradeProcessCode('sale', 'ANX');
  const endApprovalCode = tradeProcessCode(kind, 'END');
  const approverCode =
    sub === 'annexApprover'
      ? annexApprovalCode
      : sub === 'terminationApprover'
        ? endApprovalCode
        : null;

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
          <ContractStepper kind={kind} detail={d} onSelect={goTo} />

          {/* Step 4 keeps the status row, without [Discontinue Contract]. */}
          <DiscontinueRows
            kind={kind}
            detail={d}
            allowed={step < 3 && can('DISCONTINUE')}
            discontinuation={discontinuation}
          />

          <LoadingSpinner spinning={loading}>
            <div ref={content} className={form.content}>
              {sections.map((section, index) => (
                <div key={section.key} data-section={section.key}>
                  {section.render(index + 1)}
                </div>
              ))}

              {/* The signed contract of step 1 can still be replaced, until Step 4. */}
              {can('REPLACE_EXECUTED_COPY') && step < 3 && (
                <div data-section="drafting">
                  <CollapsibleBlock
                    blockRef={() => {}}
                    number={1}
                    title={progressText(CONTRACT_STEPS[0])}
                    phase="completed"
                    open={draftingOpen}
                    onToggle={() => setDraftingOpen((value) => !value)}
                  >
                    <ExecutedCopySection
                      kind={kind}
                      detail={d}
                      number={1}
                      onPreview={files.preview}
                    />
                  </CollapsibleBlock>
                </div>
              )}
            </div>
          </LoadingSpinner>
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
      {sub === 'preview' && (
        <BrokerageContractView
          kind={kind}
          detail={d}
          member={member}
          documentNo={terminationForm.documentNo() ?? d.ctrDocNum}
          termination={{
            reason: terminationReasonText(terminationForm.values.reason),
            endDate: sale ? anyDate(terminationForm.values.endDate) : undefined,
            discontinuation: discontinued ? discontinuationText(d) : undefined,
          }}
          onClose={close}
        />
      )}
      {approverCode && (
        <EmployeeSearchPopup
          source={{
            type: 'candidates',
            atrzProcCd: approverCode,
            stpNo: approverStepOf(approverCode),
          }}
          title={t('approval.request.approverSearch')}
          onSelect={(approver) => {
            if (sub === 'terminationApprover') terminationForm.change({ approver });
            else if (annexForm.values)
              annexForm.change({
                ...annexForm.values,
                fee: { ...annexForm.values.fee, approver },
              });
            close();
          }}
          onClose={close}
        />
      )}
    </>
  );
}
