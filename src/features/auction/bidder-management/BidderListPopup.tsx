import { useState } from 'react';
import type { CSSProperties } from 'react';
import { useTranslation } from 'react-i18next';
import type { TFunction } from 'i18next';
import type { TableColumnsType } from 'antd';
import ActionButton from '@/components/common/actions/ActionButton';
import { SysPager, SysTable } from '@/components/common/sys-ui/SysListUi';
import { SYS_DIALOG_LABELS, SYS_MESSAGES } from '@/config/sys-messages';
import { useNotify } from '@/hooks/use-notify';
import { usePagedList } from '@/hooks/use-paged-list';
import { useSysDialogs } from '@/hooks/use-sys-dialogs';
import type { AuctionItem, BidderItem, BidderSearchType } from '@/api/auction/auction-api';
import { errorMessage, formatSysDateTime } from '@/utils/system-utils';
import { PopupSearchField, StatusCounts } from '../_shared/AuctionParts';
import {
  AUCTION_STATUS,
  BIDDER_DEPOSIT_STATUS,
  BIDDER_DOCUMENT_STATUS,
  BIDDER_QUALIFICATION,
  DEPOSIT_PROCESSING,
  NOTICE_STATUS,
  TASK_STATUS,
  auctionStatusOf,
  bidderSearchTypeOptions,
  codeText,
  depositAmountOf,
  depositPaymentOf,
} from '../_shared/auction-constants';
import { AUCTION_MESSAGES } from '../_shared/auction-messages';
import AuctionPopup from '../_shared/AuctionPopup';
import { InfoField, InfoRow, InfoSection, InfoTable } from '../_shared/InfoTable';
import BidderDetailPopup from './BidderDetailPopup';
import { useBidders, useBidderSummary, useRefundDeposits } from './use-bidders';
import styles from '../_shared/auction.module.scss';

// Bidder Management Detail popup (VPA060502P01): the auction and its participation applications.

const PAGE_SIZE = 10;

interface BidderFilter {
  searchType: BidderSearchType;
  keyword: string;
}

const INITIAL_FILTER: BidderFilter = { searchType: 'APLCNT_NM', keyword: '' };

const columnsOf = (t: TFunction): TableColumnsType<BidderItem> => [
  {
    title: t('auction.fields.bidderNo'),
    dataIndex: 'bdrNo',
    width: 150,
    align: 'center',
    sorter: true,
  },
  {
    title: t('auction.fields.loginId'),
    dataIndex: 'lgnId',
    width: 200,
    sorter: true,
    render: (v?: string) => v || '-',
  },
  {
    title: t('auction.fields.memberName'),
    dataIndex: 'aplcntNm',
    width: 150,
    align: 'center',
    sorter: true,
    // The click reaches the row, which opens the bidder.
    render: (v?: string) => (
      <button type="button" className={styles.link}>
        {v || '-'}
      </button>
    ),
  },
  {
    title: t('auction.fields.applicationDate'),
    dataIndex: 'dcmntAplyDt',
    width: 150,
    align: 'center',
    sorter: true,
    render: (v?: string) => formatSysDateTime(v),
  },
  {
    title: t('auction.fields.identityCheck'),
    dataIndex: 'idntyCnfmDt',
    width: 130,
    align: 'center',
    sorter: true,
    render: (v?: string) => (v ? codeText(TASK_STATUS, 'Y') : '-'),
  },
  {
    title: t('auction.fields.documentSubmission'),
    dataIndex: 'dcmntRcptSttsCd',
    width: 170,
    align: 'center',
    sorter: true,
    render: (v?: string) => codeText(BIDDER_DOCUMENT_STATUS, v),
  },
  {
    title: t('auction.fields.deposit'),
    dataIndex: 'gramtPrcsSeCd',
    width: 110,
    align: 'center',
    sorter: true,
    render: (v?: string) => codeText(BIDDER_DEPOSIT_STATUS, depositPaymentOf(v)),
  },
  {
    title: t('auction.fields.participationFee'),
    dataIndex: 'ptcpFeePayDt',
    width: 130,
    align: 'center',
    sorter: true,
    render: (v: string | undefined, row) =>
      row.ptcpFeeAmt ? codeText(BIDDER_DEPOSIT_STATUS, v ? 'PA' : 'UN') : '-',
  },
  {
    title: t('auction.fields.status'),
    dataIndex: 'qlfcSttsCd',
    width: 170,
    align: 'center',
    sorter: true,
    render: (v?: string) => codeText(BIDDER_QUALIFICATION, v),
  },
  {
    title: t('auction.fields.depositProcessing'),
    dataIndex: 'dpstPrcsCd',
    width: 200,
    align: 'center',
    sorter: true,
    render: (v?: string) => codeText(DEPOSIT_PROCESSING, v),
  },
];

