import { useState } from 'react';
import type { TableColumnsType } from 'antd';
import TextInput from '@/components/inputs/TextInput';
import {
  SysFilterItem,
  SysFilterPanel,
  SysPager,
  SysSearchActions,
  SysSectionHeader,
  SysTable,
} from '@/components/common/sys-ui/SysListUi';
import { SysFormModal } from '@/components/common/sys-ui/SysFormUi';
import { SYS_PAGE_SIZE } from '@/config/sys-constants';
import { usePagedList } from '@/hooks/use-paged-list';
import type { NplCreditor } from '@/api/npl/npl-api';
import { useCreditors } from './use-npl-popups';
import type { CreditorSearch } from './use-npl-popups';
import styles from './npl-popups.module.scss';

// Creditor Search (common popup, Figma 4268:32674): one active branch of an active financial institution.

const INITIAL: CreditorSearch = { fnstNm: '', fnstBrnchNm: '' };

interface CreditorSearchPopupProps {
  /** Branch currently linked: marked (Linked) and selected at first. */
  linkedBranchCd?: string;
  onSelect: (branch: NplCreditor) => void;
  onClose: () => void;
}

export default function CreditorSearchPopup({
  linkedBranchCd,
  onSelect,
  onClose,
}: CreditorSearchPopupProps) {
  const list = usePagedList<CreditorSearch>(INITIAL);
  const { data, isFetching, refetch } = useCreditors(list.applied, list.pageQuery);
  // Kept across pages and searches.
  const [picked, setPicked] = useState<NplCreditor | null>(null);

  const selectedKey = picked ? String(picked.fnstBrnchCd) : linkedBranchCd;
  const total = data?.totalElements ?? 0;

  const search = () => {
    if (!list.search()) void refetch();
  };

  const columns: TableColumnsType<NplCreditor> = [
    {
      title: 'Financial Institution Name',
      dataIndex: 'fnstNm',
      sorter: true,
      width: 120,
      ellipsis: true,
      render: (v?: string) => v || '-',
    },
    {
      title: 'Branch Name',
      dataIndex: 'fnstBrnchNm',
      sorter: true,
      ellipsis: true,
      render: (v: string | undefined, row) => {
        const name = v || '-';
        return String(row.fnstBrnchCd) === linkedBranchCd ? `${name} (Linked)` : name;
      },
    },
    {
      title: 'Financial Institution Code',
      dataIndex: 'fnstCd',
      sorter: true,
      width: 150,
      align: 'center',
      ellipsis: true,
    },
    { title: 'Branch Code', dataIndex: 'fnstBrnchCd', sorter: true, width: 108, align: 'center' },
  ];

  return (
    <SysFormModal
      open
      width={700}
      title="Creditor Search"
      submitText="Select"
      submitDisabled={!selectedKey}
      // Nothing new picked: the linked branch stays as it is.
      onSubmit={() => (picked ? onSelect(picked) : onClose())}
      onCancel={onClose}
    >
      <div className={styles.search}>
        <SysFilterPanel columns={2} className={styles.searchFilter}>
          <SysFilterItem label="Financial Institution Name">
            <TextInput
              value={list.draft.fnstNm}
              maxLength={200}
              onChange={(e) => list.setDraft({ fnstNm: e.target.value })}
              onPressEnter={search}
            />
          </SysFilterItem>
          <SysFilterItem label="Branch Name">
            <TextInput
              value={list.draft.fnstBrnchNm}
              maxLength={200}
              onChange={(e) => list.setDraft({ fnstBrnchNm: e.target.value })}
              onPressEnter={search}
            />
          </SysFilterItem>
        </SysFilterPanel>
        <SysSearchActions
          onReset={() => {
            if (!list.reset()) void refetch();
          }}
          onSearch={search}
          loading={isFetching}
        />
        <div className={styles.results}>
          <SysSectionHeader total={total} />
          <SysTable<NplCreditor>
            className={styles.resultTable}
            rowKey={(row) => String(row.fnstBrnchCd)}
            tableLayout="fixed"
            columns={columns}
            dataSource={data?.content ?? []}
            loading={isFetching}
            scroll={{ y: 286 }}
            sort={list.sort}
            onSortChange={list.setSort}
            onRowClick={setPicked}
            rowSelection={{
              type: 'radio',
              columnTitle: 'Select',
              columnWidth: 56,
              selectedRowKeys: selectedKey ? [selectedKey] : [],
              onChange: (_keys, rows) => setPicked(rows[0] ?? null),
            }}
          />
          <SysPager
            page={list.page}
            pageSize={SYS_PAGE_SIZE}
            total={total}
            onChange={list.setPage}
          />
        </div>
      </div>
    </SysFormModal>
  );
}
