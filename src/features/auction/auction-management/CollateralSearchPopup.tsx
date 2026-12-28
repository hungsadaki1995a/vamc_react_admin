import { useState } from 'react';
import type { TableColumnsType } from 'antd';
import { SysFormModal } from '@/components/common/sys-ui/SysFormUi';
import {
  SysFilterItem,
  SysFilterPanel,
  SysPager,
  SysSearchActions,
  SysSectionHeader,
  SysTable,
} from '@/components/common/sys-ui/SysListUi';
import { SYS_PAGE_SIZE } from '@/config/sys-constants';
import { usePagedList } from '@/hooks/use-paged-list';
import type { CollateralSearchItem, CollateralSearchType } from '@/api/auction/auction-api';
import { AuctionSearchField } from '../_shared/AuctionParts';
import { COLLATERAL_BLOCK_REASONS } from '../_shared/auction-constants';
import { useCollateralSearch } from './use-auctions';

// Collateral Search popup (VPA060501P03): one collateral; the rows the server blocks cannot be selected.

interface CollateralFilter {
  searchType: CollateralSearchType;
  keyword: string;
}

const INITIAL_FILTER: CollateralFilter = { searchType: 'CLTR_AST_CD', keyword: '' };

const SEARCH_TYPE_OPTIONS: { value: CollateralSearchType; label: string }[] = [
  { value: 'CLTR_AST_CD', label: 'Collateral Code' },
  { value: 'CLTR_AST_NM', label: 'Collateral Name' },
];

const columns: TableColumnsType<CollateralSearchItem> = [
  { title: 'Collateral Code', dataIndex: 'cltrAstCd', width: 160, align: 'center' },
  { title: 'Collateral Name', dataIndex: 'cltrAstNm', render: (v?: string) => v || '-' },
];

export interface CollateralSearchPopupProps {
  onSelect: (collateral: CollateralSearchItem) => void;
  onClose: () => void;
}

export default function CollateralSearchPopup({ onSelect, onClose }: CollateralSearchPopupProps) {
  const list = usePagedList<CollateralFilter>(INITIAL_FILTER);
  const { data, isFetching, refetch } = useCollateralSearch(
    {
      searchType: list.applied.searchType,
      keyword: list.applied.keyword.trim() || undefined,
    },
    list.pageQuery,
  );
  const [picked, setPicked] = useState<CollateralSearchItem | null>(null);
  const total = data?.totalElements ?? 0;
  // A selection never outlives the rows it was made in.
  const search = () => {
    setPicked(null);
    if (!list.search()) void refetch();
  };
  const reset = () => {
    setPicked(null);
    if (!list.reset()) void refetch();
  };

  return (
    <SysFormModal
      open
      width={760}
      title="Collateral Search"
      submitText="Register"
      submitDisabled={!picked}
      onSubmit={() => picked && onSelect(picked)}
      onCancel={onClose}
    >
      <SysFilterPanel columns={2}>
        <SysFilterItem label="Search" span={2}>
          <AuctionSearchField
            options={SEARCH_TYPE_OPTIONS}
            searchType={list.draft.searchType}
            keyword={list.draft.keyword}
            onChange={list.setDraft}
            onSearch={search}
          />
        </SysFilterItem>
      </SysFilterPanel>
      <SysSearchActions onReset={reset} onSearch={search} loading={isFetching} />
      <SysSectionHeader total={total} />
      <SysTable<CollateralSearchItem>
        rowKey="cltrAstCd"
        columns={columns}
        dataSource={data?.content ?? []}
        loading={isFetching}
        scroll={{ y: 320 }}
        onRowClick={(row) => row.selectable && setPicked(row)}
        rowSelection={{
          type: 'radio',
          selectedRowKeys: picked ? [picked.cltrAstCd] : [],
          onChange: (_k, rows) => setPicked(rows[0] ?? null),
          getCheckboxProps: (row) => ({
            disabled: !row.selectable,
            title: COLLATERAL_BLOCK_REASONS[row.blockRsnCd ?? ''],
          }),
        }}
      />
      <SysPager
        page={list.page}
        pageSize={SYS_PAGE_SIZE}
        total={total}
        onChange={(page) => {
          setPicked(null);
          list.setPage(page);
        }}
      />
    </SysFormModal>
  );
}
