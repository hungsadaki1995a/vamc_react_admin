import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import type { TFunction } from 'i18next';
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
import { codeLabel } from '@/lib/i18n/code-label';
import type { AuctionItem, AuctionSearch, AuctionSearchType } from '@/api/auction/auction-api';
import { AuctionSearchField, CodeBadge } from '../_shared/AuctionParts';
import {
  AUCTION_APPROVAL_STATUS,
  AUCTION_PAGE_SIZE,
  AUCTION_RESULT,
  AUCTION_STATUS,
  NOTICE_STATUS,
  amountText,
  FIGURE_COLUMN,
  auctionNoText,
  auctionApprovalOptions,
  auctionBreadcrumb,
  auctionResultOf,
  auctionSearchTypeOptions,
  auctionStatusOf,
} from '../_shared/auction-constants';
import NoticeFilterItems from '../_shared/NoticeFilterItems';
import { INITIAL_NOTICE_FILTER, toNoticeSearch } from '../_shared/notice-filter';
import type { NoticeFilter } from '../_shared/notice-filter';
import AuctionDetailPopup from './AuctionDetailPopup';
import AuctionFormPopup from './AuctionFormPopup';
import { useAuctions, useDownloadAuctionsExcel } from './use-auctions';
import styles from '../_shared/auction.module.scss';

// Auction Registration Management - List (VPA06050101).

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
    title: t('auction.fields.approval'),
    dataIndex: 'pbancSttsCd',
    width: 130,
    align: 'center',
    sorter: true,
    // Design: "-" while approval is not requested.
    render: (v?: string) =>
      v && v !== 'DR' ? <CodeBadge specs={AUCTION_APPROVAL_STATUS} code={v} /> : '-',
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
    width: 131,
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
    render: (_v, row) => auctionNoText(row),
  },
  {
    title: t('auction.fields.auctionName'),
    dataIndex: 'auctnNm',
    width: 260,
    ellipsis: true,
    sorter: true,
  },
  {
    title: t('auction.fields.collateral'),
    dataIndex: 'cltrAstCd',
    width: 150,
    sorter: true,
    render: (v: string | undefined, row) => <span title={row.cltrAstNm}>{v || '-'}</span>,
  },
  {
    title: t('auction.fields.startingPrice'),
    dataIndex: 'lowstBidPrc',
    width: 160,
    ...FIGURE_COLUMN,
    sorter: true,
    render: (v?: number) => <span className={styles.amount}>{amountText(v)}</span>,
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
    width: 150,
    sorter: true,
    render: (v?: string) => <DateTimeText value={v} />,
  },
  {
    title: t('auction.fields.display'),
    dataIndex: 'expsrYn',
    width: 90,
    align: 'center',
    sorter: true,
    render: (v?: string) => codeLabel('auction.yesNo', v),
  },
  {
    title: t('auction.fields.staffInCharge'),
    dataIndex: 'picNm',
    width: 150,
    sorter: true,
    render: (v?: string) => v || '-',
  },
];
const TABLE_WIDTH = 2230;

/** closed / register / edit / detail. */
type ModalState =
  | { mode: 'form'; auctnNo: string | null }
  | { mode: 'detail'; auctnNo: string }
  | null;

export default function AuctionManagement() {
  const { t } = useTranslation();
  const title = t('auction.titles.registration');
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
      <SysTitleBar title={title} breadcrumb={auctionBreadcrumb(title)} />
      <SysFilterPanel className={styles.filter}>
        <NoticeFilterItems value={list.draft} onChange={list.setDraft} />
        <SysFilterItem label={t('auction.fields.approvalStatus')}>
          <AppSelect
            value={list.draft.pbancSttsCd}
            options={auctionApprovalOptions()}
            onChange={(v) => list.setDraft({ pbancSttsCd: String(v ?? '') })}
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
              {t('common.new')}
            </SysButton>
          )
        }
      />
      <SysTable<AuctionItem>
        fill
        className={styles.list}
        rowKey="auctnNo"
        columns={columnsOf(t)}
        dataSource={data?.content ?? []}
        loading={isFetching}
        scroll={{ x: TABLE_WIDTH }}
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
