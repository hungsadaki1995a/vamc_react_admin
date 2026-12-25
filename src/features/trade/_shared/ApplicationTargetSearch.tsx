import { useState } from 'react';
import type { CSSProperties } from 'react';
import { useTranslation } from 'react-i18next';
import type { ApplicationTarget, TradeAppKind } from '@/api/trade/trade-api';
import { SysFormModal } from '@/components/common/sys-ui/SysFormUi';
import {
  SysFilterItem,
  SysFilterPanel,
  SysPager,
  SysSearchActions,
  SysTable,
} from '@/components/common/sys-ui/SysListUi';
import TextInput from '@/components/inputs/TextInput';
import { SYS_PAGE_SIZE } from '@/config/sys-constants';
import { formatMoney } from '@/features/npl/npl-management/npl-utils';
import { usePagedList } from '@/hooks/use-paged-list';
import { consulting, targetText } from './application-display';
import { useApplicationTargetSearch } from './use-application-details';
import styles from '@/components/common/sys-ui/search-popup.module.scss';

interface TargetFilter {
  /** NPL / LOT code or name; the code of an NPL inside a LOT finds the LOT. */
  keyword: string;
  debtor: string;
}

const INITIAL_FILTER: TargetFilter = { keyword: '', debtor: '' };
/** Table body height of the design. */
const BODY_HEIGHT = 270;

/** One row is one selectable unit: an NPL, or a LOT with all its NPLs. */
const rowKeyOf = (row: ApplicationTarget) => `${row.trgtTypeCd}:${row.trgtCd}`;
/** The application is saved with the NPL code or the LOT id. */
const selectable = (row: ApplicationTarget) =>
  row.trgtTypeCd === 'LOT' ? !!row.bndLotId : !!row.bndCd;

/** VND amounts are shown bare, as in the design; another currency is named. */
function balanceText({ prnBlnc, crncCd }: ApplicationTarget) {
  if (prnBlnc == null) return '-';
  const amount = formatMoney(prnBlnc, crncCd);
  return crncCd && crncCd !== 'VND' ? `${amount} ${crncCd}` : amount;
}

/**
 * NPL Search (VPA021700P01), the common [Link NPL] popup of the sale, purchase and consulting applications.
 * The server leaves out what cannot be linked: listings in another transaction, for a purchase (and a purchase
 * consulting) those not listed, for a sale (and a sale consulting) those of another running sale application.
 */
export default function ApplicationTargetSearch({
  kind,
  type,
  onClose,
  onSelect,
}: {
  kind: TradeAppKind;
  /** Consulting type (consulting only). */
  type?: 'SALE' | 'PUR';
  onClose: () => void;
  onSelect: (target: ApplicationTarget) => void;
}) {
  const { t } = useTranslation();
  const list = usePagedList<TargetFilter>(INITIAL_FILTER);
  const [selected, setSelected] = useState<ApplicationTarget | null>(null);
  const { data, isFetching, isError, refetch } = useApplicationTargetSearch(kind, type, {
    keyword: list.applied.keyword.trim() || undefined,
    debtor: list.applied.debtor.trim() || undefined,
    ...list.pageQuery,
  });
  const total = data?.totalElements ?? 0;

  // A selection never outlives the rows it was made in.
  const search = () => {
    setSelected(null);
    if (!list.search()) void refetch();
  };
  const reset = () => {
    setSelected(null);
    if (!list.reset()) void refetch();
  };
  const pick = (row: ApplicationTarget) => {
    if (selectable(row)) setSelected(row);
  };

  return (
    <SysFormModal
      open
      width={700}
      title={consulting('search.title')}
      heading={false}
      submitText={consulting('form.selectItem')}
      submitDisabled={!selected || isFetching}
      onSubmit={() => {
        if (selected) onSelect(selected);
      }}
      onCancel={onClose}
    >
      <div
        className={styles.popup}
        style={{ '--search-body-height': `${BODY_HEIGHT}px` } as CSSProperties}
      >
        <h2>{consulting('search.title')}</h2>
        <SysFilterPanel columns={2} className={styles.filter}>
          <SysFilterItem label={consulting('search.keyword')}>
            <TextInput
              aria-label={consulting('search.keyword')}
              allowClear
              maxLength={100}
              value={list.draft.keyword}
              onChange={(e) => list.setDraft({ keyword: e.target.value })}
              onPressEnter={search}
            />
          </SysFilterItem>
          <SysFilterItem label={consulting('search.debtor')}>
            <TextInput
              aria-label={consulting('search.debtor')}
              allowClear
              maxLength={100}
              value={list.draft.debtor}
              onChange={(e) => list.setDraft({ debtor: e.target.value })}
              onPressEnter={search}
            />
          </SysFilterItem>
        </SysFilterPanel>
        <SysSearchActions onReset={reset} onSearch={search} loading={isFetching} />

        <div className={styles.results}>
          <div className={styles.total}>
            {t('common.total')} <strong>{total.toLocaleString('en-US')}</strong>
          </div>
          {isError ? (
            <div role="alert">{t('messages.trade.targetsLoadFailed')}</div>
          ) : (
            <SysTable<ApplicationTarget>
              className={styles.table}
              loading={isFetching}
              rowKey={rowKeyOf}
              dataSource={data?.content ?? []}
              scroll={{ x: 912, y: BODY_HEIGHT }}
              sort={list.sort}
              onSortChange={(sort) => {
                setSelected(null);
                list.setSort(sort);
              }}
              onRowClick={pick}
              selectedRowKey={selected ? rowKeyOf(selected) : null}
              rowSelection={{
                type: 'radio',
                columnTitle: consulting('form.selectItem'),
                columnWidth: 73,
                selectedRowKeys: selected ? [rowKeyOf(selected)] : [],
                onSelect: pick,
                getCheckboxProps: (row) => ({ disabled: !selectable(row) }),
              }}
              // `key` = the server's sort field.
              columns={[
                {
                  title: consulting('search.type'),
                  key: 'trgtTypeCd',
                  width: 80,
                  align: 'center',
                  sorter: true,
                  render: (_, row) =>
                    row.trgtTypeCd === 'LOT'
                      ? `${targetText('lot')} (${row.nplCnt ?? '-'})`
                      : 'NPL',
                },
                {
                  title: consulting('search.code'),
                  key: 'trgtCd',
                  width: 126,
                  align: 'center',
                  sorter: true,
                  render: (_, row) => row.trgtCd,
                },
                {
                  title: consulting('search.name'),
                  key: 'trgtNm',
                  width: 171,
                  align: 'center',
                  sorter: true,
                  render: (_, row) => row.trgtNm || '-',
                },
                {
                  title: consulting('search.debtor'),
                  key: 'dbtrCd',
                  width: 216,
                  align: 'center',
                  sorter: true,
                  // A LOT has no single debtor.
                  render: (_, row) =>
                    row.trgtTypeCd === 'LOT' ? '-' : row.dbtrNm || row.dbtrCd || '-',
                },
                {
                  title: targetText('outstandingPrincipal'),
                  key: 'prnBlnc',
                  width: 246,
                  align: 'center',
                  sorter: true,
                  render: (_, row) => balanceText(row),
                },
              ]}
            />
          )}
        </div>
        <SysPager
          page={list.page}
          pageSize={SYS_PAGE_SIZE}
          total={total}
          onChange={(page) => {
            setSelected(null);
            list.setPage(page);
          }}
        />
      </div>
    </SysFormModal>
  );
}
