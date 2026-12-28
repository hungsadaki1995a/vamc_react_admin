import { useState } from 'react';
import type { TableColumnsType } from 'antd';
import {
  SysField,
  SysFieldGrid,
  SysFormModal,
  SysFormSection,
} from '@/components/common/sys-ui/SysFormUi';
import {
  DateTimeText,
  SysButton,
  SysFilterItem,
  SysFilterPanel,
  SysPager,
  SysSearchActions,
  SysSectionHeader,
  SysTable,
} from '@/components/common/sys-ui/SysListUi';
import { SYS_DIALOG_LABELS, SYS_MESSAGES } from '@/config/sys-messages';
import { useNotify } from '@/hooks/use-notify';
import { usePagedList } from '@/hooks/use-paged-list';
import { useSysDialogs } from '@/hooks/use-sys-dialogs';
import type { AuctionItem, BidderItem, BidderSearchType } from '@/api/auction/auction-api';
import { errorMessage, formatSysDateTime } from '@/utils/system-utils';
import { AuctionSearchField, CodeBadge, InfoCards } from '../_shared/AuctionParts';
import {
  AUCTION_STATUS,
  BIDDER_DEPOSIT_STATUS,
  BIDDER_DOCUMENT_STATUS,
  BIDDER_QUALIFICATION,
  BIDDER_SEARCH_TYPE_OPTIONS,
  DEPOSIT_PROCESSING,
  NOTICE_STATUS,
  auctionStatusOf,
  depositAmountOf,
  depositPaymentOf,
} from '../_shared/auction-constants';
import { AUCTION_MESSAGES } from '../_shared/auction-messages';
import BidderDetailPopup from './BidderDetailPopup';
import { useBidders, useBidderSummary, useRefundDeposits } from './use-bidders';

// Bidder Management Detail popup (VPA060502P01): the auction and its participation applications.

const PAGE_SIZE = 10;

interface BidderFilter {
  searchType: BidderSearchType;
  keyword: string;
}

const INITIAL_FILTER: BidderFilter = { searchType: 'APLCNT_NM', keyword: '' };

const columns: TableColumnsType<BidderItem> = [
  { title: 'Bidder No.', dataIndex: 'bdrNo', width: 150, align: 'center' },
  { title: 'Login ID', dataIndex: 'lgnId', width: 220, render: (v?: string) => v || '-' },
  { title: 'Member Name', dataIndex: 'aplcntNm', render: (v?: string) => v || '-' },
  {
    title: 'Application Date',
    dataIndex: 'dcmntAplyDt',
    width: 150,
    align: 'center',
    render: (v?: string) => <DateTimeText value={v} />,
  },
  {
    title: 'Identity Check',
    dataIndex: 'idntyCnfmDt',
    width: 120,
    align: 'center',
    render: (v?: string) => (v ? 'Completed' : '-'),
  },
  {
    title: 'Document Submission',
    dataIndex: 'dcmntRcptSttsCd',
    width: 150,
    align: 'center',
    render: (v?: string) => <CodeBadge specs={BIDDER_DOCUMENT_STATUS} code={v} />,
  },
  {
    title: 'Deposit',
    dataIndex: 'gramtPrcsSeCd',
    width: 110,
    align: 'center',
    render: (v?: string) => <CodeBadge specs={BIDDER_DEPOSIT_STATUS} code={depositPaymentOf(v)} />,
  },
  {
    title: 'Participation Fee',
    dataIndex: 'ptcpFeePayDt',
    width: 140,
    align: 'center',
    render: (v: string | undefined, row) =>
      row.ptcpFeeAmt ? <CodeBadge specs={BIDDER_DEPOSIT_STATUS} code={v ? 'PA' : 'UN'} /> : '-',
  },
  {
    title: 'Status',
    dataIndex: 'qlfcSttsCd',
    width: 170,
    align: 'center',
    render: (v?: string) => <CodeBadge specs={BIDDER_QUALIFICATION} code={v} />,
  },
  {
    title: 'Deposit Processing',
    dataIndex: 'dpstPrcsCd',
    width: 200,
    align: 'center',
    render: (v?: string) => <CodeBadge specs={DEPOSIT_PROCESSING} code={v} />,
  },
];

export interface BidderListPopupProps {
  /** Row of the auction board. */
  auction: AuctionItem;
  canWrite: boolean;
  onClose: () => void;
}

