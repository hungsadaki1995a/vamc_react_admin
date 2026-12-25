import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import type { ApplicationTarget, TradeAppKind } from '@/api/trade/trade-api';
import ActionButton from '@/components/common/actions/ActionButton';
import Popup from '@/components/common/popup/Popup';
import DataTable from '@/components/common/table/DataTable';
import TextInput from '@/components/inputs/TextInput';
import { consulting, moneyText } from './application-display';
import { useApplicationTargetSearch } from './use-application-details';
import styles from './application-parts.module.scss';

/**
 * Link NPL (VPA021700P01): one NPL or one LOT. The server leaves out what cannot be linked: for a purchase (and a
 * purchase consulting) only listed targets, for a purchase also those in another transaction.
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
  const [keyword, setKeyword] = useState('');
  const [debtor, setDebtor] = useState('');
  const [query, setQuery] = useState({ keyword: '', debtor: '', page: 1 });
  const [selected, setSelected] = useState<ApplicationTarget>();
  const { data, isFetching, isError, refetch } = useApplicationTargetSearch(kind, type, query);

  function search() {
    setSelected(undefined);
    if (query.page === 1 && keyword.trim() === query.keyword && debtor.trim() === query.debtor)
      void refetch();
    setQuery({ keyword: keyword.trim(), debtor: debtor.trim(), page: 1 });
  }
  const valid = (row: ApplicationTarget) =>
    row.trgtTypeCd === 'LOT' ? !!row.bndLotId : !!row.bndCd;

  return (
    <Popup
      open
      width={990}
      title={consulting('search.title')}
      footerAlign="right"
      onCancel={onClose}
      cancelText={t('messages.dialog.cancel')}
      confirmText={consulting('form.selectItem')}
      confirmDisabled={!selected || isFetching}
      onConfirm={() => {
        if (selected) onSelect(selected);
      }}
    >
      <div className={styles.search}>
        <TextInput
          allowClear
          maxLength={100}
          value={keyword}
          onChange={(e) => setKeyword(e.target.value)}
          placeholder={consulting('search.keyword')}
          onPressEnter={search}
        />
        <TextInput
          allowClear
          value={debtor}
          onChange={(e) => setDebtor(e.target.value)}
          placeholder={consulting('search.debtor')}
          onPressEnter={search}
        />
        <ActionButton action="search" onClick={search}>
          {t('common.search')}
        </ActionButton>
      </div>
      {isError ? (
        <div role="alert">{t('messages.trade.targetsLoadFailed')}</div>
      ) : (
        <DataTable<ApplicationTarget>
          loading={isFetching}
          rowKey="trgtCd"
          dataSource={data?.content ?? []}
          scroll={{ x: 760 }}
          pagination={{
            current: query.page,
            pageSize: 10,
            total: data?.totalElements,
            showSizeChanger: false,
            onChange: (page) => {
              setSelected(undefined);
              setQuery({ ...query, page });
            },
          }}
          rowSelection={{
            type: 'radio',
            selectedRowKeys: selected ? [selected.trgtCd] : [],
            onSelect: setSelected,
            getCheckboxProps: (row) => ({ disabled: !valid(row) }),
          }}
          onRow={(row) => ({
            onClick: () => {
              if (valid(row)) setSelected(row);
            },
          })}
          columns={[
            { title: consulting('search.type'), dataIndex: 'trgtTypeCd' },
            { title: consulting('search.code'), dataIndex: 'trgtCd' },
            { title: consulting('search.name'), dataIndex: 'trgtNm' },
            { title: consulting('search.count'), dataIndex: 'nplCnt', align: 'center' },
            {
              title: consulting('search.debtorColumn'),
              key: 'debtor',
              render: (_, row) => row.dbtrNm || row.dbtrCd || '-',
            },
            {
              title: t('trade.saleApplication.detail.details.outstandingPrincipal'),
              align: 'right',
              key: 'balance',
              render: (_, row) => moneyText(row.prnBlnc, row.crncCd),
            },
          ]}
        />
      )}
    </Popup>
  );
}
