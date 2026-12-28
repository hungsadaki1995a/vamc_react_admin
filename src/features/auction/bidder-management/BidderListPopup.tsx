import { useState } from 'react';
import type { TableColumnsType } from 'antd';
import AppSelect from '@/components/inputs/AppSelect';
import {
  SysField,
  SysFieldGrid,
  SysFormModal,
  SysFormSection,
} from '@/components/common/sys-ui/SysFormUi';
import { DateTimeText, SysPager, SysTable } from '@/components/common/sys-ui/SysListUi';
import type { AuctionItem, BidderItem } from '@/api/auction/auction-api';
import { formatSysDateTime } from '@/utils/system-utils';
import { CodeBadge } from '../_shared/AuctionParts';
import {
  AUCTION_STATUS,
  BIDDER_DEPOSIT_STATUS,
  BIDDER_DOCUMENT_STATUS,
  BIDDER_QUALIFICATION,
  BIDDER_QUALIFICATION_OPTIONS,
  auctionStatusOf,
  depositAmountOf,
  moneyText,
} from '../_shared/auction-constants';
import BidderDetailPopup from './BidderDetailPopup';
import { useBidders } from './use-bidders';
import styles from '../_shared/auction.module.scss';

// Bidder Management Detail popup (VPA060502P01): the auction and its participation applications.

const PAGE_SIZE = 10;

function bidderColumns(currency: string): TableColumnsType<BidderItem> {
  return [
    { title: 'Bidder No.', dataIndex: 'bdrNo', width: 150, align: 'center' },
    {
      title: 'Member No.',
      dataIndex: 'mbrNo',
      width: 130,
      align: 'center',
      render: (v?: string) => v || '-',
    },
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
      dataIndex: 'grnteAmt',
      width: 160,
      align: 'right',
      render: (v?: number) => <span className={styles.amount}>{moneyText(v, currency)}</span>,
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
      dataIndex: 'gramtPrcsSeCd',
      width: 150,
      align: 'center',
      render: (v?: string) => <CodeBadge specs={BIDDER_DEPOSIT_STATUS} code={v} />,
    },
    {
      title: 'Bids',
      dataIndex: 'bidCount',
      width: 80,
      align: 'center',
      render: (v?: number) => v ?? 0,
    },
  ];
}

export interface BidderListPopupProps {
  /** Row of the auction board. */
  auction: AuctionItem;
  canWrite: boolean;
  onClose: () => void;
}

export default function BidderListPopup({ auction, canWrite, onClose }: BidderListPopupProps) {
  const [qlfcSttsCd, setQlfcSttsCd] = useState('');
  const [page, setPage] = useState(1);
  const [bdrNo, setBdrNo] = useState<string | null>(null);
  const { data, isFetching } = useBidders(auction.auctnNo, qlfcSttsCd, { page, size: PAGE_SIZE });
  const currency = auction.crncCd ?? 'VND';
  const total = data?.totalElements ?? 0;

  return (
    <SysFormModal open title="Bidder Management Detail" width={1280} onCancel={onClose}>
      <SysFormSection title="Basic Information">
        <SysFieldGrid columns={2} labelWidth={170}>
          <SysField label="Auction Staff in Charge">{auction.picNm || '-'}</SysField>
          <SysField label="Auction Status">
            <CodeBadge specs={AUCTION_STATUS} code={auctionStatusOf(auction.auctnSttsCd)} />
          </SysField>
          <SysField label="Notice No.">{auction.ntcNo || '-'}</SysField>
          <SysField label="Auction No.">{auction.auctnNo}</SysField>
          <SysField label="Auction Name" span="full">
            {auction.auctnNm}
          </SysField>
        </SysFieldGrid>
      </SysFormSection>
      <SysFormSection title="Auction Schedule">
        <SysFieldGrid columns={2} labelWidth={170}>
          <SysField label="Notice Start">
            {formatSysDateTime(auction.pbancBgngDate, { dateOnly: true })}
          </SysField>
          <SysField label="Notice End">
            {formatSysDateTime(auction.pbancEndDate, { dateOnly: true })}
          </SysField>
          <SysField label="Application Deadline" span="full">
            {formatSysDateTime(auction.aplyEndDt)}
          </SysField>
          <SysField label="Auction Start">{formatSysDateTime(auction.auctnBgngDt)}</SysField>
          <SysField label="Auction End">{formatSysDateTime(auction.auctnEndDt)}</SysField>
        </SysFieldGrid>
      </SysFormSection>

      <div className={styles.toolbar}>
        <div className={styles.toolbarGroup}>
          <strong>Bidders</strong>
          <span className={styles.muted}>Total {total.toLocaleString('en-US')}</span>
        </div>
        <div className={styles.toolbarGroup}>
          <span className={styles.muted}>Status</span>
          <AppSelect
            className={styles.statusSelect}
            value={qlfcSttsCd}
            options={BIDDER_QUALIFICATION_OPTIONS}
            onChange={(v) => {
              setQlfcSttsCd(String(v ?? ''));
              setPage(1);
            }}
          />
        </div>
      </div>
      <SysTable<BidderItem>
        rowKey="bdrNo"
        columns={bidderColumns(currency)}
        dataSource={data?.content ?? []}
        loading={isFetching}
        scroll={{ x: 'max-content' }}
        onRowClick={(row) => setBdrNo(row.bdrNo)}
      />
      <SysPager page={page} pageSize={PAGE_SIZE} total={total} onChange={setPage} />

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
