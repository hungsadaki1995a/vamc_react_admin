import type { CSSProperties, ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { search as searchIcon } from '@/assets/images';
import TextArea from '@/components/inputs/TextArea';
import { numberText } from './auction-constants';
import styles from './auction.module.scss';

// Numbered sections and label / value tables of the auction popups. A row holds one to three fields.

export function InfoSection({
  number,
  title,
  actions,
  children,
}: {
  /** Numbered from 1 in each step block; omitted = plain title. */
  number?: number;
  title: ReactNode;
  actions?: ReactNode;
  children?: ReactNode;
}) {
  return (
    <section className={styles.section}>
      <div className={styles.sectionTitle}>
        {number !== undefined && <span className={styles.sectionNumber}>{number}</span>}
        <h4>{title}</h4>
        {actions && <div className={styles.sectionActions}>{actions}</div>}
      </div>
      {children}
    </section>
  );
}

export function InfoTable({ children }: { children: ReactNode }) {
  return <div className={styles.table}>{children}</div>;
}

export function InfoRow({ children }: { children: ReactNode }) {
  return <div className={styles.row}>{children}</div>;
}

export function InfoField({
  label,
  required,
  error,
  hint,
  look = 'text',
  width,
  children,
}: {
  label: string;
  required?: boolean;
  error?: string;
  hint?: ReactNode;
  /** `box` = the value in a grey read-only box, `control` = inputs. */
  look?: 'text' | 'box' | 'control';
  /** Fixed width in px (label included); the other fields of the row share the rest. */
  width?: number;
  children: ReactNode;
}) {
  return (
    <div
      className={styles.infoField}
      style={width ? ({ '--field-flex': `0 0 ${width}px` } as CSSProperties) : undefined}
    >
      <div className={styles.infoLabel}>
        {/* One inline box so a wrapped label keeps the * right after the text. */}
        <span>
          {label}
          {required && <em>{'\u00a0*'}</em>}
        </span>
      </div>
      <div className={styles.infoValue}>
        {look === 'control' && children}
        {look === 'box' && <ReadonlyBox>{children}</ReadonlyBox>}
        {look === 'text' && <div className={styles.infoText}>{children}</div>}
        {hint && <div className={styles.fieldHint}>{hint}</div>}
        {error && (
          <div className={styles.fieldError} role="alert">
            {error}
          </div>
        )}
      </div>
    </div>
  );
}

/** Value nobody can type, drawn as a grey input. */
export function ReadonlyBox({ width, children }: { width?: number; children?: ReactNode }) {
  return (
    <div className={styles.box} style={width ? { flex: `0 0 ${width}px` } : undefined}>
      {children}
    </div>
  );
}

/** Grey box with the magnifier; a click opens a search popup. */
export function SearchBox({
  label,
  value,
  placeholder = '',
  disabled,
  invalid,
  onOpen,
}: {
  label: string;
  value?: string;
  placeholder?: string;
  disabled?: boolean;
  invalid?: boolean;
  onOpen: () => void;
}) {
  const { t } = useTranslation();
  return (
    <button
      type="button"
      className={`${styles.box} ${styles.searchBox}`}
      aria-label={value ? `${label}: ${value}` : t('auction.search.target', { target: label })}
      data-invalid={invalid || undefined}
      disabled={disabled}
      onClick={onOpen}
    >
      <span>{value || placeholder}</span>
      <img src={searchIcon} alt="" width={16} height={16} />
    </button>
  );
}

/** Text area with the "0 / 2,000" counter under its right corner. */
export function CountedTextArea({
  label,
  value,
  max,
  placeholder,
  invalid,
  onChange,
}: {
  label: string;
  value: string;
  max: number;
  placeholder?: string;
  invalid?: boolean;
  onChange: (value: string) => void;
}) {
  return (
    <div className={styles.counted}>
      <TextArea
        aria-label={label}
        rows={7}
        maxLength={max}
        placeholder={placeholder}
        value={value}
        status={invalid ? 'error' : undefined}
        onChange={(e) => onChange(e.target.value)}
      />
      <div className={styles.counter}>
        <em>{numberText(value.length)}</em> / {numberText(max)}
      </div>
    </div>
  );
}
