import { useState } from 'react';
import type { TableColumnsType } from 'antd';
import AppSelect from '@/components/inputs/AppSelect';
import TextInput from '@/components/inputs/TextInput';
import {
  DateTimeText,
  SysFilterItem,
  SysFilterPanel,
  SysPage,
  SysPager,
  SysSearchActions,
  SysSectionHeader,
  SysTable,
  SysTitleBar,
} from '@/components/common/sys-ui/SysListUi';
import { useMenuPermission } from '@/hooks/use-menu-permission';
import { usePagedList } from '@/hooks/use-paged-list';
import type { AuctionBoardSearch, AuctionItem } from '@/api/auction/auction-api';
import { CodeBadge } from '../_shared/AuctionParts';
import {
  AUCTION_BREADCRUMB,
  AUCTION_PAGE_SIZE,
  AUCTION_RESULT,
  AUCTION_STATUS,
  BOARD_STATUS_OPTIONS,
  auctionResultOf,
} from '../_shared/auction-constants';
import BidderListPopup from './BidderListPopup';
import { useBidderAuctions } from './use-bidders';

// Bidder Management - List (VPA06050201): auctions whose notice was posted; a row opens its bidders.

const TITLE = 'Bidder Management';

interface BoardFilter {
  auctnSttsCd: string;
  keyword: string;
}

const INITIAL_FILTER: BoardFilter = { auctnSttsCd: '', keyword: '' };

function toSearch(filter: BoardFilter): AuctionBoardSearch {
  return {
    auctnSttsCds: filter.auctnSttsCd ? [filter.auctnSttsCd] : undefined,
    keyword: filter.keyword.trim() || undefined,
  };
}

const columns: TableColumnsType<AuctionItem> = [
  {
    title: 'Auction Status',
    dataIndex: 'auctnSttsCd',
    width: 150,
    align: 'center',
    sorter: true,
    render: (v?: string) => <CodeBadge specs={AUCTION_STATUS} code={v} />,
  },
  {
    title: 'Auction Result',
    key: 'result',
    width: 120,
    align: 'center',
    render: (_v, row) => (
      <CodeBadge specs={AUCTION_RESULT} code={auctionResultOf(row.auctnSttsCd)} />
    ),
  },
  { title: 'Auction No.', dataIndex: 'auctnNo', width: 150, align: 'center', sorter: true },
  { title: 'Auction Name', dataIndex: 'auctnNm', sorter: true },
  {
    title: 'Number of Bidders',
    dataIndex: 'bidderCount',
    width: 150,
    align: 'center',
    render: (v?: number) => v ?? 0,
  },
  {
    title: 'Notice Start',
    dataIndex: 'pbancBgngDate',
    width: 120,
    align: 'center',
    render: (v?: string) => <DateTimeText value={v} dateOnly />,
  },
  {
    title: 'Notice End',
    dataIndex: 'pbancEndDate',
    width: 120,
    align: 'center',
    render: (v?: string) => <DateTimeText value={v} dateOnly />,
  },
  {
    title: 'Auction Start',
    dataIndex: 'auctnBgngDt',
    width: 150,
    align: 'center',
    render: (v?: string) => <DateTimeText value={v} />,
  },
  {
    title: 'Auction End',
    dataIndex: 'auctnEndDt',
    width: 150,
    align: 'center',
    render: (v?: string) => <DateTimeText value={v} />,
  },
];

export default function BidderManagement() {
  const { canWrite } = useMenuPermission();
  const list = usePagedList<BoardFilter>(INITIAL_FILTER, { pageSize: AUCTION_PAGE_SIZE });
  const { data, isFetching, refetch } = useBidderAuctions(toSearch(list.applied), list.pageQuery);
  const [auctnNo, setAuctnNo] = useState<string | null>(null);

  const rows = data?.content ?? [];
  const total = data?.totalElements ?? 0;
  // Read from the list so the popup header follows a reload after a bidder action.
  const selected = auctnNo ? rows.find((row) => row.auctnNo === auctnNo) : undefined;
  const handleSearch = () => {
    if (!list.search()) void refetch();
  };

  return (
    <SysPage>
      <SysTitleBar title={TITLE} breadcrumb={[...AUCTION_BREADCRUMB, TITLE]} />
      <SysFilterPanel columns={4}>
        <SysFilterItem label="Auction Status">
          <AppSelect
            value={list.draft.auctnSttsCd}
            options={BOARD_STATUS_OPTIONS}
            onChange={(v) => list.setDraft({ auctnSttsCd: String(v ?? '') })}
          />
        </SysFilterItem>
        <SysFilterItem label="Search" span={2}>
          <TextInput
            placeholder="Auction No. or Auction Name"
            allowClear
            maxLength={100}
            value={list.draft.keyword}
            onChange={(e) => list.setDraft({ keyword: e.target.value })}
            onPressEnter={handleSearch}
          />
        </SysFilterItem>
      </SysFilterPanel>
      <SysSearchActions
        onReset={() => {
          if (!list.reset()) void refetch();
        }}
        onSearch={handleSearch}
        loading={isFetching}
      />
      <SysSectionHeader total={total} />
      <SysTable<AuctionItem>
        rowKey="auctnNo"
        columns={columns}
        dataSource={rows}
        loading={isFetching}
        scroll={{ x: 'max-content' }}
        sort={list.sort}
        onSortChange={list.setSort}
        onRowClick={(row) => setAuctnNo(row.auctnNo)}
      />
      <SysPager
        page={list.page}
        pageSize={AUCTION_PAGE_SIZE}
        total={total}
        onChange={list.setPage}
      />

      {selected && (
        <BidderListPopup
          key={selected.auctnNo}
          auction={selected}
          canWrite={canWrite}
          onClose={() => setAuctnNo(null)}
        />
      )}
    </SysPage>
  );
}
