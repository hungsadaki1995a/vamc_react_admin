import { useRef, useState } from 'react';
import type { ReactNode } from 'react';
import dayjs from 'dayjs';
import type { Dayjs } from 'dayjs';
import { CheckCircleOutlined, InfoCircleOutlined, LockOutlined } from '@ant-design/icons';
import ActionButton from '@/components/common/actions/ActionButton';
import StatusBadge from '@/components/common/badge/StatusBadge';
import AppDatePicker from '@/components/inputs/AppDatePicker';
import { useNotify } from '@/hooks/use-notify';
import type { BrokerageContract, BrokerageKind } from '@/api/trade/brokerage-contract-api';
import { tradeProcessCode } from '@/api/trade/trade-api';
import { Field } from './ApplicationFields';
import { moneyText } from './application-display';
import { ContractFile, SubTitle } from './BrokerageContractParts';
import { approvalRounds, bc, documentState } from './brokerage-contract-display';
import { feeText } from './brokerage-contract-form';
import {
  anyDate,
  annexApprovalText,
  annexPeriod,
  annexRoundNo,
  annexState,
  feeSummary,
  isFeeSkipped,
  listingInfo,
  rejectionText,
} from './sale-contract-display';
import type { FeeRow } from './sale-contract-display';
import { COPY_EXTENSIONS, isAttachable } from './use-executed-copy';
import type { ContractAnnex } from './use-sale-contract';
import type { SaleResultFormState } from './use-sale-edit';
import form from './application-form.module.scss';
import styles from './brokerage-contract.module.scss';

// Sections of the brokerage steps 2–4 that sale Details and Edit both draw (design 5029:182628 … 5029:180531);
// purchase Details uses the same sale result and fee tables (design 5029:167868 … 5029:173103).

const NOTE_ICONS = {
  locked: <LockOutlined />,
  done: <CheckCircleOutlined />,
  info: <InfoCircleOutlined />,
};

/** Grey line above a table: why it is locked, or what already happened. */
export function Note({ icon, children }: { icon: keyof typeof NOTE_ICONS; children: ReactNode }) {
  return (
    <div className={styles.lockNote}>
      {NOTE_ICONS[icon]} {children}
    </div>
  );
}

/** "Rejection Reason" of the last round, in red; nothing while it was not rejected. */
export function RejectionRow({ text }: { text: string | null }) {
  if (!text) return null;
  return (
    <div className={form.row}>
      <Field label={bc('approval.rejectionReason')}>
        <span className={styles.rejection}>{text}</span>
      </Field>
    </div>
  );
}

/** A purchase contract has a handover date in place of the buyer. */
export function SaleResultTable({
  kind,
  detail: d,
  onPreview,
  onDownload,
}: {
  kind: BrokerageKind;
  detail: BrokerageContract;
  onPreview: (url: string) => void;
  onDownload: (url: string, name: string) => void;
}) {
  const result = d.saleResult;
  const purchase = kind === 'purchase';
  const file = (
    <Field label={bc('saleResult.file')}>
      <ContractFile
        file={result?.tradeContractFile}
        onPreview={onPreview}
        onDownload={onDownload}
      />
    </Field>
  );
  return (
    <div className={form.table}>
      <div className={form.row}>
        <Field label={bc('finalPrice')}>{moneyText(result?.rltrPrc, d.crncCd)}</Field>
        <Field label={bc('saleResult.contractDate')}>{anyDate(result?.trdCnclsDt)}</Field>
      </div>
      {purchase && (
        <div className={form.row}>
          <Field label={bc('saleResult.deliveryDate')}>{anyDate(result?.dlvrCmptnDt)}</Field>
        </div>
      )}
      {purchase && result?.tradeContractFile && <div className={form.row}>{file}</div>}
      {!purchase && (result?.buyerNm || result?.tradeContractFile) && (
        <div className={form.row}>
          <Field label={bc('saleResult.buyer')}>{result.buyerNm || '-'}</Field>
          {file}
        </div>
      )}
    </div>
  );
}

