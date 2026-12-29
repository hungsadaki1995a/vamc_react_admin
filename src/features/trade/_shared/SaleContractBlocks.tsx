import { Fragment } from 'react';
import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import ActionButton from '@/components/common/actions/ActionButton';
import StatusBadge from '@/components/common/badge/StatusBadge';
import LoadingSpinner from '@/components/common/loading/LoadingSpinner';
import type { BrokerageContract, ContractKind } from '@/api/trade/brokerage-contract-api';
import { tradeProcessCode } from '@/api/trade/trade-api';
import type { ContractApprovalHistory } from '@/api/trade/trade-contract-api';
import { Field } from './ApplicationFields';
import { ContractFile, HistoryLine, SubTitle } from './BrokerageContractParts';
import { approvalRounds, bc, documentState, historyLines } from './brokerage-contract-display';
import {
  anyDate,
  annexState,
  approvedOn,
  discontinuationText,
  feeRows,
  finalTerminationState,
  isExpired,
  isTerminationApproved,
  rejectionText,
  terminationDraftingText,
  terminationReasonCode,
  terminationReasonText,
} from './sale-contract-display';
import type { AnyContract } from './sale-contract-display';
import {
  AnnexTable,
  FeeConfirmation,
  ListingTable,
  Note,
  RejectionRow,
  SaleResultTable,
} from './SaleContractParts';
import type { ContractAnnex } from './use-sale-contract';
import form from './application-form.module.scss';
import styles from './brokerage-contract.module.scss';

// Steps 2–4 of the brokerage contract Details popups (sale design 5029:175004 … 5029:181102, purchase design
// 5029:167868 … 5029:172340). Read only apart from the approval requests of the extension annex and of the
// termination confirmation.

interface FileProps {
  onPreview: (url: string) => void;
  onDownload: (url: string, name: string) => void;
}

/** Step 2 of a purchase contract: the sale result, then the fee paid after execution. */
export function PurchaseProgressBlock({
  detail: d,
  onPreview,
  onDownload,
}: FileProps & { detail: BrokerageContract }) {
  const afterExecution = feeRows(d, []).filter((row) => row.afterExecution);
  return (
    <>
      <section>
        <SubTitle number={1} title={bc('saleResult.title')} />
        <SaleResultTable kind="purchase" detail={d} onPreview={onPreview} onDownload={onDownload} />
      </section>
      {afterExecution.length > 0 && (
        <FeeConfirmation
          number={2}
          title={bc('fee.confirmationAfterExecution')}
          detail={d}
          annexes={[]}
          rows={afterExecution}
        />
      )}
    </>
  );
}

/** Step 2: extension annex, sale result, listing and the fee paid after execution, numbered as shown. */
export function SaleProgressBlock({
  detail: d,
  annexes,
  loading,
  canWrite,
  onRequestAnnex,
  onPreview,
  onDownload,
}: FileProps & {
  detail: BrokerageContract;
  annexes: ContractAnnex[];
  loading: boolean;
  canWrite: boolean;
  onRequestAnnex: (annex: BrokerageContract) => void;
}) {
  const { t } = useTranslation();
  /** The annex being prepared or signed. */
  const open = [...annexes].reverse().find((annex) => annexState(annex.detail) !== 'COMPLETED');
  const expired = isExpired(d);
  const afterExecution = feeRows(
    d,
    annexes.map((annex) => annex.detail),
  ).filter((row) => row.afterExecution);

  const annexSection = (number: number) => {
    const state = open && annexState(open.detail);
    const drafting = !!state && !['COMPLETED', 'APPROVED', 'AWAITING_SIGNATURE'].includes(state);
    const inApproval = state === 'IN_APPROVAL';
    const actions = open?.detail.availableActions;
    return (
      <section>
        <SubTitle number={number} title={bc('annex.title')}>
          {canWrite && drafting && (
            <ActionButton
              intent="secondary"
              appearance="outlined"
              disabled={
                inApproval ||
                // Without a saved approver the press explains what is missing.
                (!!open.detail.atrzEmpNo &&
                  !!actions &&
                  !actions.includes('REQUEST_DRAFT_APPROVAL'))
              }
              onClick={() => onRequestAnnex(open.detail)}
            >
              {t('trade.common.requestApproval')}
            </ActionButton>
          )}
        </SubTitle>
        {inApproval && <Note icon="locked">{bc('draft.locked')}</Note>}
        {!open && !expired && <Note icon="done">{bc('annex.completedNote')}</Note>}
        {annexes.length > 0 && <AnnexTable annexes={annexes} onPreview={onPreview} />}
        {!open && expired && (
          <div className={form.table}>
            <div className={form.row}>
              <Field label={bc('annex.information')}>{bc('annex.expired')}</Field>
            </div>
          </div>
        )}
        {!open && !expired && d.extensionOpenDt && d.progressLabelCd === 'IN_PROGRESS' && (
          <div className={form.table}>
            <div className={form.row}>
              <Field label={bc('annex.next')}>
                {bc('annex.nextFrom', { date: anyDate(d.extensionOpenDt) })}
              </Field>
            </div>
          </div>
        )}
      </section>
    );
  };
  const saleSection = (number: number) => (
    <section>
      <SubTitle number={number} title={bc('saleResult.title')} />
      <SaleResultTable kind="sale" detail={d} onPreview={onPreview} onDownload={onDownload} />
    </section>
  );
  const listingSection = (number: number) => (
    <section>
      <SubTitle number={number} title={bc('listing.title')} />
      <ListingTable detail={d} />
    </section>
  );
  const feeSection = (number: number) => (
    <FeeConfirmation
      number={number}
      title={bc('fee.confirmationAfterExecution')}
      detail={d}
      annexes={annexes}
      rows={afterExecution}
    />
  );

  // What is being worked on comes first: an open annex (or why none can start), else the sale result.
  const sections: ((number: number) => ReactNode)[] =
    open || expired
      ? [annexSection, saleSection]
      : annexes.length
        ? [saleSection, annexSection]
        : [saleSection];
  if (!expired) sections.push(listingSection);
  if (afterExecution.length) sections.push(feeSection);

  return (
    <LoadingSpinner spinning={loading}>
      {/* The spinner takes these out of the block's column: they need their own gap. */}
      <div className={styles.stack}>
        {sections.map((section, index) => (
          <Fragment key={section.name}>{section(index + 1)}</Fragment>
        ))}
      </div>
    </LoadingSpinner>
  );
}

