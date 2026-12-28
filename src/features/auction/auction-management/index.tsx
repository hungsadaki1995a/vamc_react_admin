import { useState } from 'react';
import type { TableColumnsType } from 'antd';
import { AppRangePicker } from '@/components/inputs/AppDatePicker';
import type { AppRangeValue } from '@/components/inputs/AppDatePicker';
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
import { SYS_DATE_FORMAT } from '@/config/sys-constants';
import { SYS_DIALOG_LABELS, SYS_MESSAGES } from '@/config/sys-messages';
import { useMenuPermission } from '@/hooks/use-menu-permission';
import { useNotify } from '@/hooks/use-notify';
import { usePagedList } from '@/hooks/use-paged-list';
import { useSysDialogs } from '@/hooks/use-sys-dialogs';
import type { AuctionItem, AuctionSearch, AuctionSearchType } from '@/api/auction/auction-api';
import { errorMessage } from '@/utils/system-utils';
import { AuctionSearchField, CodeBadge } from '../_shared/AuctionParts';
import {
  AUCTION_APPROVAL_OPTIONS,
  AUCTION_APPROVAL_STATUS,
  AUCTION_BREADCRUMB,
  AUCTION_PAGE_SIZE,
  AUCTION_RESULT,
  AUCTION_SEARCH_TYPE_OPTIONS,
  AUCTION_STATUS,
  AUCTION_STATUS_OPTIONS,
  AUCTION_TYPE_FILTER_OPTIONS,
  auctionNoText,
  auctionResultOf,
  auctionStatusCodes,
  auctionStatusOf,
  auctionTargetText,
  moneyText,
  nplText,
} from '../_shared/auction-constants';
import { AUCTION_MESSAGES } from '../_shared/auction-messages';
import AuctionDetailPopup from './AuctionDetailPopup';
import AuctionFormPopup from './AuctionFormPopup';
import { API_DATE } from './auction-form';
import { useAuctions, useDeleteAuctions, useDownloadAuctionsExcel } from './use-auctions';
import styles from '../_shared/auction.module.scss';

// Auction Registration Management - List (VPA06050101).

const TITLE = 'Auction Registration Management';

interface AuctionFilter {
  period: AppRangeValue;
  status: string;
  pbancSttsCd: string;
  auctnType: string;
  searchType: AuctionSearchType;
  keyword: string;
}

const INITIAL_FILTER: AuctionFilter = {
  period: null,
  status: '',
  pbancSttsCd: '',
  auctnType: '',
  searchType: 'AUCTN_NM',
  keyword: '',
};

function toSearch(filter: AuctionFilter): AuctionSearch {
  return {
    auctnFromDate: filter.period?.[0]?.format(API_DATE),
    auctnToDate: filter.period?.[1]?.format(API_DATE),
    auctnSttsCds: auctionStatusCodes(filter.status),
    pbancSttsCd: filter.pbancSttsCd || undefined,
    auctnType: filter.auctnType || undefined,
    searchType: filter.searchType,
    keyword: filter.keyword.trim() || undefined,
  };
}

const columns: TableColumnsType<AuctionItem> = [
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
  { title: 'NPL', key: 'npl', width: 220, render: (_v, row) => nplText(row) },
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
  const { toast } = useNotify();
  const { confirm, alert } = useSysDialogs();
  const { canWrite } = useMenuPermission();
  const list = usePagedList<AuctionFilter>(INITIAL_FILTER, { pageSize: AUCTION_PAGE_SIZE });
  const search = toSearch(list.applied);
  const { data, isFetching, refetch } = useAuctions(search, list.pageQuery);
  const deleteAuctions = useDeleteAuctions();
  const excel = useDownloadAuctionsExcel();
  const [selectedKeys, setSelectedKeys] = useState<string[]>([]);
  const [modal, setModal] = useState<ModalState>(null);

  const total = data?.totalElements ?? 0;
  const handleSearch = () => {
    setSelectedKeys([]);
    if (!list.search()) void refetch();
  };
  const handleReset = () => {
    setSelectedKeys([]);
    if (!list.reset()) void refetch();
  };

  const handleDelete = () => {
    if (!selectedKeys.length) {
      alert(AUCTION_MESSAGES.selectAtLeastOne);
      return;
    }
    confirm({
      content: AUCTION_MESSAGES.confirmDelete(selectedKeys.length),
      okText: SYS_DIALOG_LABELS.delete,
      danger: true,
      onOk: async () => {
        try {
          await deleteAuctions.mutateAsync(selectedKeys);
          toast.success(SYS_MESSAGES.deleted);
          setSelectedKeys([]);
        } catch (error) {
          toast.error(errorMessage(error));
        }
      },
    });
  };

  return (
    <SysPage>
      <SysTitleBar title={TITLE} breadcrumb={[...AUCTION_BREADCRUMB, TITLE]} />
      <SysFilterPanel columns={4}>
        <SysFilterItem label="Auction Start" span={2}>
          <AppRangePicker
            className={styles.rangePicker}
            format={SYS_DATE_FORMAT}
            value={list.draft.period}
            onChange={(period) => list.setDraft({ period })}
          />
        </SysFilterItem>
        <SysFilterItem label="Auction Status">
          <AppSelect
            value={list.draft.status}
            options={AUCTION_STATUS_OPTIONS}
            onChange={(v) => list.setDraft({ status: String(v ?? '') })}
          />
        </SysFilterItem>
        <SysFilterItem label="Approval Status">
          <AppSelect
            value={list.draft.pbancSttsCd}
            options={AUCTION_APPROVAL_OPTIONS}
            onChange={(v) => list.setDraft({ pbancSttsCd: String(v ?? '') })}
          />
        </SysFilterItem>
        <SysFilterItem label="Auction Method">
          <AppSelect
            value={list.draft.auctnType}
            options={AUCTION_TYPE_FILTER_OPTIONS}
            onChange={(v) => list.setDraft({ auctnType: String(v ?? '') })}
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
            {canWrite && (
              <SysButton
                disabled={!selectedKeys.length}
                loading={deleteAuctions.isPending}
                onClick={handleDelete}
              >
                Delete
              </SysButton>
            )}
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
        rowSelection={
          canWrite
            ? {
                selectedRowKeys: selectedKeys,
                onChange: (keys) => setSelectedKeys(keys.map(String)),
              }
            : undefined
        }
      />
      <SysPager
        page={list.page}
        pageSize={AUCTION_PAGE_SIZE}
        total={total}
        onChange={(page) => {
          setSelectedKeys([]);
          list.setPage(page);
        }}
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
