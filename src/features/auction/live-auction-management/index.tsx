import { useState } from 'react';
import type { TableColumnsType } from 'antd';
import AppSelect from '@/components/inputs/AppSelect';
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
import type { AuctionBoardSearch, AuctionItem, AuctionSearchType } from '@/api/auction/auction-api';
import { AuctionSearchField, CodeBadge } from '../_shared/AuctionParts';
import {
  AUCTION_BREADCRUMB,
  AUCTION_PAGE_SIZE,
  AUCTION_RESULT,
  AUCTION_SEARCH_TYPE_OPTIONS,
  AUCTION_STATUS,
  AUCTION_STATUS_OPTIONS,
  auctionResultOf,
  auctionStatusCodes,
  auctionStatusOf,
  auctionTargetText,
  moneyText,
} from '../_shared/auction-constants';
import NoticeFilterItems from '../_shared/NoticeFilterItems';
import { INITIAL_NOTICE_FILTER, toNoticeSearch } from '../_shared/notice-filter';
import type { NoticeFilter } from '../_shared/notice-filter';
import LiveAuctionDetailPopup from './LiveAuctionDetailPopup';
import { useLiveAuctions } from './use-live-auctions';
import styles from '../_shared/auction.module.scss';

// Live Auction Management - List (VPA06050301): auctions whose notice was posted; a row opens the session.

const TITLE = 'Live Auction Management';

interface BoardFilter extends NoticeFilter {
  status: string;
  searchType: AuctionSearchType;
  keyword: string;
}

const INITIAL_FILTER: BoardFilter = {
  ...INITIAL_NOTICE_FILTER,
  status: '',
  searchType: 'AUCTN_NM',
  keyword: '',
};

function toSearch(filter: BoardFilter): AuctionBoardSearch {
  return {
    ...toNoticeSearch(filter),
    auctnSttsCds: auctionStatusCodes(filter.status),
    searchType: filter.searchType,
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
    render: (v?: string) => <CodeBadge specs={AUCTION_STATUS} code={auctionStatusOf(v)} />,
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
  {
    title: 'Notice No.',
    dataIndex: 'ntcNo',
    width: 130,
    align: 'center',
    render: (v?: string) => v || '-',
  },
  { title: 'Auction No.', dataIndex: 'auctnNo', width: 150, align: 'center', sorter: true },
  { title: 'Auction Name', dataIndex: 'auctnNm', sorter: true },
  {
    title: 'Starting Price',
    dataIndex: 'lowstBidPrc',
    width: 170,
    align: 'right',
    render: (v: number | undefined, row) => (
      <span className={styles.amount}>{moneyText(v, row.crncCd)}</span>
    ),
  },
  {
    title: 'Collateral',
    key: 'collateral',
    width: 220,
    render: (_v, row) => auctionTargetText(row),
  },
  {
    title: 'Number of Bidders',
    dataIndex: 'bidderCount',
    width: 150,
    align: 'center',
    render: (v?: number) => v ?? 0,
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

export default function LiveAuctionManagement() {
  const { canWrite } = useMenuPermission();
  const list = usePagedList<BoardFilter>(INITIAL_FILTER, { pageSize: AUCTION_PAGE_SIZE });
  const { data, isFetching, refetch } = useLiveAuctions(toSearch(list.applied), list.pageQuery);
  const [auctnNo, setAuctnNo] = useState<string | null>(null);

  const rows = data?.content ?? [];
  const total = data?.totalElements ?? 0;
  // Read from the list so the popup follows the reload after a session action.
  const selected = auctnNo ? rows.find((row) => row.auctnNo === auctnNo) : undefined;
  const handleSearch = () => {
    if (!list.search()) void refetch();
  };

  return (
    <SysPage>
      <SysTitleBar title={TITLE} breadcrumb={[...AUCTION_BREADCRUMB, TITLE]} />
      <SysFilterPanel columns={4}>
        <NoticeFilterItems value={list.draft} onChange={list.setDraft} />
        <SysFilterItem label="Auction Status">
          <AppSelect
            value={list.draft.status}
            options={AUCTION_STATUS_OPTIONS}
            onChange={(v) => list.setDraft({ status: String(v ?? '') })}
          />
        </SysFilterItem>
        <SysFilterItem label="Search" span={2}>
          <AuctionSearchField
            options={AUCTION_SEARCH_TYPE_OPTIONS}
            searchType={list.draft.searchType}
            keyword={list.draft.keyword}
            onChange={list.setDraft}
            onSearch={handleSearch}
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
        <LiveAuctionDetailPopup
          key={selected.auctnNo}
          auction={selected}
          canWrite={canWrite}
          onClose={() => setAuctnNo(null)}
        />
      )}
    </SysPage>
  );
}
