import { useState } from 'react';
import type { TableColumnsType } from 'antd';
import ActionButton from '@/components/common/actions/ActionButton';
import DataTable from '@/components/common/table/DataTable';
import TextInput from '@/components/inputs/TextInput';
import { useNotify } from '@/hooks/use-notify';
import { useMenuPermission } from '@/hooks/use-menu-permission';
import type { AuctionItem, BidderItem } from '@/api/auction/auction-api';
import { SysPageHeader, SysPagination } from '@/components/common/sys-ui/SystemUi';
import { SYS_MESSAGES } from '@/config/sys-messages';
import { errorMessage } from '@/utils/system-utils';
import styles from '@/components/common/sys-ui/system-page.module.scss';
import { isSameQuery } from '@/utils/query-utils';
import { useApproveBidder, useBidderAuctions, useBidders, useRejectBidder } from './use-bidders';
import type { BidderAuctionSearch } from './use-bidders';

const PAGE_SIZE = 15;

/** Bidder Management (menu A06050200). */
export default function BidderManagement() {
  const { toast } = useNotify();
  const { canWrite } = useMenuPermission();

  const [keyword, setKeyword] = useState('');
  const [applied, setApplied] = useState<BidderAuctionSearch>({});
  const [page, setPage] = useState(1);
  const [selectedAuction, setSelectedAuction] = useState<string | null>(null);
  const [bidderPage, setBidderPage] = useState(1);

  const {
    data: auctData,
    isFetching: auctLoading,
    refetch,
  } = useBidderAuctions(applied, page, PAGE_SIZE);

  /** Same query on page 1 keeps the key, so reload it explicitly (the button always searches). */
  const applySearch = (next: BidderAuctionSearch) => {
    if (page === 1 && isSameQuery(next, applied)) void refetch();
    setApplied(next);
    setPage(1);
  };
  const { data: bidderData, isFetching: bidderLoading } = useBidders(
    selectedAuction,
    bidderPage,
    PAGE_SIZE,
  );
  const approveBidder = useApproveBidder();
  const rejectBidder = useRejectBidder();

  const auctions = auctData?.content ?? [];
  const totalAuctions = auctData?.totalElements ?? 0;
  const bidders = bidderData?.content ?? [];
  const totalBidders = bidderData?.totalElements ?? 0;

  const handleAction = async (bdrNo: string, action: 'approve' | 'reject') => {
    try {
      if (action === 'approve') await approveBidder.mutateAsync(bdrNo);
      else await rejectBidder.mutateAsync(bdrNo);
      toast.success(SYS_MESSAGES.updated);
    } catch (e) {
      toast.error(errorMessage(e));
    }
  };

  const auctColumns: TableColumnsType<AuctionItem> = [
    { title: 'Auction No', dataIndex: 'auctnNo', width: 130 },
    { title: 'Auction Name', dataIndex: 'auctnNm' },
    { title: 'Status', dataIndex: 'auctnSttsCd', width: 100, align: 'center' },
  ];

  const bidderColumns: TableColumnsType<BidderItem> = [
    { title: 'Bidder No', dataIndex: 'bdrNo', width: 130 },
    { title: 'Applicant', dataIndex: 'aplcntNm', width: 160 },
    {
      title: 'Status',
      dataIndex: 'qlfcSttsCd',
      width: 100,
      align: 'center',
      render: (v?: string) => v || '-',
    },
    {
      title: 'Deposit',
      dataIndex: 'grnteAmt',
      width: 110,
      align: 'right',
      render: (v?: number) => v?.toLocaleString() ?? '-',
    },
    {
      title: 'Actions',
      key: 'act',
      width: 150,
      align: 'center',
      render: (_v, r) => (
        <div className={`${styles.actions} ${styles.centered}`}>
          <ActionButton
            size="small"
            intent="secondary"
            appearance="filled"
            disabled={!canWrite}
            onClick={() => void handleAction(r.bdrNo, 'approve')}
          >
            Approve
          </ActionButton>
          <ActionButton
            size="small"
            intent="danger"
            disabled={!canWrite}
            onClick={() => void handleAction(r.bdrNo, 'reject')}
          >
            Reject
          </ActionButton>
        </div>
      ),
    },
  ];

  return (
    <div className={styles.container}>
      <SysPageHeader
        breadcrumb={['Auction Management', 'Online Auction Management', 'Bidder Management']}
        title="Bidder Management"
        onReset={() => {
          setKeyword('');
          applySearch({});
        }}
        onSearch={() => applySearch({ keyword: keyword.trim() || undefined })}
      />
      <div className={styles.filterCard}>
        <div className={styles.filterGroup}>
          <span className={styles.filterLabel}>Auction</span>
          <TextInput
            className={styles.filterInput}
            placeholder="Auction no or name"
            value={keyword}
            onChange={(e) => setKeyword(e.target.value)}
            onPressEnter={() => applySearch({ keyword: keyword.trim() || undefined })}
            allowClear
          />
        </div>
      </div>

      <div className={styles.twoPaneWide}>
        <div className={styles.card}>
          <span className={styles.cardTitle}>Auctions ({totalAuctions})</span>
          <div className={styles.tableWrapper}>
            <DataTable<AuctionItem>
              rowKey="auctnNo"
              columns={auctColumns}
              dataSource={auctions}
              loading={auctLoading}
              rowClassName={(r) => (r.auctnNo === selectedAuction ? styles.rowSelected : '')}
              onRow={(r) => ({
                onClick: () => {
                  setSelectedAuction(r.auctnNo);
                  setBidderPage(1);
                },
              })}
            />
          </div>
          <SysPagination
            page={page}
            pageSize={PAGE_SIZE}
            total={totalAuctions}
            onChange={setPage}
          />
        </div>

        <div className={styles.card}>
          <span className={styles.cardTitle}>
            Bidders {selectedAuction ? `(${selectedAuction})` : ''}
          </span>
          <div className={styles.tableWrapper}>
            <DataTable<BidderItem>
              rowKey="bdrNo"
              columns={bidderColumns}
              dataSource={bidders}
              loading={bidderLoading}
              scroll={{ x: 'max-content' }}
            />
          </div>
          <SysPagination
            page={bidderPage}
            pageSize={PAGE_SIZE}
            total={totalBidders}
            onChange={setBidderPage}
          />
        </div>
      </div>
    </div>
  );
}
