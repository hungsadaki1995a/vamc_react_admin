import { useState } from 'react';
import dayjs from 'dayjs';
import type { Dayjs } from 'dayjs';
import ActionButton from '@/components/common/actions/ActionButton';
import StatusBadge from '@/components/common/badge/StatusBadge';
import AppDatePicker from '@/components/inputs/AppDatePicker';
import type { ConsultingContract } from '@/api/trade/consulting-contract-api';
import { StepCircle } from '../_shared/ApplicationFields';
import { common, dateText } from '../_shared/application-display';
import { bc, documentState } from '../_shared/brokerage-contract-display';
import {
  PROGRESS,
  STEPS,
  activeStep,
  cc,
  discontinuedStep,
  documentText,
  feeSummary,
  progressText,
  reportDeadline,
  stepDocuments,
  stepPhase,
  typeText,
} from './consulting-contract-display';
import type { Payment } from './consulting-contract-display';
import form from '../_shared/application-form.module.scss';
import parts from '../_shared/application-parts.module.scss';
import styles from '../_shared/brokerage-contract.module.scss';

// Building blocks of the consulting contract Details and Edit popups.

/** Progress status and consulting type. */
export function ConsultingBadges({ detail: d }: { detail: ConsultingContract }) {
  const code = d.progressLabelCd;
  return (
    <>
      {code && (
        <StatusBadge color={PROGRESS[code][1]} variant="filled">
          {progressText(code)}
        </StatusBadge>
      )}
      {d.cnsltTyCd && <StatusBadge>{typeText(d)}</StatusBadge>}
    </>
  );
}

/** The grey card: contract, counterparty, fee, report deadline and staff in charge. */
export function ConsultingSummary({
  detail: d,
  onStaff,
}: {
  detail: ConsultingContract;
  /** Given when the signed-in employee may change the staff in charge. */
  onStaff?: () => void;
}) {
  const fee = feeSummary(d);
  const deadline = reportDeadline(d);
  const issued = d.reportDeadlineLabelCd === 'ISSUED';
  return (
    <div className={form.summary}>
      <div>
        <span>{bc('contractNo')}</span>
        <strong>{d.srvcCtrtNo || '-'}</strong>
        <small>
          {bc('documentNo')} {d.ctrDocNum || '-'}
        </small>
        <div className={form.badges}>
          <ConsultingBadges detail={d} />
        </div>
      </div>
      <div>
        <span>{bc('counterparty')}</span>
        <strong>{d.mbrNm || d.companyNm || '-'}</strong>
        {d.mbrNm && d.companyNm && <small>{d.companyNm}</small>}
      </div>
      <div>
        <span>{cc('consultingFee')}</span>
        <strong>{fee.value}</strong>
        <small>{fee.note}</small>
      </div>
      <div>
        <span>{cc('reportDeadline')}</span>
        <strong>
          {issued && d.cnsltRptpOpenDt
            ? cc('issued', { date: dateText(d.cnsltRptpOpenDt) })
            : deadline.date}
        </strong>
        {!issued && deadline.badge && (
          <div className={form.badges}>
            <StatusBadge color={deadline.badge.color}>{deadline.badge.text}</StatusBadge>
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
 * Drafting Contract → Consulting in Progress → Additional Consultation → Consulting Completed, each with its
 * documents. A reached card shows its block.
 */
export function ConsultingStepper({
  detail: d,
  onSelect,
}: {
  detail: ConsultingContract;
  onSelect: (index: number) => void;
}) {
  const active = activeStep(d);
  const stopped = discontinuedStep(d);
  return (
    <ol className={form.stepper}>
      {STEPS.map((step, index) => {
        const disabled = stepPhase(d, index) === 'disabled';
        // The cards draw a step not reached as the next one.
        const phase = stepPhase(d, index) === 'disabled' ? 'next' : stepPhase(d, index);
        return (
          <li key={step} data-phase={phase}>
            <button
              type="button"
              className={parts.stepButton}
              disabled={disabled}
              aria-current={index === active ? 'step' : undefined}
              onClick={() => onSelect(index)}
            >
              <span className={form.stepHead}>
                <StepCircle phase={phase} number={index + 1} />
                <strong>{progressText(step)}</strong>
                {index === stopped && (
                  <StatusBadge color="red">{progressText('DISCONTINUED')}</StatusBadge>
                )}
              </span>
              <span className={styles.docs}>
                {stepDocuments(d, index).map((document) => {
                  // Only the step the contract is at shows where its documents stand.
                  const state =
                    index === active && document.state !== 'NOT_STARTED'
                      ? documentState(document.state)
                      : null;
                  return (
                    <span key={document.code} className={styles.docRow}>
                      <span>{documentText(document.code)}</span>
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

/** Installments with their payment state; with `onPaid` an open one can be confirmed. */
export function PaymentTable({
  rows,
  paidLabel,
  onPaid,
}: {
  rows: Payment[];
  /** "Advance Paid" or "Paid". */
  paidLabel: string;
  /** Given in Edit to whoever may confirm a payment; `paidDt` is `yyyy-MM-dd`, today when empty. */
  onPaid?: (feeId: string, paidDt?: string) => void;
}) {
  const [dates, setDates] = useState<Record<string, Dayjs | null>>({});
  return (
    <div className={styles.schedule}>
      <table>
        <thead>
          <tr>
            <th>{bc('schedule.type')}</th>
            <th className={styles.amount}>{bc('schedule.amount')}</th>
            <th>{cc('paymentDeadline')}</th>
            <th>{bc('payment.status')}</th>
            <th>{cc('paymentDate')}</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((row) => {
            const state = documentState(row.paid ? 'PAID' : 'UNPAID')!;
            return (
              <tr key={row.key}>
                <td>{row.type}</td>
                <td className={styles.amount}>{row.amount}</td>
                <td>{row.deadline}</td>
                <td>
                  <StatusBadge color={state.color}>{state.text}</StatusBadge>
                </td>
                <td>
                  {onPaid && row.enabled && row.feeId ? (
                    <span className={styles.inline}>
                      <AppDatePicker
                        className={styles.date}
                        aria-label={`${row.type} ${cc('paymentDate')}`}
                        format="DD-MM-YYYY"
                        placeholder="DD-MM-YYYY"
                        value={dates[row.key] ?? null}
                        disabledDate={(value) => value.isAfter(dayjs(), 'day')}
                        onChange={(value) => setDates((prev) => ({ ...prev, [row.key]: value }))}
                      />
                      <ActionButton
                        intent="quaternary"
                        appearance="outlined"
                        onClick={() => onPaid(row.feeId!, dates[row.key]?.format('YYYY-MM-DD'))}
                      >
                        {paidLabel}
                      </ActionButton>
                    </span>
                  ) : (
                    row.paidDate
                  )}
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
