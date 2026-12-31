import { useTranslation } from 'react-i18next';
import type { TFunction } from 'i18next';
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
  AUCTION_PAGE_SIZE,
  AUCTION_RESULT,
  AUCTION_STATUS,
  NOTICE_STATUS,
  auctionBreadcrumb,
  auctionResultOf,
  auctionSearchTypeOptions,
  auctionStatusCodes,
  auctionStatusOf,
  auctionStatusOptions,
  bidderCountText,
} from '../_shared/auction-constants';
import NoticeFilterItems from '../_shared/NoticeFilterItems';
import { INITIAL_NOTICE_FILTER, toNoticeSearch } from '../_shared/notice-filter';
import type { NoticeFilter } from '../_shared/notice-filter';
import BidderListPopup from './BidderListPopup';
import { useBidderAuctions, useOpenBidderAuction } from './use-bidders';
import styles from '../_shared/auction.module.scss';

// Bidder Management - List (VPA06050201): auctions whose notice was posted; a row opens its bidders.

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

const columnsOf = (t: TFunction): TableColumnsType<AuctionItem> => [
  {
    title: t('auction.fields.noticeStatus'),
    dataIndex: 'noticeSttsCd',
    width: 129,
    align: 'center',
    sorter: true,
    render: (v?: string) => <CodeBadge specs={NOTICE_STATUS} code={v} />,
  },
  {
    title: t('auction.fields.auctionStatus'),
    dataIndex: 'auctnSttsCd',
    width: 130,
    align: 'center',
    sorter: true,
    render: (_v, row) => <CodeBadge specs={AUCTION_STATUS} code={auctionStatusOf(row)} />,
  },
  {
    title: t('auction.fields.auctionResult'),
    key: 'auctnResult',
    width: 130,
    align: 'center',
    sorter: true,
    render: (_v, row) => (
      <CodeBadge specs={AUCTION_RESULT} code={auctionResultOf(row.auctnSttsCd)} />
    ),
  },
  {
    title: t('auction.fields.noticeNo'),
    dataIndex: 'ntcNo',
    width: 150,
    align: 'center',
    sorter: true,
    render: (v?: string) => v || '-',
  },
  {
    title: t('auction.fields.auctionNo'),
    dataIndex: 'auctnNo',
    width: 150,
    align: 'center',
    sorter: true,
  },
  {
    title: t('auction.fields.auctionName'),
    width: 132,
    ellipsis: true,
    dataIndex: 'auctnNm',
    sorter: true,
  },
  {
    title: t('auction.fields.numberOfBidders'),
    dataIndex: 'bidderCount',
    width: 130,
    align: 'center',
    sorter: true,
    render: (_v, row) => bidderCountText(row),
  },
  {
    title: t('auction.fields.noticeStart'),
    dataIndex: 'pbancBgngDt',
    width: 150,
    sorter: true,
    render: (v?: string) => <DateTimeText value={v} />,
  },
  {
    title: t('auction.fields.applicationDeadline'),
    dataIndex: 'aplyEndDt',
    width: 150,
    sorter: true,
    render: (v?: string) => <DateTimeText value={v} />,
  },
  {
    title: t('auction.fields.auctionStart'),
    dataIndex: 'auctnBgngDt',
    width: 150,
    sorter: true,
    render: (v?: string) => <DateTimeText value={v} />,
  },
  {
    title: t('auction.fields.auctionEnd'),
    dataIndex: 'auctnEndDt',
    width: 149,
    sorter: true,
    render: (v?: string) => <DateTimeText value={v} />,
  },
];
const TABLE_WIDTH = 1550;

export default function BidderManagement() {
  const { t } = useTranslation();
  const title = t('auction.titles.bidder');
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
      <SysTitleBar title={title} breadcrumb={auctionBreadcrumb(title)} />
      <SysFilterPanel className={styles.filter}>
        <NoticeFilterItems value={list.draft} onChange={list.setDraft} />
        <SysFilterItem label={t('auction.fields.auctionStatus')}>
          <AppSelect
            value={list.draft.status}
            options={auctionStatusOptions()}
            onChange={(v) => list.setDraft({ status: String(v ?? '') })}
          />
        </SysFilterItem>
        <SysFilterItem label={t('common.search')}>
          <AuctionSearchField
            options={auctionSearchTypeOptions()}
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
        columns={columnsOf(t)}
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