/** Step 3: the fee and its installments. */
export function FeeBlock({
  detail: d,
  annexes,
}: {
  detail: BrokerageContract;
  annexes: ContractAnnex[];
}) {
  return (
    <FeeConfirmation
      number={1}
      title={bc('fee.confirmation')}
      detail={d}
      annexes={annexes}
      rows={feeRows(
        d,
        annexes.map((annex) => annex.detail),
      )}
      withNotes
    />
  );
}

/** Step 4: the termination confirmation, draft first until it is approved, then the final one first. */
export function TerminationBlock({
  kind,
  detail: d,
  histories,
  canWrite,
  onRequest,
  onSheet,
  onPreview,
  onDownload,
}: FileProps & {
  kind: ContractKind;
  detail: AnyContract;
  histories: ContractApprovalHistory[];
  canWrite: boolean;
  onRequest: () => void;
  /** [Preview] / [Print] of the confirmation. */
  onSheet: (print: boolean) => void;
}) {
  const { t } = useTranslation();
  const end = d.termination;
  const rounds = approvalRounds(histories, tradeProcessCode(kind, 'END'));
  const approved = isTerminationApproved(d);
  const purchase = kind !== 'sale';
  const inApproval = end?.docStatusCd === 'IN_APPROVAL';
  const actions = d.availableActions ?? [];
  const finalState = finalTerminationState(d);
  const final = documentState(finalState)!;
  const canRequest =
    canWrite &&
    !approved &&
    (inApproval ||
      actions.includes('SAVE_TERMINATION') ||
      actions.includes('REQUEST_TERMINATION_APPROVAL'));

  const sheetButtons = (
    <>
      <ActionButton intent="quaternary" appearance="outlined" onClick={() => onSheet(false)}>
        {t('trade.common.preview')}
      </ActionButton>
      <ActionButton intent="quaternary" appearance="outlined" onClick={() => onSheet(true)}>
        {t('trade.common.print')}
      </ActionButton>
    </>
  );

  const draftSection = (number: number) => (
    <section>
      <SubTitle number={number} title={bc('termination.draftTitle')}>
        {sheetButtons}
        {canRequest && (
          <ActionButton
            intent="secondary"
            appearance="outlined"
            disabled={
              inApproval || (!!end?.atrzEmpNo && !actions.includes('REQUEST_TERMINATION_APPROVAL'))
            }
            onClick={onRequest}
          >
            {t('trade.common.requestApproval')}
          </ActionButton>
        )}
      </SubTitle>
      {inApproval && <Note icon="locked">{bc('draft.locked')}</Note>}
      {/* A closed contract drops the note on the confirmation (design 5029:173103, 5029:182890). */}
      {approved && finalState !== 'COMPLETED' && (
        <Note icon="done">
          {bc('draft.lockedApproved', { date: approvedOn(rounds, end?.sgnRqstDt) })}
        </Note>
      )}
      <div className={form.table}>
        <div className={form.row}>
          <Field label={bc('termination.reason')}>
            {terminationReasonText(terminationReasonCode(d))}
          </Field>
        </div>
        {d.progressLabelCd === 'DISCONTINUED' && (
          <div className={form.row}>
            <Field label={bc('discontinue.reason')}>{discontinuationText(d)}</Field>
          </div>
        )}
        <div className={form.row}>
          <Field label={bc('approval.history')}>
            {(rounds.length === 0
              ? [terminationDraftingText(d)]
              : historyLines(rounds, d.tkcgEmpNm, purchase && !approved)
            ).map((line) => (
              <HistoryLine key={line} sale={!purchase} text={line} />
            ))}
          </Field>
        </div>
        <RejectionRow text={rejectionText(rounds)} />
      </div>
    </section>
  );

  const finalSection = (number: number) => (
    <section>
      <SubTitle number={number} title={bc('termination.finalTitle')}>
        {approved && sheetButtons}
      </SubTitle>
      <div className={form.table}>
        <div className={form.row}>
          <Field label={bc('status')}>
            <span className={styles.inline}>
              <StatusBadge color={final.color}>{final.text}</StatusBadge>
              {!approved && <span>{bc('final.afterDraft')}</span>}
              {finalState === 'AWAITING_SIGNATURE' && end?.sgnRqstDt && (
                <span>{bc('final.requested', { date: anyDate(end.sgnRqstDt) })}</span>
              )}
            </span>
          </Field>
        </div>
        <div className={form.row}>
          <Field label={bc('final.executedCopy')}>
            <ContractFile file={end?.executedCopy} onPreview={onPreview} onDownload={onDownload} />
          </Field>
          <Field label={bc('final.signatory')}>{end?.sgntrEmpNm || '-'}</Field>
        </div>
        <div className={form.row}>
          <Field label={bc('final.approvalDate')}>{anyDate(end?.sgnAprvDt)}</Field>
        </div>
      </div>
    </section>
  );

  // A contract discontinued before its final contract closes with the draft alone.
  if (end?.finalBlockShown === false) return draftSection(1);
  return approved ? (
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
}
