import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { search as searchIcon } from '@/assets/images';
import StatusBadge from '@/components/common/badge/StatusBadge';
import { SysButton } from '@/components/common/sys-ui/SysListUi';
import AppSelect from '@/components/inputs/AppSelect';
import TextInput from '@/components/inputs/TextInput';
import form from '@/features/trade/_shared/application-form.module.scss';
import { numberText } from './auction-constants';
import type { CodeBadgeSpec } from './auction-constants';
import styles from './auction.module.scss';

// Small display blocks shared by the auction screens.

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

/** Search criteria select + search term of the lists. */
export function AuctionSearchField<T extends string>({
  options,
  searchType,
  keyword,
  onChange,
  onSearch,
}: AuctionSearchFieldProps<T>) {
  const { t } = useTranslation();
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
        placeholder={t('auction.search.placeholder')}
        allowClear
        maxLength={100}
        value={keyword}
        onChange={(e) => onChange({ keyword: e.target.value })}
        onPressEnter={onSearch}
      />
    </div>
  );
}

/** Search row inside a popup: the magnifier in the input searches, and the [Search] button of `withButton`. */
export function PopupSearchField<T extends string>({
  label,
  options,
  searchType,
  keyword,
  withButton,
  onChange,
  onSearch,
}: AuctionSearchFieldProps<T> & {
  /** What is searched, for screen readers. */
  label: string;
  withButton?: boolean;
}) {
  const { t } = useTranslation();
  return (
    <div className={styles.popupSearch} data-button={withButton || undefined}>
      <AppSelect<T>
        aria-label={t('auction.search.criteria')}
        value={searchType}
        options={options}
        onChange={(v) => onChange({ searchType: v })}
      />
      <TextInput
        aria-label={t('auction.search.term')}
        placeholder={t('auction.search.placeholder')}
        maxLength={100}
        value={keyword}
        suffix={
          <button
            type="button"
            className={styles.iconButton}
            aria-label={t('auction.search.target', { target: label })}
            onClick={onSearch}
          >
            <img src={searchIcon} alt="" width={16} height={16} />
          </button>
        }
        onChange={(e) => onChange({ keyword: e.target.value })}
        onPressEnter={onSearch}
      />
      {withButton && (
        <SysButton look="navy" onClick={onSearch}>
          {t('common.search')}
        </SysButton>
      )}
    </div>
  );
}

export interface SummaryItem {
  label: string;
  value: ReactNode;
  badge?: ReactNode;
  /** Small text under the value. */
  sub?: ReactNode;
}

/** Grey card with the main values of a detail popup. */
export function AuctionSummary({ items }: { items: SummaryItem[] }) {
  return (
    <div className={`${form.summary} ${styles.summary}`}>
      {items.map((item) => (
        <div key={item.label}>
          <span>{item.label}</span>
          <strong>{item.value ?? '-'}</strong>
          {item.badge && <div className={form.badges}>{item.badge}</div>}
          {item.sub && <small>{item.sub}</small>}
        </div>
      ))}
    </div>
  );
}

/** "Applied 5 | Pending Approval 1 | …" above a popup table, with the table buttons on the right. */
export function StatusCounts({
  items,
  action,
}: {
  items: { label: string; count?: number }[];
  action?: ReactNode;
}) {
  return (
    <div className={styles.counts}>
      {items.map((item) => (
        <span key={item.label}>
          {item.label} <strong>{numberText(item.count ?? 0)}</strong>
        </span>
      ))}
      {action && <div className={styles.sectionActions}>{action}</div>}
    </div>
  );
}
