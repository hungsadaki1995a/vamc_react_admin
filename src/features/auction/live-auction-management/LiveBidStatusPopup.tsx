import type { CSSProperties, ReactNode } from 'react';
import type { TableColumnsType } from 'antd';
import dayjs from 'dayjs';
import { infoCircle } from '@/assets/images';
import ActionButton from '@/components/common/actions/ActionButton';
import LoadingSpinner from '@/components/common/loading/LoadingSpinner';
import { SysButton, SysTable } from '@/components/common/sys-ui/SysListUi';
import { SYS_DIALOG_LABELS, SYS_MESSAGES } from '@/config/sys-messages';
import { useNotify } from '@/hooks/use-notify';
import { useSysDialogs } from '@/hooks/use-sys-dialogs';
import type { AuctionBid } from '@/api/auction/auction-api';
import { errorMessage, formatSysDateTime } from '@/utils/system-utils';
import { CodeBadge } from '../_shared/AuctionParts';
import {
  AUCTION_PHASE_LABELS,
  AUCTION_STATUS,
  BID_CANCEL_LABELS,
  amountText,
  auctionStatusOf,
  byText,
  countdownText,
  isAuctionEnded,
  isLiveStatus,
  FIGURE_COLUMN,
} from '../_shared/auction-constants';
import { AUCTION_MESSAGES } from '../_shared/auction-messages';
import AuctionPopup from '../_shared/AuctionPopup';
import { InfoSection } from '../_shared/InfoTable';
import { cumulativeBids, serverNowOf } from './live-auction-form';
import { useExtendAuction, useLiveMonitor, useNow, useSuspendAuction } from './use-live-auctions';
import styles from '../_shared/auction.module.scss';

// Live Bid Status popup (VPA060503P03): figures and bid log of a running auction, refreshed by polling the
// snapshot. [Extend] moves the end during the regular bidding; [Suspend Auction] ends the auction and cancels
// its bids.

/** Fixed on the server too. */
const EXTENSION_MINUTES = 15;

function bidColumns(cumulative: Map<number, number> | null): TableColumnsType<AuctionBid> {
  return [
    { title: 'No.', dataIndex: 'bidNo', width: 80, sorter: (a, b) => a.bidNo - b.bidNo },
    {
      title: 'Bid Time',
      dataIndex: 'bidDt',
      width: 211,
      align: 'center',
      sorter: byText((bid) => bid.bidDt),
      render: (v?: string) => formatSysDateTime(v, { withSeconds: true }),
    },
    {
      title: 'Bidder No.',
      dataIndex: 'bdrNo',
      width: 211,
      align: 'center',
      sorter: byText((bid) => bid.bdrNo),
    },
    {
      title: 'Bidder',
      dataIndex: 'bidderNm',
      width: 211,
      sorter: byText((bid) => bid.bidderNm),
      render: (v?: string) => v || '-',
    },
    {
      title: 'Bid Price',
      dataIndex: 'bidAmt',
      width: 211,
      ...FIGURE_COLUMN,
      sorter: (a, b) => (a.bidAmt ?? 0) - (b.bidAmt ?? 0),
      render: (v: number | undefined, bid) => (
        <span className={styles.amount}>
          {amountText(v)}
          {bid.cnclYn === 'Y' && ` ${BID_CANCEL_LABELS[bid.cnclSeCd ?? ''] ?? 'Cancelled'}`}
        </span>
      ),
    },
    {
      title: 'Cumulative Bids',
      key: 'cumulative',
      width: 211,
      ...FIGURE_COLUMN,
      sorter: (a, b) => (cumulative?.get(a.bidNo) ?? 0) - (cumulative?.get(b.bidNo) ?? 0),
      render: (_v, bid) => cumulative?.get(bid.bidNo) ?? '-',
    },
  ];
}

export interface LiveBidStatusPopupProps {
  auctnNo: string;
  canWrite: boolean;
  onClose: () => void;
}

