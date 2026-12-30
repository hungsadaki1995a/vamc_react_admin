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
import { useHomeFilterHandoff } from '@/hooks/use-home-filter-handoff';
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
  NOTICE_STATUS,
  auctionResultOf,
  auctionStatusCodes,
  auctionStatusOf,
  bidderCountText,
} from '../_shared/auction-constants';
import NoticeFilterItems from '../_shared/NoticeFilterItems';
import { INITIAL_NOTICE_FILTER, toNoticeSearch } from '../_shared/notice-filter';
import type { NoticeFilter } from '../_shared/notice-filter';
import BidderListPopup from './BidderListPopup';
import { useBidderAuctions, useOpenBidderAuction } from './use-bidders';
import styles from '../_shared/auction.module.scss';

// Bidder Management - List (VPA06050201): auctions whose notice was posted; a row opens its bidders.

const TITLE = 'Bidder Management';

interface BoardFilter extends NoticeFilter {
  status: string;
  searchType: AuctionSearchType;
  keyword: string;
  /** Pending task opened from Admin Home; not shown in the panel, cleared by [Search] / [Reset]. */
  taskCd?: string;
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
    taskCd: filter.taskCd,
  };
}

const columns: TableColumnsType<AuctionItem> = [
  {
    title: 'Notice Status',
    dataIndex: 'noticeSttsCd',
    width: 129,
    align: 'center',
    sorter: true,
    render: (v?: string) => <CodeBadge specs={NOTICE_STATUS} code={v} />,
  },
  {
    title: 'Auction Status',
    dataIndex: 'auctnSttsCd',
    width: 130,
    align: 'center',
    sorter: true,
    render: (_v, row) => <CodeBadge specs={AUCTION_STATUS} code={auctionStatusOf(row)} />,
  },
  {
    title: 'Auction Result',
    key: 'auctnResult',
    width: 130,
    align: 'center',
    sorter: true,
    render: (_v, row) => (
      <CodeBadge specs={AUCTION_RESULT} code={auctionResultOf(row.auctnSttsCd)} />
    ),
  },
  {
    title: 'Notice No.',
    dataIndex: 'ntcNo',
    width: 150,
    align: 'center',
    sorter: true,
    render: (v?: string) => v || '-',
  },
  {
    title: 'Auction No.',
    dataIndex: 'auctnNo',
    width: 150,
    align: 'center',
    sorter: true,
  },
  {
    title: 'Auction Name',
    width: 132,
    ellipsis: true,
    dataIndex: 'auctnNm',
    sorter: true,
  },
  {
    title: 'Number of Bidders',
    dataIndex: 'bidderCount',
    width: 130,
    align: 'center',
    sorter: true,
    render: (_v, row) => bidderCountText(row),
  },
  {
    title: 'Notice Start',
    dataIndex: 'pbancBgngDt',
    width: 150,
    sorter: true,
    render: (v?: string) => <DateTimeText value={v} />,
  },
  {
    title: 'Application Deadline',
    dataIndex: 'aplyEndDt',
    width: 150,
    sorter: true,
    render: (v?: string) => <DateTimeText value={v} />,
  },
  {
    title: 'Auction Start',
    dataIndex: 'auctnBgngDt',
    width: 150,
    sorter: true,
    render: (v?: string) => <DateTimeText value={v} />,
  },
  {
    title: 'Auction End',
    dataIndex: 'auctnEndDt',
    width: 149,
    sorter: true,
    render: (v?: string) => <DateTimeText value={v} />,
  },
];
const TABLE_WIDTH = 1550;

export default function BidderManagement() {
  const { canWrite } = useMenuPermission();
  const list = usePagedList<BoardFilter>(INITIAL_FILTER, { pageSize: AUCTION_PAGE_SIZE });
  const { data, isFetching, refetch } = useBidderAuctions(toSearch(list.applied), list.pageQuery);

  const rows = data?.content ?? [];
  const total = data?.totalElements ?? 0;
  const { selected, open, close } = useOpenBidderAuction(data?.content);
  // Pre-filter handed off from Admin Home My Pending Tasks (VPA01000001).
  useHomeFilterHandoff((params) => {
    close();
    list.search({
      ...INITIAL_FILTER,
      taskCd: typeof params.taskCd === 'string' ? params.taskCd : undefined,
    });
  });
  const handleSearch = () => {
    if (!list.search({ taskCd: undefined })) void refetch();
  };

  return (
    <SysPage>
      <SysTitleBar title={TITLE} breadcrumb={[...AUCTION_BREADCRUMB, TITLE]} />
      <SysFilterPanel className={styles.filter}>
        <NoticeFilterItems value={list.draft} onChange={list.setDraft} />
        <SysFilterItem label="Auction Status">
          <AppSelect
            value={list.draft.status}
            options={AUCTION_STATUS_OPTIONS}
            onChange={(v) => list.setDraft({ status: String(v ?? '') })}
          />
        </SysFilterItem>
        <SysFilterItem label="Search">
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
        fill
        className={styles.list}
        rowKey="auctnNo"
        columns={columns}
        dataSource={rows}
        loading={isFetching}
        scroll={{ x: TABLE_WIDTH }}
        sort={list.sort}
        onSortChange={list.setSort}
        onRowClick={open}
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
          onClose={close}
        />
      )}
    </SysPage>
  );
}