/** Sale Contract of a sale result in Edit: the chosen or stored file, and [Choose File]. */
export function SaleContractFileField({
  detail: d,
  resultForm,
  editable,
  inputLike,
  onPreview,
}: {
  detail: BrokerageContract;
  resultForm: Pick<SaleResultFormState, 'file' | 'choose'>;
  editable: boolean;
  /** The purchase design draws the file name in a white box, like an input. */
  inputLike?: boolean;
  onPreview: (url: string) => void;
}) {
  const { dialog } = useNotify();
  const input = useRef<HTMLInputElement>(null);
  const { file } = resultForm;
  const stored = d.saleResult?.tradeContractFile;
  const fileName = file?.name ?? stored?.fileNm ?? stored?.fileUnqId;

  const choose = (chosen?: File) => {
    if (!chosen) return;
    if (!isAttachable(chosen))
      dialog.warning({ content: bc('errors.fileTypePopup'), okCancel: false });
    else resultForm.choose(chosen);
  };

  return (
    <Field label={bc('saleResult.file')}>
      <div className={styles.pickRow}>
        <div className={inputLike ? styles.fileBox : styles.readonlyBox}>
          {!file && stored?.previewUrl ? (
            <button
              type="button"
              className={styles.link}
              onClick={() => onPreview(stored.previewUrl!)}
            >
              {fileName}
            </button>
          ) : (
            (fileName ?? '-')
          )}
        </div>
        <ActionButton
          intent="quaternary"
          appearance="outlined"
          disabled={!editable}
          onClick={() => input.current?.click()}
        >
          {bc('chooseFile')}
        </ActionButton>
        <input
          ref={input}
          type="file"
          hidden
          accept={COPY_EXTENSIONS.map((extension) => `.${extension}`).join(',')}
          aria-label={bc('saleResult.file')}
          onChange={(e) => {
            choose(e.target.files?.[0]);
            e.target.value = '';
          }}
        />
      </div>
    </Field>
  );
}

/** `boxed`: Edit draws the two values as disabled inputs. */
export function ListingTable({ detail: d, boxed }: { detail: BrokerageContract; boxed?: boolean }) {
  const listing = listingInfo(d);
  const value = (text: string, width = '') =>
    boxed ? <div className={`${styles.readonlyBox} ${width}`}>{text}</div> : text;
  return (
    <div className={form.table}>
      <div className={form.row}>
        <Field label={bc('listing.status')}>{value(listing.status)}</Field>
        <Field label={bc('listing.startDate')}>{value(listing.startDate, styles.date)}</Field>
      </div>
    </div>
  );
}