export default function BidderListPopup({ auction, canWrite, onClose }: BidderListPopupProps) {
  const { toast } = useNotify();
  const { confirm } = useSysDialogs();
  const list = usePagedList<BidderFilter>(INITIAL_FILTER, { pageSize: PAGE_SIZE });
  const [bdrNo, setBdrNo] = useState<string | null>(null);
  const [selectedKeys, setSelectedKeys] = useState<string[]>([]);
  const { data, isFetching, refetch } = useBidders(
    auction.auctnNo,
    {
      searchType: list.applied.searchType,
      keyword: list.applied.keyword.trim() || undefined,
    },
    list.pageQuery,
  );
  const { data: summary } = useBidderSummary(auction.auctnNo);
  const refundDeposits = useRefundDeposits();
  const currency = auction.crncCd ?? 'VND';
  const rows = data?.content ?? [];
  const total = data?.totalElements ?? 0;
  // A row settled meanwhile (e.g. in the detail popup) leaves the selection.
  const selected = rows
    .filter((row) => row.refundPending && selectedKeys.includes(row.bdrNo))
    .map((row) => row.bdrNo);

  const search = () => {
    setSelectedKeys([]);
    if (!list.search()) void refetch();
  };
  const reset = () => {
    setSelectedKeys([]);
    if (!list.reset()) void refetch();
  };

  const refund = () =>
    confirm({
      content: AUCTION_MESSAGES.confirmRefundSelected(selected.length),
      okText: 'Refund Completed',
      cancelText: SYS_DIALOG_LABELS.cancel,
      onOk: async () => {
        try {
          await refundDeposits.mutateAsync({ auctnNo: auction.auctnNo, bdrNos: selected });
          toast.success(SYS_MESSAGES.updated);
        } catch (error) {
          toast.error(errorMessage(error));
          void refetch();
        }
        setSelectedKeys([]);
      },
    });

  return (
    <SysFormModal open title="Bidder Management Detail" width={1280} onCancel={onClose}>
      <SysFormSection title="Basic Information">
        <SysFieldGrid columns={2} labelWidth={170}>
          <SysField label="Auction Staff in Charge">{auction.picNm || '-'}</SysField>
          <SysField label="Notice Status">
            <CodeBadge specs={NOTICE_STATUS} code={auction.noticeSttsCd} />
          </SysField>
          <SysField label="Auction Status">
            <CodeBadge specs={AUCTION_STATUS} code={auctionStatusOf(auction.auctnSttsCd)} />
          </SysField>
          <SysField label="Auction No.">{auction.auctnNo}</SysField>
          <SysField label="Auction Name" span="full">
            {auction.auctnNm}
          </SysField>
        </SysFieldGrid>
      </SysFormSection>
      <SysFormSection title="Auction Schedule">
        <SysFieldGrid columns={2} labelWidth={170}>
          <SysField label="Notice Start">
            {formatSysDateTime(auction.pbancBgngDt ?? auction.pbancBgngDate)}
          </SysField>
          <SysField label="Application Deadline">{formatSysDateTime(auction.aplyEndDt)}</SysField>
          <SysField label="Auction Start">{formatSysDateTime(auction.auctnBgngDt)}</SysField>
          <SysField label="Auction End">{formatSysDateTime(auction.auctnEndDt)}</SysField>
        </SysFieldGrid>
      </SysFormSection>

      <SysFormSection title="Bidder Information Search">
        <SysFilterPanel columns={2}>
          <SysFilterItem label="Search" span={2}>
            <AuctionSearchField
              options={BIDDER_SEARCH_TYPE_OPTIONS}
              searchType={list.draft.searchType}
              keyword={list.draft.keyword}
              onChange={list.setDraft}
              onSearch={search}
            />
          </SysFilterItem>
        </SysFilterPanel>
        <SysSearchActions onReset={reset} onSearch={search} loading={isFetching} />
      </SysFormSection>

      <InfoCards
        cards={[
          { label: 'Applied', value: summary?.appliedCount },
          { label: 'Pending Approval', value: summary?.pendingCount },
          { label: 'Participation Confirmed', value: summary?.confirmedCount },
          { label: 'Not Approved', value: summary?.notApprovedCount },
          { label: 'Participation Withdrawn', value: summary?.withdrawnCount },
        ]}
      />
      <SysSectionHeader
        total={total}
        actions={
          canWrite && (
            <SysButton
              look="navy"
              disabled={!selected.length}
              loading={refundDeposits.isPending}
              onClick={refund}
            >
              Refund Completed
            </SysButton>
          )
        }
      />
      <SysTable<BidderItem>
        rowKey="bdrNo"
        columns={columns}
        dataSource={rows}
        loading={isFetching}
        scroll={{ x: 'max-content' }}
        onRowClick={(row) => setBdrNo(row.bdrNo)}
        rowSelection={
          canWrite
            ? {
                selectedRowKeys: selected,
                onChange: (keys) => setSelectedKeys(keys.map(String)),
                getCheckboxProps: (row) => ({ disabled: !row.refundPending }),
              }
            : undefined
        }
      />
      <SysPager
        page={list.page}
        pageSize={PAGE_SIZE}
        total={total}
        onChange={(page) => {
          setSelectedKeys([]);
          list.setPage(page);
        }}
      />

      {bdrNo && (
        <BidderDetailPopup
          key={bdrNo}
          bdrNo={bdrNo}
          canWrite={canWrite}
          depositDue={depositAmountOf(auction.lowstBidPrc, auction.granteAmtRt)}
          currency={currency}
          onClose={() => setBdrNo(null)}
        />
      )}
    </SysFormModal>
  );
}