export default function LiveBidStatusPopup({
  auctnNo,
  canWrite,
  onClose,
}: LiveBidStatusPopupProps) {
  const { data, isFetching, error, dataUpdatedAt } = useLiveMonitor(auctnNo);
  const now = useNow();
  const { toast } = useNotify();
  const { confirm, alert } = useSysDialogs();
  const suspendAuction = useSuspendAuction();
  const extendAuction = useExtendAuction(auctnNo);

  const summary = data?.summary;
  const live = isLiveStatus(summary?.auctnSttsCd);
  const ended = isAuctionEnded(summary?.auctnSttsCd);
  const totalBids = summary?.totalBids ?? 0;
  // The total counts valid bids only; the log also keeps the withdrawn ones.
  const validShown = data?.bids.filter((bid) => bid.cnclYn !== 'Y').length ?? 0;
  const logComplete = totalBids <= validShown;
  const phase = AUCTION_PHASE_LABELS[summary?.auctnPhsCd ?? ''];
  // Before the start the countdown runs to it; the award response and the resumption have their own end.
  const until = live ? (summary?.phsEndDt ?? summary?.auctnEndDt) : summary?.auctnBgngDt;
  const remainingMs =
    summary && until ? dayjs(until).valueOf() - serverNowOf(summary, dataUpdatedAt, now) : 0;
  const canSuspend = Boolean(summary?.availableActions?.includes('SUSPEND'));
  const canExtend = Boolean(summary?.availableActions?.includes('EXTEND'));

  const handleExtend = () => {
    // The end the user confirms: the server refuses it when the auction was extended meanwhile.
    const before = summary?.auctnEndDt;
    if (!before) return;
    confirm({
      content: (
        <>
          <div>{AUCTION_MESSAGES.confirmExtend(EXTENSION_MINUTES)}</div>
          <div>
            {AUCTION_MESSAGES.extendEndTime(
              formatSysDateTime(before),
              formatSysDateTime(
                dayjs(before).add(EXTENSION_MINUTES, 'minute').format('YYYY-MM-DDTHH:mm:ss'),
              ),
            )}
          </div>
        </>
      ),
      okText: 'Extend',
      cancelText: SYS_DIALOG_LABELS.cancel,
      onOk: async () => {
        try {
          await extendAuction.mutateAsync(before);
          toast.success(SYS_MESSAGES.updated);
        } catch (e) {
          alert(errorMessage(e));
        }
      },
    });
  };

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

  const showExtend = canWrite && (
    <SysButton disabled={!canExtend} onClick={handleExtend}>
      Extend
    </SysButton>
  );

  return (
    <AuctionPopup
      title="Live Bid Status"
      heading={
        summary && (
          <span className={styles.monitorTitle}>
            <CodeBadge specs={AUCTION_STATUS} code={auctionStatusOf(summary)} />[{summary.auctnNo}]{' '}
            {summary.auctnNm}
          </span>
        )
      }
      onCancel={onClose}
    >
      <LoadingSpinner spinning={isFetching && !data}>
        {!summary ? (
          <div className={styles.notice}>{error ? errorMessage(error) : null}</div>
        ) : (
          <div className={styles.stack}>
            <div className={styles.monitor}>
              <div className={styles.cards}>
                <Figure label="Starting Price">{amountText(summary.lowstBidPrc)}</Figure>
                <Figure label={ended ? 'Final Highest Bid' : 'Highest Bid'}>
                  {amountText(summary.currentHighestBid)}
                </Figure>
                <Figure label="Bids">{totalBids.toLocaleString('en-US')}</Figure>
                <Figure label="Participants">
                  Present {summary.presentCount ?? 0} / Participation Confirmed{' '}
                  {summary.registeredCount ?? 0}
                </Figure>
                <Figure
                  label={
                    live ? (phase ?? 'Auction End') : ended ? 'Auction End' : 'Until Auction Start'
                  }
                  tone="danger"
                  action={showExtend}
                >
                  {ended ? 'Ended' : countdownText(remainingMs)}
                </Figure>
              </div>
              <div className={styles.monitorFoot}>
                {canWrite && (
                  <ActionButton
                    intent="danger"
                    appearance="outlined"
                    disabled={!canSuspend}
                    onClick={handleSuspend}
                  >
                    Suspend Auction
                  </ActionButton>
                )}
                {error ? (
                  <span className={styles.fieldError} role="alert">
                    {errorMessage(error)}
                  </span>
                ) : (
                  <span className={styles.monitorInfo}>
                    <img src={infoCircle} alt="" width={16} height={16} />
                    {live
                      ? AUCTION_MESSAGES.monitorLive
                      : ended
                        ? AUCTION_MESSAGES.monitorEnded
                        : AUCTION_MESSAGES.monitorBefore}
                  </span>
                )}
              </div>
            </div>
            <InfoSection
              title={
                <>
                  Bid Log{' '}
                  <span className={styles.total}>
                    Total {totalBids.toLocaleString('en-US')}
                    {logComplete ? '' : ` (latest ${validShown} shown)`}
                  </span>
                </>
              }
            >
              <div
                className={styles.tableFrame}
                style={{ '--frame-height': '440px' } as CSSProperties}
              >
                <SysTable<AuctionBid>
                  fill
                  rowKey="bidNo"
                  columns={bidColumns(logComplete ? cumulativeBids(data.bids) : null)}
                  dataSource={data.bids}
                  rowClassName={(bid) => (bid.cnclYn === 'Y' ? styles.cancelledRow : '')}
                />
              </div>
            </InfoSection>
          </div>
        )}
      </LoadingSpinner>
    </AuctionPopup>
  );
}

function Figure({
  label,
  tone,
  action,
  children,
}: {
  label: string;
  tone?: 'danger';
  action?: ReactNode;
  children: ReactNode;
}) {
  return (
    <div className={styles.card}>
      <span>{label}</span>
      <div>
        <strong data-tone={tone}>{children}</strong>
        {action}
      </div>
    </div>
  );
}
