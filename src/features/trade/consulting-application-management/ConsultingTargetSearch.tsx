import { useState } from 'react';
import { getConsultingTargets, type ConsultingTarget } from '@/api/trade/trade-api';
import { useApiQuery } from '@/hooks/use-api-query';
import ActionButton from '@/components/common/actions/ActionButton';
import Popup from '@/components/common/popup/Popup';
import DataTable from '@/components/common/table/DataTable';
import TextInput from '@/components/inputs/TextInput';
import { formatAmount } from '@/utils/system-utils';
import s from './targets.module.scss';

interface Props {
  type: 'SALE' | 'PUR';
  onClose: () => void;
  onSelect: (target: ConsultingTarget) => void;
}
export default function ConsultingTargetSearch({ type, onClose, onSelect }: Props) {
  const [keyword, setKeyword] = useState('');
  const [debtor, setDebtor] = useState('');
  const [query, setQuery] = useState({ keyword: '', debtor: '', page: 1 });
  const [selected, setSelected] = useState<ConsultingTarget>();
  const { data, isFetching, isError, refetch } = useApiQuery(
    ['consulting', 'targets', type, query],
    () => getConsultingTargets(type, query.keyword, query.debtor, query.page),
  );
  function search() {
    setSelected(undefined);
    if (query.page === 1 && keyword.trim() === query.keyword && debtor.trim() === query.debtor)
      void refetch();
    setQuery({ keyword: keyword.trim(), debtor: debtor.trim(), page: 1 });
  }
  const valid = (row: ConsultingTarget) =>
    row.trgtTypeCd === 'LOT' ? !!row.bndLotId : !!row.bndCd;
  return (
    <Popup
      open
      width={990}
      title="Link NPL"
      footerAlign="right"
      onCancel={onClose}
      cancelText="Cancel"
      confirmText="Select"
      confirmDisabled={!selected || isFetching}
      onConfirm={() => {
        if (selected) onSelect(selected);
      }}
    >
      <div className={s.search}>
        <TextInput
          allowClear
          maxLength={100}
          value={keyword}
          onChange={(ev) => setKeyword(ev.target.value)}
          placeholder="NPL / LOT code or name"
          onPressEnter={search}
        />
        <TextInput
          allowClear
          value={debtor}
          onChange={(ev) => setDebtor(ev.target.value)}
          placeholder="Debtor code or name"
          onPressEnter={search}
        />
        <ActionButton action="search" onClick={search}>
          Search
        </ActionButton>
      </div>
      {isError ? (
        <div role="alert">Unable to load eligible NPLs.</div>
      ) : (
        <DataTable<ConsultingTarget>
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
            getCheckboxProps: (r) => ({ disabled: !valid(r) }),
          }}
          onRow={(r) => ({
            onClick: () => {
              if (valid(r)) setSelected(r);
            },
          })}
          columns={[
            { title: 'Type', dataIndex: 'trgtTypeCd' },
            { title: 'NPL / LOT Code', dataIndex: 'trgtCd' },
            { title: 'Name', dataIndex: 'trgtNm' },
            { title: 'NPLs', dataIndex: 'nplCnt', align: 'center' },
            { title: 'Debtor', key: 'debtor', render: (_, r) => r.dbtrNm || r.dbtrCd || '-' },
            {
              title: 'Outstanding Principal Balance',
              align: 'right',
              key: 'balance',
              render: (_, r) =>
                r.prnBlnc == null ? '-' : formatAmount(r.prnBlnc) + ' ' + (r.crncCd || ''),
            },
          ]}
        />
      )}
    </Popup>
  );
}
