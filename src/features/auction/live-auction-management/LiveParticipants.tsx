import { useState } from 'react';
import type { TableColumnsType } from 'antd';
import { SysFormSection } from '@/components/common/sys-ui/SysFormUi';
import { SysButton, SysPager, SysTable } from '@/components/common/sys-ui/SysListUi';
import { SYS_DIALOG_LABELS, SYS_MESSAGES } from '@/config/sys-messages';
import { useNotify } from '@/hooks/use-notify';
import { useSysDialogs } from '@/hooks/use-sys-dialogs';
import type { BidderItem } from '@/api/auction/auction-api';
import { errorMessage } from '@/utils/system-utils';
import { CodeBadge } from '../_shared/AuctionParts';
import {
  BIDDER_DEPOSIT_STATUS,
  BIDDER_PARTICIPATION_RESULT,
  DEPOSIT_PROCESSING,
} from '../_shared/auction-constants';
import { AUCTION_MESSAGES } from '../_shared/auction-messages';
import ForcedRemovalPopup from './ForcedRemovalPopup';
import { useLiveParticipants, useReenterBidder } from './use-live-auctions';
import styles from '../_shared/auction.module.scss';

// Participant list of Live Auction Management Detail (VPA060503P01) with [Forced Removal] / [Re-entry]. The
// server decides which one a bidder allows; it does not tell who is in the room, so "Present" is not shown.

const PAGE_SIZE = 10;

export interface LiveParticipantsProps {
  auctnNo: string;
  auctnSttsCd?: string;
  canWrite: boolean;
}

export default function LiveParticipants({
  auctnNo,
  auctnSttsCd,
  canWrite,
}: LiveParticipantsProps) {
  const { toast } = useNotify();
  const { confirm, alert } = useSysDialogs();
  const [page, setPage] = useState(1);
  const [removing, setRemoving] = useState<BidderItem | null>(null);
  const { data, isLoading, error } = useLiveParticipants(auctnNo, auctnSttsCd, {
    page,
    size: PAGE_SIZE,
  });
  const reenterBidder = useReenterBidder(auctnNo);
  const total = data?.totalElements ?? 0;

  const handleReenter = (bdrNo: string) =>
    confirm({
      content: AUCTION_MESSAGES.confirmReenter(bdrNo),
      okText: 'Re-entry',
      cancelText: SYS_DIALOG_LABELS.cancel,
      onOk: async () => {
        try {
          await reenterBidder.mutateAsync(bdrNo);
          toast.success(SYS_MESSAGES.updated);
        } catch (e) {
          alert(errorMessage(e));
        }
      },
    });

  const columns: TableColumnsType<BidderItem> = [
    { title: 'Bidder No.', dataIndex: 'bdrNo', width: 170, align: 'center' },
    {
      title: 'Member No.',
      dataIndex: 'mbrNo',
      width: 140,
      align: 'center',
      render: (v?: string) => v || '-',
    },
    { title: 'Member Name', dataIndex: 'aplcntNm', render: (v?: string) => v || '-' },
    { title: 'Bids', dataIndex: 'bidCount', width: 80, align: 'center', render: (v) => v ?? 0 },
    {
      title: 'Status',
      dataIndex: 'ptcpRsltCd',
      width: 150,
      align: 'center',
      render: (v?: string) => <CodeBadge specs={BIDDER_PARTICIPATION_RESULT} code={v} />,
    },
    {
      title: 'Deposit',
      dataIndex: 'gramtPrcsSeCd',
      width: 120,
      align: 'center',
      render: (v: string | undefined, row) =>
        row.dpstPrcsCd ? (
          <CodeBadge specs={DEPOSIT_PROCESSING} code={row.dpstPrcsCd} />
        ) : (
          <CodeBadge specs={BIDDER_DEPOSIT_STATUS} code={v} />
        ),
    },
    {
      title: 'Forced Removal',
      key: 'actions',
      width: 160,
      align: 'center',
      render: (_, row) => {
        if (canWrite && row.availableActions?.includes('REMOVE')) {
          return (
            <SysButton look="danger" size="small" onClick={() => setRemoving(row)}>
              Forced Removal
            </SysButton>
          );
        }
        if (canWrite && row.availableActions?.includes('RE_ENTER')) {
          return (
            <SysButton size="small" onClick={() => handleReenter(row.bdrNo)}>
              Re-entry
            </SysButton>
          );
        }
        return '-';
      },
    },
  ];

  return (
    <SysFormSection title="Participants">
      {error && !data ? (
        <div className={styles.notice}>{errorMessage(error)}</div>
      ) : (
        <>
          <SysTable<BidderItem>
            rowKey="bdrNo"
            columns={columns}
            dataSource={data?.content ?? []}
            loading={isLoading}
          />
          <SysPager page={page} pageSize={PAGE_SIZE} total={total} onChange={setPage} />
        </>
      )}
      {removing && (
        <ForcedRemovalPopup auctnNo={auctnNo} bidder={removing} onClose={() => setRemoving(null)} />
      )}
    </SysFormSection>
  );
}
