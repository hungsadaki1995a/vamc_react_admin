import type { CSSProperties, ReactNode } from 'react';
import StatusBadge from '@/components/common/badge/StatusBadge';
import AppSelect from '@/components/inputs/AppSelect';
import TextInput from '@/components/inputs/TextInput';
import type { CodeBadgeSpec } from './auction-constants';
import styles from './auction.module.scss';

// Small display blocks shared by the auction popups.

/** Badge of a code; the raw code when it is unknown, `emptyText` when there is none. */
export function CodeBadge({
  specs,
  code,
  emptyText = '-',
}: {
  specs: Record<string, CodeBadgeSpec>;
  code?: string | null;
  emptyText?: string;
}) {
  if (!code) return <span>{emptyText}</span>;
  const spec = specs[code];
  if (!spec) return <StatusBadge>{code}</StatusBadge>;
  return (
    <StatusBadge color={spec.color} variant={spec.variant ?? 'outlined'}>
      {spec.label}
    </StatusBadge>
  );
}

interface AuctionSearchFieldProps<T extends string> {
  options: { value: T; label: string }[];
  searchType: T;
  keyword: string;
  onChange: (next: { searchType?: T; keyword?: string }) => void;
  onSearch: () => void;
}

/** Search criteria select + search term. */
export function AuctionSearchField<T extends string>({
  options,
  searchType,
  keyword,
  onChange,
  onSearch,
}: AuctionSearchFieldProps<T>) {
  return (
    <div className={styles.searchBy}>
      <AppSelect<T>
        className={styles.searchBySelect}
        value={searchType}
        options={options}
        onChange={(v) => onChange({ searchType: v })}
      />
      <TextInput
        className={styles.searchByInput}
        placeholder="Enter search term"
        allowClear
        maxLength={100}
        value={keyword}
        onChange={(e) => onChange({ keyword: e.target.value })}
        onPressEnter={onSearch}
      />
    </div>
  );
}

export interface SummaryItem {
  label: string;
  value: ReactNode;
  /** Second line under the value (badge, secondary text). */
  sub?: ReactNode;
}

/** Grey summary header of the detail popups (design "Summary Card"). */
export function AuctionSummary({ items }: { items: SummaryItem[] }) {
  return (
    <div className={styles.summary} style={{ '--summary-cols': items.length } as CSSProperties}>
      {items.map((item) => (
        <div key={item.label} className={styles.summaryItem}>
          <span className={styles.summaryLabel}>{item.label}</span>
          <span className={styles.summaryValue}>{item.value ?? '-'}</span>
          {item.sub && <span className={styles.summarySub}>{item.sub}</span>}
        </div>
      ))}
    </div>
  );
}

export interface InfoCard {
  label: string;
  value: ReactNode;
  tone?: 'primary' | 'danger';
  /** Button next to the value. */
  action?: ReactNode;
}

/** Bordered figure cards of the live monitor. */
export function InfoCards({ cards }: { cards: InfoCard[] }) {
  return (
    <div className={styles.cards} style={{ '--card-cols': cards.length } as CSSProperties}>
      {cards.map((card) => (
        <div key={card.label} className={styles.card}>
          <span className={styles.cardLabel}>{card.label}</span>
          <div className={styles.rowActions}>
            <span className={styles.cardValue} data-tone={card.tone}>
              {card.value ?? '-'}
            </span>
            {card.action}
          </div>
        </div>
      ))}
    </div>
  );
}
