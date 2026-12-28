import type { ReactNode } from 'react';
import ActionButton from '@/components/common/actions/ActionButton';
import StatusBadge from '@/components/common/badge/StatusBadge';
import type {
  BrokerageContract,
  BrokerageKind,
  BrokerageMember,
} from '@/api/trade/brokerage-contract-api';
import type { TradeFile } from '@/api/trade/trade-api';
import { StepCircle, Field } from './ApplicationFields';
import type { Phase } from './ApplicationFields';
import { common, dateText, dmyText, memberTypeText, moneyText } from './application-display';
import {
  CONTRACT_STEPS,
  PROGRESS,
  bc,
  contractTypeText,
  counterpartyName,
  counterpartyNote,
  counterpartyParts,
  currentStepIndex,
  documentState,
  documentText,
  isMasterAnnex,
  periodText,
  progressText,
  remainingBadge,
  stepDocuments,
  summaryPrice,
} from './brokerage-contract-display';
import type { ScheduleRow } from './brokerage-contract-form';
import { isStepReached, stepLines, stepPhase } from './sale-contract-display';
import form from './application-form.module.scss';
import parts from './application-parts.module.scss';
import styles from './brokerage-contract.module.scss';

// Building blocks shared by the brokerage contract Details and Edit popups.

/** "A / B / C"; "-" without parts. */
export function Slashed({ items }: { items: ReactNode[] }) {
  const shown = items.filter(Boolean);
  if (shown.length === 0) return <>-</>;
  return (
    <span className={styles.slashed}>
      {shown.map((item, index) => (
        <span key={index}>{item}</span>
      ))}
    </span>
  );
}

/** Progress status, plus the contract type of a sale contract. */
export function ContractBadges({
  kind,
  detail: d,
}: {
  kind: BrokerageKind;
  detail: BrokerageContract;
}) {
  const code = d.progressLabelCd;
  return (
    <>
      {code && (
        <StatusBadge color={PROGRESS[code][1]} variant="filled">
          {progressText(code)}
        </StatusBadge>
      )}
      {kind === 'sale' && (
        <StatusBadge
          color={isMasterAnnex(d.ctrtSeCd) ? 'navy' : 'gray'}
          variant={isMasterAnnex(d.ctrtSeCd) ? 'filled' : 'outlined'}
        >
          {contractTypeText(d.ctrtSeCd)}
        </StatusBadge>
      )}
    </>
  );
}

/** The grey card: contract, counterparty, price, period and staff in charge. */
export function ContractSummary({
  kind,
  detail: d,
  member,
  onStaff,
}: {
  kind: BrokerageKind;
  detail: BrokerageContract;
  member?: BrokerageMember;
  /** Given when the signed-in employee may change the staff in charge. */
  onStaff?: () => void;
}) {
  const price = summaryPrice(kind, d);
  // "D-n" within 30 days of the end date, "D+n" after it.
  const days =
    kind === 'sale' && !isMasterAnnex(d.ctrtSeCd) && (d.remainingDays ?? 31) <= 30
      ? remainingBadge(d)
      : null;
  const note = counterpartyNote(kind, member);
  return (
    <div className={form.summary}>
      <div>
        <span>{bc('contractNo')}</span>
        <strong>{d.srvcCtrtNo || '-'}</strong>
        <small>
          {bc('documentNo')} {d.ctrDocNum || '-'}
        </small>
        {isMasterAnnex(d.ctrtSeCd) && (
          <small>
            {bc('masterAgreementNo')} {d.baseCtrtNo || '-'}
          </small>
        )}
        <div className={form.badges}>
          <ContractBadges kind={kind} detail={d} />
        </div>
      </div>
      <div>
        <span>{bc('counterparty')}</span>
        <strong>{counterpartyName(d, member)}</strong>
        {note && <small>{note}</small>}
      </div>
      <div>
        <span>{bc(kind === 'sale' ? 'salePrice' : 'purchasePrice')}</span>
        <strong>{price.value}</strong>
        <small>{price.note}</small>
      </div>
      <div>
        <span>{bc('contractPeriod')}</span>
        <strong>{periodText(kind, d)}</strong>
        {days && (
          <div className={form.badges}>
            <StatusBadge color={(d.remainingDays ?? 0) < 0 ? 'gray' : days.color}>
              {days.text}
            </StatusBadge>
          </div>
        )}
      </div>
      <div>
        <span>{common('detail.staffInCharge')}</span>
        <strong>
          {onStaff ? (
            <button type="button" className={styles.link} onClick={onStaff}>
              {d.tkcgEmpNm || '-'}
            </button>
          ) : (
            d.tkcgEmpNm || '-'
          )}
        </strong>
      </div>
    </div>
  );
}

/**
 * Drafting Contract → Brokerage in Progress → Sale Completed → Brokerage Completed, each with its documents.
 * A reached card shows its block.
 */
