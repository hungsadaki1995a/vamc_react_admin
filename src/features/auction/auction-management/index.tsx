import { useState } from 'react';
import type { TableColumnsType } from 'antd';
import AppSelect from '@/components/inputs/AppSelect';
import {
  DateTimeText,
  SysButton,
  SysExcelButton,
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
import type { AuctionItem, AuctionSearch, AuctionSearchType } from '@/api/auction/auction-api';
import { AuctionSearchField, CodeBadge } from '../_shared/AuctionParts';
import {
  AUCTION_APPROVAL_OPTIONS,
  AUCTION_APPROVAL_STATUS,
  AUCTION_BREADCRUMB,
  AUCTION_PAGE_SIZE,
  AUCTION_RESULT,
  AUCTION_SEARCH_TYPE_OPTIONS,
  AUCTION_STATUS,
  NOTICE_STATUS,
  auctionNoText,
  auctionResultOf,
  auctionStatusOf,
  auctionTargetText,
  moneyText,
} from '../_shared/auction-constants';
import NoticeFilterItems from '../_shared/NoticeFilterItems';
import { INITIAL_NOTICE_FILTER, toNoticeSearch } from '../_shared/notice-filter';
import type { NoticeFilter } from '../_shared/notice-filter';
import AuctionDetailPopup from './AuctionDetailPopup';
import AuctionFormPopup from './AuctionFormPopup';
import { useAuctions, useDownloadAuctionsExcel } from './use-auctions';
import styles from '../_shared/auction.module.scss';

// Auction Registration Management - List (VPA06050101).

const TITLE = 'Auction Registration Management';

interface AuctionFilter extends NoticeFilter {
  pbancSttsCd: string;
  searchType: AuctionSearchType;
  keyword: string;
  /** Pending task opened from Admin Home; not shown in the panel, cleared by [Search] / [Reset]. */
  taskCd?: string;
}

const INITIAL_FILTER: AuctionFilter = {
  ...INITIAL_NOTICE_FILTER,
  pbancSttsCd: '',
  searchType: 'AUCTN_NM',
  keyword: '',
};

function toSearch(filter: AuctionFilter): AuctionSearch {
  return {
    ...toNoticeSearch(filter),
    pbancSttsCd: filter.pbancSttsCd || undefined,
    searchType: filter.searchType,
    keyword: filter.keyword.trim() || undefined,
    taskCd: filter.taskCd,
  };
}

const columns: TableColumnsType<AuctionItem> = [
  {
    title: 'Notice Status',
    dataIndex: 'noticeSttsCd',
    width: 170,
    align: 'center',
    render: (v?: string) => <CodeBadge specs={NOTICE_STATUS} code={v} />,
  },
  {
    title: 'Approval',
    dataIndex: 'pbancSttsCd',
    width: 110,
    align: 'center',
    // Design: "-" while approval is not requested.
    render: (v?: string) =>
      v && v !== 'DR' ? <CodeBadge specs={AUCTION_APPROVAL_STATUS} code={v} /> : '-',
  },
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
  {
    title: 'Auction No.',
    dataIndex: 'auctnNo',
    width: 150,
    align: 'center',
    sorter: true,
    render: (_v, row) => auctionNoText(row),
  },
  { title: 'Auction Name', dataIndex: 'auctnNm', width: 280, sorter: true },
  {
    title: 'Collateral',
    key: 'collateral',
    width: 220,
    render: (_v, row) => auctionTargetText(row),
  },
  {
    title: 'Starting Price',
    dataIndex: 'lowstBidPrc',
    width: 170,
    align: 'right',
    sorter: true,
    render: (v: number | undefined, row) => (
      <span className={styles.amount}>{moneyText(v, row.crncCd)}</span>
    ),
  },
  {
    title: 'Notice Start',
    dataIndex: 'pbancBgngDt',
    width: 150,
    align: 'center',
    render: (v?: string) => <DateTimeText value={v} />,
  },
  {
    title: 'Application Deadline',
    dataIndex: 'aplyEndDt',
    width: 160,
    align: 'center',
    render: (v?: string) => <DateTimeText value={v} />,
  },
  {
    title: 'Auction Start',
    dataIndex: 'auctnBgngDt',
    width: 150,
    align: 'center',
    sorter: true,
    render: (v?: string) => <DateTimeText value={v} />,
  },
  {
    title: 'Auction End',
    dataIndex: 'auctnEndDt',
    width: 150,
    align: 'center',
    render: (v?: string) => <DateTimeText value={v} />,
  },
  {
    title: 'Display',
    dataIndex: 'expsrYn',
    width: 80,
    align: 'center',
    render: (v?: string) => v ?? '-',
  },
  { title: 'Staff in Charge', dataIndex: 'picNm', width: 150, render: (v?: string) => v || '-' },
];

/** closed / register / edit / detail. */
type ModalState =
  | { mode: 'form'; auctnNo: string | null }
  | { mode: 'detail'; auctnNo: string }
  | null;

export default function AuctionManagement() {
  const { canWrite } = useMenuPermission();
  const list = usePagedList<AuctionFilter>(INITIAL_FILTER, { pageSize: AUCTION_PAGE_SIZE });
  // Pre-filter handed off from Admin Home My Pending Tasks (VPA01000001).
  useHomeFilterHandoff((params) => {
    list.search({
      ...INITIAL_FILTER,
      pbancSttsCd: typeof params.pbancSttsCd === 'string' ? params.pbancSttsCd : '',
      taskCd: typeof params.taskCd === 'string' ? params.taskCd : undefined,
    });
  });
  const search = toSearch(list.applied);
  const { data, isFetching, refetch } = useAuctions(search, list.pageQuery);
  const excel = useDownloadAuctionsExcel();
  const [modal, setModal] = useState<ModalState>(null);

  const total = data?.totalElements ?? 0;
  const handleSearch = () => {
    if (!list.search({ taskCd: undefined })) void refetch();
  };
  const handleReset = () => {
    if (!list.reset()) void refetch();
  };

  return (
    <SysPage>
      <SysTitleBar title={TITLE} breadcrumb={[...AUCTION_BREADCRUMB, TITLE]} />
      <SysFilterPanel columns={4}>
        <NoticeFilterItems value={list.draft} onChange={list.setDraft} />
        <SysFilterItem label="Approval Status">
          <AppSelect
            value={list.draft.pbancSttsCd}
            options={AUCTION_APPROVAL_OPTIONS}
            onChange={(v) => list.setDraft({ pbancSttsCd: String(v ?? '') })}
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
      <SysSearchActions onReset={handleReset} onSearch={handleSearch} loading={isFetching} />
      <SysSectionHeader
        total={total}
        actions={
          <>
            <SysExcelButton
              disabled={total === 0}
              loading={excel.isPending}
              onClick={() => excel.mutate(search)}
            />
          </>
        }
        primaryActions={
          canWrite && (
            <SysButton look="navy" onClick={() => setModal({ mode: 'form', auctnNo: null })}>
              New
            </SysButton>
          )
        }
      />
      <SysTable<AuctionItem>
        rowKey="auctnNo"
        columns={columns}
        dataSource={data?.content ?? []}
        loading={isFetching}
        scroll={{ x: 'max-content' }}
        sort={list.sort}
        onSortChange={list.setSort}
        onRowClick={(row) => setModal({ mode: 'detail', auctnNo: row.auctnNo })}
      />
      <SysPager
        page={list.page}
        pageSize={AUCTION_PAGE_SIZE}
        total={total}
        onChange={list.setPage}
      />

      {modal?.mode === 'detail' && (
        <AuctionDetailPopup
          key={modal.auctnNo}
          auctnNo={modal.auctnNo}
          canWrite={canWrite}
          onClose={() => setModal(null)}
          onEdit={(auctnNo) => setModal({ mode: 'form', auctnNo })}
        />
      )}
      {modal?.mode === 'form' && (
        <AuctionFormPopup
          key={modal.auctnNo ?? 'new'}
          auctnNo={modal.auctnNo}
          onClose={() =>
            setModal(modal.auctnNo ? { mode: 'detail', auctnNo: modal.auctnNo } : null)
          }
          onSaved={(auctnNo) => setModal(auctnNo ? { mode: 'detail', auctnNo } : null)}
        />
      )}
    </SysPage>
  );
}
