import type { ReactNode } from 'react';
import { DownOutlined, UpOutlined } from '@ant-design/icons';
import { closeCircleFilled, search as searchIcon } from '@/assets/images';
import StatusBadge from '@/components/common/badge/StatusBadge';
import type { StatusBadgeColor, StatusBadgeVariant } from '@/components/common/badge/StatusBadge';
import AppCheckbox from '@/components/inputs/AppCheckbox';
import TextArea from '@/components/inputs/TextArea';
import { STEPS, common } from './application-display';
import type { useApplicationDocuments } from './use-application-documents';
import form from './application-form.module.scss';
import styles from './application-parts.module.scss';

// Building blocks of the application popups (Register / Edit, Details) of every kind: same design.

/** `stopped`: the step a discontinued application stopped at. */
export type Phase = 'completed' | 'current' | 'next' | 'disabled' | 'stopped';
export type Step = (typeof STEPS)[number];
export interface StepBadge {
  color: StatusBadgeColor;
  text: string;
  variant?: StatusBadgeVariant;
}

export function StepCircle({ phase, number }: { phase: Phase; number: number }) {
  return <span className={form.circle}>{phase === 'completed' ? '✓' : number}</span>;
}

/**
 * Application Receipt → Document Check → Acceptance Approval → Accepted. With `onSelect` a reached card is a
 * button that shows its block (Details).
 */
export function ProgressStepper({
  current,
  phaseOf,
  badgeOf,
  onSelect,
}: {
  /** Index of the step the application is at. */
  current: number;
  phaseOf: (index: number) => Phase;
  badgeOf: (index: number) => StepBadge | null;
  onSelect?: (step: Step) => void;
}) {
  return (
    <ol className={form.stepper}>
      {STEPS.map((step, index) => {
        const badge = badgeOf(index);
        const phase = phaseOf(index);
        const head = (
          <>
            <StepCircle phase={phase} number={index + 1} />
            <strong>{common(`detail.steps.${step}`)}</strong>
          </>
        );
        const document = (
          <>
            <span>{common(`detail.stepDocs.${step}`)}</span>
            {badge && (
              <StatusBadge color={badge.color} variant={badge.variant}>
                {badge.text}
              </StatusBadge>
            )}
          </>
        );
        const now = index === current ? 'step' : undefined;
        return onSelect ? (
          <li key={step} data-phase={phase}>
            <button
              type="button"
              className={styles.stepButton}
              disabled={index > current}
              aria-current={now}
              onClick={() => onSelect(step)}
            >
              <span className={form.stepHead}>{head}</span>
              <span className={form.stepDoc}>{document}</span>
            </button>
          </li>
        ) : (
          <li key={step} data-phase={phase} aria-current={now}>
            <div className={form.stepHead}>{head}</div>
            <div className={form.stepDoc}>{document}</div>
          </li>
        );
      })}
    </ol>
  );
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

/** A block that opens and closes (Details); `disabled` = not reached yet. */
export function CollapsibleBlock({
  phase,
  number,
  title,
  subtitle,
  badge,
  open,
  disabled,
  action,
  onToggle,
  blockRef,
  children,
}: {
  phase: Phase;
  number?: number;
  title: string;
  subtitle?: string;
  /** Label after the subtitle. */
  badge?: ReactNode;
  open: boolean;
  disabled?: boolean;
  action?: ReactNode;
  onToggle: () => void;
  blockRef: (el: HTMLElement | null) => void;
  children?: ReactNode;
}) {
  const shown = open && !disabled;
  return (
    <div className={styles.collapsible} ref={blockRef}>
      <div className={form.blockTitle} data-phase={phase}>
        {number !== undefined && <StepCircle phase={phase} number={number} />}
        <h3>{title}</h3>
        {subtitle && <span className={form.subtitle}>{subtitle}</span>}
        {badge}
        <span className={styles.blockEnd}>
          {action}
          {!disabled && (
            <button
              type="button"
              className={styles.chevron}
              aria-label={title}
              aria-expanded={shown}
              onClick={onToggle}
            >
              {shown ? <UpOutlined /> : <DownOutlined />}
            </button>
          )}
        </span>
      </div>
      {shown && children}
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

/** Received Documents of the Document Check block; view only when `disabled`. */
export function DocumentChecklist({
  documents,
  disabled,
}: {
  documents: Pick<ReturnType<typeof useApplicationDocuments>, 'types' | 'received' | 'toggle'>;
  disabled?: boolean;
}) {
  return (
    <div className={form.documents}>
      {documents.types.map((doc) => (
        <AppCheckbox
          key={doc.docTypCd}
          disabled={disabled}
          checked={documents.received.has(doc.docTypCd)}
          onChange={(e) => documents.toggle(doc.docTypCd, e.target.checked)}
        >
          {doc.label}
        </AppCheckbox>
      ))}
    </div>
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