export function ContractStepper({
  kind,
  detail: d,
  onSelect,
}: {
  kind: BrokerageKind;
  detail: BrokerageContract;
  onSelect: (index: number) => void;
}) {
  const current = currentStepIndex(d);
  const sale = kind === 'sale';
  /** Purchase: only the step the contract is at shows where its documents stand. */
  const purchaseLines = (index: number) =>
    stepDocuments(kind, d, index).map((document) => ({
      key: document.code,
      label: documentText(document.code),
      state: index === current && document.state !== 'NOT_STARTED' ? document.state : null,
    }));
  return (
    <ol className={form.stepper}>
      {CONTRACT_STEPS.map((step, index) => {
        const phase: Phase = sale
          ? stepPhase(d, index)
          : index < current
            ? 'completed'
            : index === current
              ? 'current'
              : 'next';
        return (
          <li key={step} data-phase={phase}>
            <button
              type="button"
              className={parts.stepButton}
              disabled={sale ? !isStepReached(d, index) : index > current}
              aria-current={index === current ? 'step' : undefined}
              onClick={() => onSelect(index)}
            >
              <span className={form.stepHead}>
                <StepCircle phase={phase} number={index + 1} />
                <strong>{progressText(step)}</strong>
              </span>
              <span className={styles.docs}>
                {(sale ? stepLines(d, index) : purchaseLines(index)).map((line) => {
                  const state = documentState(line.state);
                  return (
                    <span key={line.key} className={styles.docRow}>
                      <span>{line.label}</span>
                      {state && <StatusBadge color={state.color}>{state.text}</StatusBadge>}
                    </span>
                  );
                })}
              </span>
            </button>
          </li>
        );
      })}
    </ol>
  );
}

/** "[1] Draft Brokerage Contract (System Approval)" with its buttons. */
export function SubTitle({
  number,
  title,
  badge,
  children,
}: {
  number: number;
  title: string;
  /** Label next to the title, e.g. "D-25". */
  badge?: ReactNode;
  children?: ReactNode;
}) {
  return (
    <div className={styles.subTitle}>
      <span className={styles.subNumber}>{number}</span>
      <h4>{title}</h4>
      {badge}
      {children && <span className={styles.subActions}>{children}</span>}
    </div>
  );
}

/** "Name (Individual, TV…) / ID Card … / address / phone"; the member code opens the member details. */
export function CounterpartyText({
  detail: d,
  member,
  withPhone,
  onMember,
}: {
  detail: Pick<BrokerageContract, 'mbrNo' | 'mbrNm' | 'companyNm'>;
  member?: BrokerageMember;
  /** Also shows the phone of an organization. */
  withPhone?: boolean;
  onMember: () => void;
}) {
  const type = member?.mbrTypeCd === 'O' ? '' : memberTypeText(member?.mbrTypeCd);
  return (
    <Slashed
      items={[
        <>
          {counterpartyName(d, member)}
          {d.mbrNo && (
            <>
              {' ('}
              {type && `${type}, `}
              <button type="button" className={styles.link} onClick={onMember}>
                {d.mbrNo}
              </button>
              {')'}
            </>
          )}
        </>,
        ...counterpartyParts(member, withPhone),
      ]}
    />
  );
}

export function FeeScheduleTable({ rows, total }: { rows: ScheduleRow[]; total?: string }) {
  return (
    <div className={styles.schedule}>
      <table>
        <thead>
          <tr>
            <th>{bc('schedule.type')}</th>
            <th className={styles.amount}>{bc('schedule.amount')}</th>
            <th>{bc('schedule.timingDeadline')}</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((row) => (
            <tr key={row.key}>
              <td>{row.type}</td>
              <td className={styles.amount}>{row.amount}</td>
              <td>{row.timing}</td>
            </tr>
          ))}
        </tbody>
        {total && (
          <tfoot>
            <tr>
              <td>{bc('schedule.total')}</td>
              <td className={styles.amount}>{total}</td>
              <td />
            </tr>
          </tfoot>
        )}
      </table>
    </div>
  );
}

/** File name (opens a preview) with [Download]. */
export function ContractFile({
  file,
  onPreview,
  onDownload,
}: {
  file?: TradeFile | null;
  onPreview: (url: string) => void;
  onDownload: (url: string, name: string) => void;
}) {
  if (!file) return <>-</>;
  const name = file.fileNm || file.fileUnqId;
  return (
    <span className={styles.inline}>
      {file.previewUrl ? (
        <button type="button" className={styles.link} onClick={() => onPreview(file.previewUrl!)}>
          {name}
        </button>
      ) : (
        name
      )}
      {file.downloadUrl && (
        <ActionButton
          size="small"
          intent="quaternary"
          appearance="outlined"
          onClick={() => onDownload(file.downloadUrl!, name)}
        >
          {bc('download')}
        </ActionButton>
      )}
    </span>
  );
}

