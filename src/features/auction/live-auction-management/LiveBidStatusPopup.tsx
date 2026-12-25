import { useState } from 'react';
import type { TableColumnsType } from 'antd';
import dayjs from 'dayjs';
import LoadingSpinner from '@/components/common/loading/LoadingSpinner';
import Popup from '@/components/common/popup/Popup';
import { SysButton, SysTable } from '@/components/common/sys-ui/SysListUi';
import { SYS_DIALOG_LABELS } from '@/config/sys-messages';
import type { AuctionBid } from '@/api/auction/auction-api';
import { errorMessage, formatSysDateTime } from '@/utils/system-utils';
import { CodeBadge, InfoCards } from '../_shared/AuctionParts';
import {
  AUCTION_STATUS,
  countdownText,
  isLiveStatus,
  moneyText,
} from '../_shared/auction-constants';
import SuspendRepostPopup from './SuspendRepostPopup';
import { useLiveMonitor, useNow } from './use-live-auctions';
import styles from '../_shared/auction.module.scss';

// Live Bid Status popup (VPA060503P03): figures and bid log of a running auction, refreshed by polling the
// snapshot. [Extend] of the design has no API; [Suspend Auction] cancels the round and reposts it.

function bidColumns(currency: string): TableColumnsType<AuctionBid> {
  return [
    { title: 'No.', dataIndex: 'bidNo', width: 90, align: 'center' },
    {
      title: 'Bid Time',
      dataIndex: 'bidDt',
      width: 190,
      align: 'center',
      render: (v?: string) => formatSysDateTime(v, { withSeconds: true }),
    },
    { title: 'Bidder No.', dataIndex: 'bdrNo', width: 170, align: 'center' },
    { title: 'Bidder', dataIndex: 'bidderNm', render: (v?: string) => v || '-' },
    {
      title: 'Bid Price',
      dataIndex: 'bidAmt',
      width: 200,
      align: 'right',
      render: (v?: number) => <span className={styles.amount}>{moneyText(v, currency)}</span>,
    },
  ];
}

export interface LiveBidStatusPopupProps {
  auctnNo: string;
  currency?: string;
  canWrite: boolean;
  onClose: () => void;
}

export default function LiveBidStatusPopup({
  auctnNo,
  currency = 'VND',
  canWrite,
  onClose,
}: LiveBidStatusPopupProps) {
  const { data, isFetching, error, dataUpdatedAt } = useLiveMonitor(auctnNo);
  const now = useNow();
  const [suspending, setSuspending] = useState(false);

  const summary = data?.summary;
  const live = isLiveStatus(summary?.auctnSttsCd);
  // The countdown runs on the server clock: local time is shifted by the offset seen at the last poll.
  const serverNow = summary?.serverTime
    ? now + (dayjs(summary.serverTime).valueOf() - dataUpdatedAt)
    : now;
  const remainingMs = summary?.auctnEndDt ? dayjs(summary.auctnEndDt).valueOf() - serverNow : 0;
  const canSuspend = canWrite && Boolean(summary?.availableActions?.includes('SUSPEND_REPOST'));

  return (
    <Popup
      open
      width={1100}
      title="Live Bid Status"
      onCancel={onClose}
      footer={
        <div className={styles.rowActions}>
          {canSuspend && (
            <SysButton look="danger" onClick={() => setSuspending(true)}>
              Suspend Auction
            </SysButton>
          )}
          <SysButton look="primary" onClick={onClose}>
            {SYS_DIALOG_LABELS.close}
          </SysButton>
        </div>
      }
    >
      <LoadingSpinner spinning={isFetching && !data}>
        {!summary ? (
          <div className={styles.notice}>{error ? errorMessage(error) : null}</div>
        ) : (
          <>
            <div className={styles.monitorHeader}>
              <span>
                [{summary.auctnNo}] {summary.auctnNm}
              </span>
              <CodeBadge specs={AUCTION_STATUS} code={summary.auctnSttsCd} />
              <span className={styles.monitorState}>
                {live ? 'Updated automatically' : 'Automatic update stopped'}
                {error ? ` · ${errorMessage(error)}` : ''}
              </span>
            </div>
            <InfoCards
              cards={[
                { label: 'Starting Price', value: moneyText(summary.lowstBidPrc, currency) },
                {
                  label: 'Highest Bid',
                  value: moneyText(summary.currentHighestBid, currency),
                  tone: 'primary',
                },
                { label: 'Bids', value: (summary.totalBids ?? 0).toLocaleString('en-US') },
                {
                  label: 'Participants',
                  value: `Bidding ${summary.participatingCount ?? 0} / Participation Confirmed ${summary.registeredCount ?? 0}`,
                },
                {
                  label: `Auction End (${formatSysDateTime(summary.auctnEndDt)})`,
                  value: live ? countdownText(remainingMs) : '-',
                  tone: live && remainingMs < 60_000 ? 'danger' : undefined,
                },
              ]}
            />
            <div className={styles.toolbar}>
              <div className={styles.toolbarGroup}>
                <strong>Bid Log</strong>
                <span className={styles.muted}>
                  Total {(summary.totalBids ?? 0).toLocaleString('en-US')}
                  {(summary.totalBids ?? 0) > data.bids.length
                    ? ` (latest ${data.bids.length} shown)`
                    : ''}
                </span>
              </div>
            </div>
            <SysTable<AuctionBid>
              rowKey="bidNo"
              columns={bidColumns(currency)}
              dataSource={data.bids}
              scroll={{ y: 360 }}
            />
          </>
        )}
      </LoadingSpinner>

      {suspending && summary && (
        <SuspendRepostPopup
          auctnNo={auctnNo}
          auctnBgngDt={summary.auctnBgngDt}
          auctnEndDt={summary.auctnEndDt}
          onClose={() => setSuspending(false)}
          onDone={() => {
            setSuspending(false);
            onClose();
          }}
        />
      )}
    </Popup>
  );
}
