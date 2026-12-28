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
import type { AuctionItem, AuctionSearchType } from '@/api/auction/auction-api';
import { AuctionSearchField } from '../_shared/AuctionParts';
import { RENOTICE_SEARCH_TYPE_OPTIONS } from '../_shared/auction-constants';
import { useRenoticeCandidates } from './use-auctions';

// Auction Search popup (VPA060501P04): previous auction of a re-notice, failed, suspended or won without a signature.

interface RenoticeFilter {
  searchType: AuctionSearchType;
  keyword: string;
}

const INITIAL_FILTER: RenoticeFilter = { searchType: 'AUCTN_NO', keyword: '' };

const columns: TableColumnsType<AuctionItem> = [
  { title: 'Auction No.', dataIndex: 'auctnNo', width: 150, align: 'center' },
  { title: 'Auction Name', dataIndex: 'auctnNm', ellipsis: true },
];

export interface RenoticeSearchPopupProps {
  /** The picked auction is being loaded. */
  loading: boolean;
  onSelect: (auction: AuctionItem) => void;
  onClose: () => void;
}

export default function RenoticeSearchPopup({
  loading,
  onSelect,
  onClose,
}: RenoticeSearchPopupProps) {
  const list = usePagedList<RenoticeFilter>(INITIAL_FILTER);
  const { data, isFetching, refetch } = useRenoticeCandidates(
    {
      searchType: list.applied.searchType,
      keyword: list.applied.keyword.trim() || undefined,
    },
    list.pageQuery,
  );
  const [picked, setPicked] = useState<AuctionItem | null>(null);
  const total = data?.totalElements ?? 0;
  const search = () => {
    if (!list.search()) void refetch();
  };

  return (
    <SysFormModal
      open
      width={760}
      title="Auction Search"
      submitText="Register"
      submitDisabled={!picked}
      submitting={loading}
      onSubmit={() => picked && onSelect(picked)}
      onCancel={onClose}
    >
      <SysFilterPanel columns={2}>
        <SysFilterItem label="Search" span={2}>
          <AuctionSearchField
            options={RENOTICE_SEARCH_TYPE_OPTIONS}
            searchType={list.draft.searchType}
            keyword={list.draft.keyword}
            onChange={list.setDraft}
            onSearch={search}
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
      <SysSectionHeader total={total} />
      <SysTable<AuctionItem>
        rowKey="auctnNo"
        columns={columns}
        dataSource={data?.content ?? []}
        loading={isFetching}
        scroll={{ y: 320 }}
        onRowClick={setPicked}
        rowSelection={{
          type: 'radio',
          selectedRowKeys: picked ? [picked.auctnNo] : [],
          onChange: (_k, rows) => setPicked(rows[0] ?? null),
        }}
      />
      <SysPager page={list.page} pageSize={SYS_PAGE_SIZE} total={total} onChange={list.setPage} />
    </SysFormModal>
  );
}