/** Round / Changed Terms / Extension Period / Approval / Executed Copy / Status, one row per annex. */
export function AnnexTable({
  annexes,
  onPreview,
}: {
  annexes: ContractAnnex[];
  onPreview: (url: string) => void;
}) {
  const last = annexes.at(-1);
  const rejection = last
    ? rejectionText(approvalRounds(last.histories, tradeProcessCode('sale', 'ANX')))
    : null;
  return (
    <>
      <div className={styles.schedule}>
        <table>
          <thead>
            <tr>
              <th>{bc('annex.round')}</th>
              <th>{bc('annex.changedTerms')}</th>
              <th>{bc('annex.period')}</th>
              <th>{bc('annex.approval')}</th>
              <th>{bc('annex.executedCopy')}</th>
              <th>{bc('annex.status')}</th>
            </tr>
          </thead>
          <tbody>
            {annexes.map(({ detail: annex, histories }, index) => {
              const state = documentState(annexState(annex));
              const copy = annex.executedCopy;
              const copyText =
                copy &&
                (annex.sgnAprvDt
                  ? bc('annex.completedOn', { date: anyDate(annex.sgnAprvDt) })
                  : copy.fileNm || copy.fileUnqId);
              return (
                <tr key={annex.srvcCtrtCd}>
                  <td>{annexRoundNo(annex, index)}</td>
                  <td>
                    <div>
                      {bc('annex.salePrice', { amount: moneyText(annex.prpPrc, annex.crncCd) })}
                    </div>
                    {annex.feeTerms?.feeYn === 'Y' && (
                      <div>{bc('annex.extensionFee', { amount: feeText(annex.feeTerms) })}</div>
                    )}
                  </td>
                  <td>{annexPeriod(annex)}</td>
                  <td>
                    {annexApprovalText(approvalRounds(histories, tradeProcessCode('sale', 'ANX')))}
                  </td>
                  <td>
                    {copy?.previewUrl ? (
                      <button
                        type="button"
                        className={styles.link}
                        onClick={() => onPreview(copy.previewUrl!)}
                      >
                        {copyText}
                      </button>
                    ) : (
                      (copyText ?? '-')
                    )}
                  </td>
                  <td>
                    {state ? <StatusBadge color={state.color}>{state.text}</StatusBadge> : '-'}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      {rejection && (
        <div className={form.table}>
          <RejectionRow text={rejection} />
        </div>
      )}
    </>
  );
}

/**
 * Fee payment confirmation: the fee with how it was calculated, then its installments. With `onPaid` (Edit) an
 * unpaid installment that is due takes a payment date and [Paid].
 */
export function FeeConfirmation({
  number,
  title,
  detail: d,
  annexes,
  rows,
  withNotes,
  boxed,
  onPaid,
}: {
  number: number;
  title: string;
  detail: BrokerageContract;
  annexes: ContractAnnex[];
  rows: FeeRow[];
  /** "Payment confirmed" / "No fee, …" above the table. */
  withNotes?: boolean;
  /** Edit draws the fee in a disabled input, with what explains it under the box. */
  boxed?: boolean;
  onPaid?: (row: FeeRow, paidDate: string) => void;
}) {
  const [dates, setDates] = useState<Record<string, Dayjs | null>>({});
  // Without a fee of its own the contract still lists the fees of its extension annexes.
  const skipped = isFeeSkipped(d) && rows.length === 0;
  const summary = feeSummary(
    d,
    annexes.map((annex) => annex.detail),
  );
  const allPaid = rows.length > 0 && rows.every((row) => row.paid);
  const paidBadge = documentState('PAID')!;
  const total = rows.reduce((sum, row) => sum + row.amount, 0);

  const paymentDate = (row: FeeRow) => {
    if (row.paid) return row.paidDate;
    if (!onPaid || !row.enabled) return '-';
    const date = row.feeId in dates ? dates[row.feeId] : dayjs();
    return (
      <span className={styles.inline}>
        <AppDatePicker
          className={styles.date}
          aria-label={`${bc('payment.date')} ${row.type}`}
          format="DD-MM-YYYY"
          placeholder="DD-MM-YYYY"
          value={date}
          disabledDate={(value) => value.isAfter(dayjs(), 'day')}
          onChange={(value) => setDates((prev) => ({ ...prev, [row.feeId]: value }))}
        />
        <ActionButton
          intent="secondary"
          appearance="outlined"
          disabled={!date}
          onClick={() => onPaid(row, date!.format('YYYY-MM-DD'))}
        >
          {bc('actions.PAID')}
        </ActionButton>
      </span>
    );
  };

  const feeLine = (
    <span className={styles.inline}>
      {summary.main}
      {/* The reason of a skipped fee goes under the box, not into it. */}
      {summary.faint && !(boxed && skipped) && (
        <span className={styles.faint}>{summary.faint}</span>
      )}
    </span>
  );
  const underFee = [
    ...(boxed && skipped && summary.faint ? [summary.faint] : []),
    ...summary.notes,
  ].map((note) => (
    <div key={note} className={styles.feeNote}>
      {note}
    </div>
  ));

  return (
    <section>
      <SubTitle number={number} title={title} />
      {withNotes && skipped && <Note icon="info">{bc('fee.skippedNote')}</Note>}
      {withNotes && !skipped && allPaid && <Note icon="done">{bc('fee.confirmed')}</Note>}
      <div className={form.table}>
        <div className={form.row}>
          <Field label={bc('brokerageFee')}>
            {boxed ? (
              <>
                <div className={styles.readonlyBox}>{feeLine}</div>
                {underFee}
              </>
            ) : (
              <div>
                {feeLine}
                {underFee}
              </div>
            )}
          </Field>
        </div>
        {!skipped && rows.length > 0 && (
          <div className={form.row}>
            <Field label={bc('fee.paymentConfirmation')}>
              <div className={styles.schedule}>
                <table className={styles.columns}>
                  <thead>
                    <tr>
                      <th>{bc('schedule.type')}</th>
                      <th className={styles.amount}>{bc('schedule.amount')}</th>
                      <th>{bc('payment.deadline')}</th>
                      <th>{bc('payment.status')}</th>
                      <th>{bc('payment.date')}</th>
                    </tr>
                  </thead>
                  <tbody>
                    {rows.map((row) => {
                      const state = documentState(row.paid ? 'PAID' : 'UNPAID')!;
                      return (
                        <tr key={row.feeId}>
                          <td>{row.type}</td>
                          <td className={styles.amount}>{moneyText(row.amount, row.currency)}</td>
                          <td>{row.dueDate}</td>
                          <td>
                            <StatusBadge color={state.color}>{state.text}</StatusBadge>
                          </td>
                          <td>{paymentDate(row)}</td>
                        </tr>
                      );
                    })}
                  </tbody>
                  {rows.length > 1 && (
                    <tfoot>
                      <tr>
                        <td>{bc('schedule.total')}</td>
                        <td className={styles.amount}>{moneyText(total, rows[0].currency)}</td>
                        <td />
                        <td>
                          {allPaid && (
                            <StatusBadge color={paidBadge.color}>{paidBadge.text}</StatusBadge>
                          )}
                        </td>
                        <td />
                      </tr>
                    </tfoot>
                  )}
                </table>
              </div>
            </Field>
          </div>
        )}
      </div>
    </section>
  );
}
