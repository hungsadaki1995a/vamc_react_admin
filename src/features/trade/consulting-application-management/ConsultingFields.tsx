import type { ReactNode } from 'react';
import { closeCircleFilled, search as searchIcon } from '@/assets/images';
import StatusBadge from '@/components/common/badge/StatusBadge';
import TextArea from '@/components/inputs/TextArea';
import form from '../sale-application-management/sale-application-form.module.scss';
import styles from './consulting.module.scss';

// Building blocks of the popups; the look is the one of the sale brokerage form (same design).

export type Phase = 'completed' | 'current' | 'next' | 'disabled';

export function StepCircle({ phase, number }: { phase: Phase; number: number }) {
  return <span className={form.circle}>{phase === 'completed' ? '✓' : number}</span>;
}

export function BlockTitle({
  phase,
  number,
  title,
  subtitle,
  action,
  blockRef,
}: {
  phase: Phase;
  number?: number;
  title: string;
  subtitle?: string;
  action?: ReactNode;
  blockRef?: (el: HTMLDivElement | null) => void;
}) {
  return (
    <div ref={blockRef} className={form.blockTitle} data-phase={phase}>
      {number !== undefined && <StepCircle phase={phase} number={number} />}
      <h3>{title}</h3>
      {subtitle && <span className={form.subtitle}>{subtitle}</span>}
      {action && <span className={form.blockAction}>{action}</span>}
    </div>
  );
}

export function Field({
  label,
  required,
  error,
  children,
}: {
  label: string;
  required?: boolean;
  error?: string;
  children: ReactNode;
}) {
  return (
    <div className={form.field}>
      <div className={form.label}>
        <span>
          {label}
          {required && <em className={form.required}>{'\u00a0*'}</em>}
        </span>
      </div>
      <div className={form.value}>
        {children}
        {error && (
          <div className={form.error} role="alert">
            {error}
          </div>
        )}
      </div>
    </div>
  );
}

/** Search input of the design: read only, a click opens the search popup. */
export function PickInput({
  label,
  value,
  placeholder,
  disabled,
  invalid,
  clearLabel,
  onOpen,
  onClear,
}: {
  label: string;
  value?: string;
  placeholder: string;
  disabled?: boolean;
  invalid?: boolean;
  clearLabel: string;
  onOpen: () => void;
  onClear?: () => void;
}) {
  return (
    <div className={form.pick}>
      <button
        type="button"
        className={form.pickButton}
        aria-label={value ? `${label}: ${value}` : `${label}: ${placeholder}`}
        data-empty={!value}
        data-invalid={invalid}
        disabled={disabled}
        onClick={onOpen}
      >
        <span className={form.pickText}>{value || placeholder}</span>
        <img src={searchIcon} alt="" width={16} height={16} />
      </button>
      {value && onClear && !disabled && (
        <button type="button" className={form.pickClear} aria-label={clearLabel} onClick={onClear}>
          <img src={closeCircleFilled} alt="" width={14} height={14} />
        </button>
      )}
    </div>
  );
}

export function LimitedTextArea({
  label,
  value,
  max = 1000,
  rows,
  placeholder,
  disabled,
  invalid,
  onChange,
}: {
  label: string;
  value: string;
  max?: number;
  rows: number;
  placeholder: string;
  disabled?: boolean;
  invalid?: boolean;
  onChange: (value: string) => void;
}) {
  return (
    <>
      <TextArea
        aria-label={label}
        rows={rows}
        maxLength={max}
        placeholder={placeholder}
        disabled={disabled}
        status={invalid ? 'error' : undefined}
        value={value}
        onChange={(e) => onChange(e.target.value)}
      />
      <div className={styles.counter}>
        {value.length}/{max.toLocaleString('en-US')}
      </div>
    </>
  );
}

export interface SummaryCell {
  label: string;
  value?: string;
  note?: ReactNode;
}

/** The grey card with the five values of the application. */
export function Summary({
  cells,
  channel,
  status,
}: {
  cells: SummaryCell[];
  channel: string;
  status?: ReactNode;
}) {
  return (
    <div className={form.summary}>
      {cells.map((cell, index) => (
        <div key={cell.label}>
          <span>{cell.label}</span>
          <strong>{cell.value || '-'}</strong>
          {index === 0 ? (
            <div className={form.badges}>
              {status}
              <StatusBadge>{channel}</StatusBadge>
            </div>
          ) : (
            cell.note && <small>{cell.note}</small>
          )}
        </div>
      ))}
    </div>
  );
}
