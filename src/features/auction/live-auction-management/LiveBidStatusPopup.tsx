import type { TableColumnsType } from 'antd';
import dayjs from 'dayjs';
import LoadingSpinner from '@/components/common/loading/LoadingSpinner';
import Popup from '@/components/common/popup/Popup';
import { SysButton, SysTable } from '@/components/common/sys-ui/SysListUi';
import { SYS_DIALOG_LABELS } from '@/config/sys-messages';
import { useNotify } from '@/hooks/use-notify';
import { useSysDialogs } from '@/hooks/use-sys-dialogs';
import type { AuctionBid } from '@/api/auction/auction-api';
import { errorMessage, formatSysDateTime } from '@/utils/system-utils';
import { CodeBadge, InfoCards } from '../_shared/AuctionParts';
import {
  AUCTION_PHASE_LABELS,
  AUCTION_STATUS,
  BIDDER_PARTICIPATION_RESULT,
  auctionStatusOf,
  countdownText,
  isLiveStatus,
  moneyText,
} from '../_shared/auction-constants';
import { AUCTION_MESSAGES } from '../_shared/auction-messages';
import { useLiveMonitor, useNow, useSuspendAuction } from './use-live-auctions';
import styles from '../_shared/auction.module.scss';

// Live Bid Status popup (VPA060503P03): figures and bid log of a running auction, refreshed by polling the
// snapshot. [Extend] of the design has no API; [Suspend Auction] ends the auction and cancels its bids.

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
    {
      title: 'Bidder',
      dataIndex: 'bidderNm',
      render: (v: string | undefined, bid) => (
        <>
          {v || '-'}{' '}
          {bid.cnclYn === 'Y' && (
            <CodeBadge specs={BIDDER_PARTICIPATION_RESULT} code={bid.cnclSeCd} />
          )}
        </>
      ),
    },
    {
      title: 'Bid Price',
      dataIndex: 'bidAmt',
      width: 200,
      align: 'right',
      render: (v: number | undefined, bid) => (
        <span className={bid.cnclYn === 'Y' ? styles.cancelledAmount : styles.amount}>
          {moneyText(v, currency)}
        </span>
      ),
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
  const { toast } = useNotify();
  const { confirm, alert } = useSysDialogs();
  const suspendAuction = useSuspendAuction();

  const summary = data?.summary;
  const live = isLiveStatus(summary?.auctnSttsCd);
  // The total counts valid bids only; the log also keeps the withdrawn ones.
  const validShown = data?.bids.filter((bid) => bid.cnclYn !== 'Y').length ?? 0;
  // The countdown runs on the server clock: local time is shifted by the offset seen at the last poll.
  const serverNow = summary?.serverTime
    ? now + (dayjs(summary.serverTime).valueOf() - dataUpdatedAt)
    : now;
  // The award response and the resumption have their own end.
  const endDt = summary?.phsEndDt ?? summary?.auctnEndDt;
  const phase = AUCTION_PHASE_LABELS[summary?.auctnPhsCd ?? ''];
  const remainingMs = endDt ? dayjs(endDt).valueOf() - serverNow : 0;
  const canSuspend = Boolean(summary?.availableActions?.includes('SUSPEND'));

  const handleSuspend = () =>
    confirm({
      content: AUCTION_MESSAGES.confirmSuspend,
      okText: 'Suspend Auction',
      cancelText: SYS_DIALOG_LABELS.cancel,
      danger: true,
      onOk: async () => {
        try {
          await suspendAuction.mutateAsync(auctnNo);
          toast.success(AUCTION_MESSAGES.suspended);
        } catch (e) {
          alert(errorMessage(e));
        }
      },
    });

  return (
    <Popup
      open
      width={1100}
      title="Live Bid Status"
      onCancel={onClose}
      footer={
        <div className={styles.rowActions}>
          {canWrite && (
            <SysButton look="danger" disabled={!canSuspend} onClick={handleSuspend}>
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
              {summary.ntcNo && <span className={styles.muted}>Notice No. {summary.ntcNo}</span>}
              <CodeBadge specs={AUCTION_STATUS} code={auctionStatusOf(summary.auctnSttsCd)} />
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
                  label: live && phase ? phase : `Auction End (${formatSysDateTime(endDt)})`,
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
                  {(summary.totalBids ?? 0) > validShown ? ` (latest ${validShown} shown)` : ''}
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
    </Popup>
  );
}