export interface BidderListPopupProps {
  /** Row of the auction board. */
  auction: AuctionItem;
  canWrite: boolean;
  onClose: () => void;
}

export default function BidderListPopup({ auction, canWrite, onClose }: BidderListPopupProps) {
  const { t } = useTranslation();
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

  const refund = () =>
    confirm({
      content: AUCTION_MESSAGES.confirmRefundSelected(selected.length),
      okText: t('auction.actions.completeRefund'),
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
    <AuctionPopup title={t('auction.titles.bidderList')} onCancel={onClose}>
      <InfoSection number={1} title={t('auction.sections.basicInformation')}>
        <InfoTable>
          <InfoRow>
            <InfoField label={t('auction.fields.auctionStaff')} look="box" width={408}>
              {auction.picNm || '-'}
            </InfoField>
            <InfoField label={t('auction.fields.noticeStatus')} look="box" width={409}>
              {codeText(NOTICE_STATUS, auction.noticeSttsCd)}
            </InfoField>
            <InfoField label={t('auction.fields.auctionStatus')} look="box">
              {codeText(AUCTION_STATUS, auctionStatusOf(auction))}
            </InfoField>
          </InfoRow>
          <InfoRow>
            <InfoField label={t('auction.fields.auctionNo')} look="box" width={408}>
              {auction.auctnNo}
            </InfoField>
            <InfoField label={t('auction.fields.auctionName')} look="box">
              {auction.auctnNm}
            </InfoField>
          </InfoRow>
        </InfoTable>
      </InfoSection>

      <InfoSection number={2} title={t('auction.sections.schedule')}>
        <InfoTable>
          <InfoRow>
            <InfoField label={t('auction.fields.noticeStart')} look="box">
              {formatSysDateTime(auction.pbancBgngDt ?? auction.pbancBgngDate)}
            </InfoField>
            <InfoField label={t('auction.fields.applicationDeadline')} look="box">
              {formatSysDateTime(auction.aplyEndDt)}
            </InfoField>
          </InfoRow>
          <InfoRow>
            <InfoField label={t('auction.fields.auctionStart')} look="box">
              {formatSysDateTime(auction.auctnBgngDt)}
            </InfoField>
            <InfoField label={t('auction.fields.auctionEnd')} look="box">
              {formatSysDateTime(auction.auctnEndDt)}
            </InfoField>
          </InfoRow>
        </InfoTable>
      </InfoSection>

      <InfoSection number={3} title={t('auction.sections.bidderInformation')}>
        <PopupSearchField
          label={t('auction.search.bidders')}
          options={bidderSearchTypeOptions()}
          searchType={list.draft.searchType}
          keyword={list.draft.keyword}
          onChange={list.setDraft}
          onSearch={search}
        />
        <StatusCounts
          items={[
            { label: t('auction.fields.applied'), count: summary?.appliedCount },
            { label: t('auction.qualification.AP'), count: summary?.pendingCount },
            { label: t('auction.qualification.AV'), count: summary?.confirmedCount },
            { label: t('auction.qualification.DQ'), count: summary?.notApprovedCount },
            { label: t('auction.qualification.WD'), count: summary?.withdrawnCount },
          ]}
          action={
            canWrite && (
              <ActionButton
                intent="secondary"
                appearance="outlined"
                disabled={!selected.length}
                loading={refundDeposits.isPending}
                onClick={refund}
              >
                {t('auction.actions.completeRefund')}
              </ActionButton>
            )
          }
        />
        <div className={styles.tableFrame} style={{ '--frame-height': '326px' } as CSSProperties}>
          <SysTable<BidderItem>
            fill
            rowKey="bdrNo"
            columns={columnsOf(t)}
            dataSource={rows}
            loading={isFetching}
            scroll={{ x: 1599 }}
            sort={list.sort}
            onSortChange={list.setSort}
            rowClassName={(row) =>
              row.bdrNo === bdrNo ? `${styles.openRow} ${styles.opened}` : styles.openRow
            }
            onRowClick={(row) => setBdrNo(row.bdrNo)}
            rowSelection={
              canWrite
                ? {
                    columnWidth: 39,
                    selectedRowKeys: selected,
                    onChange: (keys) => setSelectedKeys(keys.map(String)),
                    getCheckboxProps: (row) => ({ disabled: !row.refundPending }),
                  }
                : undefined
            }
          />
        </div>
        {total > PAGE_SIZE && (
          <SysPager
            page={list.page}
            pageSize={PAGE_SIZE}
            total={total}
            onChange={(page) => {
              setSelectedKeys([]);
              list.setPage(page);
            }}
          />
        )}
      </InfoSection>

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
    </AuctionPopup>
  );
}