/** Sale result dates come as `ddMMyyyy` or ISO. */
const anyDate = (value?: string) =>
  value && /^\d{8}$/.test(value) ? dmyText(value) : dateText(value);

const FEE_ROWS: Record<string, string> = { PRAMT: 'advance', BALNC: 'balance' };

/**
 * Steps 2–4 (sale result, fee, termination confirmation): what the server holds, read only. Their entry screens
 * are not part of this design set; [Paid] is the one action offered.
 */
export function LaterStep({
  detail: d,
  index,
  onPaid,
  onPreview,
  onDownload,
}: {
  detail: Pick<
    BrokerageContract,
    'saleResult' | 'feePayments' | 'feeTerms' | 'crncCd' | 'termination'
  >;
  index: 1 | 2 | 3;
  /** Given in Edit to whoever may confirm a payment. */
  onPaid?: (feeId: string) => void;
  onPreview: (url: string) => void;
  onDownload: (url: string, name: string) => void;
}) {
  if (index === 1) {
    const result = d.saleResult;
    return (
      <div className={form.table}>
        <div className={form.row}>
          <Field label={bc('finalPrice')}>{moneyText(result?.rltrPrc, d.crncCd)}</Field>
          <Field label={bc('saleResult.buyer')}>{result?.buyerNm || '-'}</Field>
        </div>
        <div className={form.row}>
          <Field label={bc('saleResult.contractDate')}>{anyDate(result?.trdCnclsDt)}</Field>
          <Field label={bc('saleResult.deliveryDate')}>{anyDate(result?.dlvrCmptnDt)}</Field>
        </div>
        <div className={form.row}>
          <Field label={bc('saleResult.file')}>
            <ContractFile
              file={result?.tradeContractFile}
              onPreview={onPreview}
              onDownload={onDownload}
            />
          </Field>
        </div>
      </div>
    );
  }

  if (index === 2) {
    const items = d.feePayments?.items ?? [];
    if (items.length === 0) {
      return (
        <div className={form.table}>
          <div className={form.row}>
            <Field label={bc('documents.FEE')}>
              {d.feePayments?.skipped || d.feeTerms?.feeYn === 'N' ? bc('fee.no') : '-'}
            </Field>
          </div>
        </div>
      );
    }
    return (
      <div className={styles.schedule}>
        <table>
          <thead>
            <tr>
              <th>{bc('schedule.type')}</th>
              <th className={styles.amount}>{bc('schedule.amount')}</th>
              <th>{bc('payment.dueDate')}</th>
              <th>{bc('payment.status')}</th>
              {onPaid && <th />}
            </tr>
          </thead>
          <tbody>
            {items.map((item) => {
              const paid = item.feeRcptYn === 'Y';
              const state = documentState(paid ? 'PAID' : 'UNPAID')!;
              return (
                <tr key={item.feeId}>
                  <td>
                    {bc(
                      `schedule.${(items.length > 1 && FEE_ROWS[item.feeSeCd ?? '']) || 'single'}`,
                    )}
                  </td>
                  <td className={styles.amount}>{moneyText(item.fee, item.crncCd || d.crncCd)}</td>
                  <td>{anyDate(item.feePayTermDmy)}</td>
                  <td>
                    <span className={styles.inline}>
                      <StatusBadge color={state.color}>{state.text}</StatusBadge>
                      {paid && anyDate(item.feeRcptIdntyDmy)}
                    </span>
                  </td>
                  {onPaid && (
                    <td>
                      {!paid && item.enabled && (
                        <ActionButton
                          size="small"
                          intent="quaternary"
                          appearance="outlined"
                          onClick={() => onPaid(item.feeId)}
                        >
                          {bc('actions.PAID')}
                        </ActionButton>
                      )}
                    </td>
                  )}
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    );
  }

  const end = d.termination;
  const state = documentState(end?.docStatusCd || 'NOT_STARTED');
  return (
    <div className={form.table}>
      <div className={form.row}>
        <Field label={bc('status')}>
          <div>{state ? <StatusBadge color={state.color}>{state.text}</StatusBadge> : '-'}</div>
        </Field>
        <Field label={bc('termination.documentNo')}>{end?.terminationDocNo || '-'}</Field>
      </div>
      <div className={form.row}>
        <Field label={bc('approver')}>{end?.atrzEmpNm || '-'}</Field>
        <Field label={bc('final.signatory')}>{end?.sgntrEmpNm || '-'}</Field>
      </div>
      <div className={form.row}>
        <Field label={bc('final.approvalDate')}>{anyDate(end?.sgnAprvDt)}</Field>
        <Field label={bc('final.executedCopy')}>
          <ContractFile file={end?.executedCopy} onPreview={onPreview} onDownload={onDownload} />
        </Field>
      </div>
    </div>
  );
}
