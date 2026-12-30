import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import type { TableColumnsType } from 'antd';
import { SysButton, SysPager, SysTable } from '@/components/common/sys-ui/SysListUi';
import { SYS_DIALOG_LABELS, SYS_MESSAGES } from '@/config/sys-messages';
import { useNotify } from '@/hooks/use-notify';
import { usePagedList } from '@/hooks/use-paged-list';
import { useSysDialogs } from '@/hooks/use-sys-dialogs';
import type { BidderItem, BidderSearchType, LiveAuctionSummary } from '@/api/auction/auction-api';
import { errorMessage } from '@/utils/system-utils';
import { PopupSearchField, StatusCounts } from '../_shared/AuctionParts';
import {
  BIDDER_PARTICIPATION_RESULT,
  bidderSearchTypeOptions,
  codeText,
  isLiveStatus,
} from '../_shared/auction-constants';
import { AUCTION_MESSAGES } from '../_shared/auction-messages';
import { InfoSection } from '../_shared/InfoTable';
import ForcedRemovalPopup from './ForcedRemovalPopup';
import { canReceiveRoomPassword } from './live-auction-form';
import { useLiveParticipants, useReenterBidder, useResendRoomPassword } from './use-live-auctions';
import styles from '../_shared/auction.module.scss';

// Bidder Attendance of Live Auction Management Detail (VPA060503P01, step 2) with [Forced Removal] / [Re-entry] and
// [Resend Bidding Room Password] to the selected bidders. The server decides which one a bidder allows.
// "Present" = entered the Bidding Room, whatever happened to the bidder later.

const PAGE_SIZE = 10;

interface ParticipantFilter {
  searchType: BidderSearchType;
  keyword: string;
}

const INITIAL_FILTER: ParticipantFilter = { searchType: 'APLCNT_NM', keyword: '' };

export interface LiveParticipantsProps {
  summary: LiveAuctionSummary;
  canWrite: boolean;
  /** The server offers RESEND_ROOM_PASSWORD (the room is open). */
  canResendPassword: boolean;
}

export default function LiveParticipants({
  summary,
  canWrite,
  canResendPassword,
}: LiveParticipantsProps) {
  const { t } = useTranslation();
  const { auctnNo, auctnSttsCd } = summary;
  const { toast } = useNotify();
  const { confirm, alert } = useSysDialogs();
  const list = usePagedList<ParticipantFilter>(INITIAL_FILTER, { pageSize: PAGE_SIZE });
  const [removing, setRemoving] = useState<BidderItem | null>(null);
  const [selectedKeys, setSelectedKeys] = useState<string[]>([]);
  const { data, isLoading, error, refetch } = useLiveParticipants(
    auctnNo,
    auctnSttsCd,
    {
      searchType: list.applied.searchType,
      keyword: list.applied.keyword.trim() || undefined,
    },
    list.pageQuery,
  );
  const reenterBidder = useReenterBidder(auctnNo);
  const resendPassword = useResendRoomPassword(auctnNo);
  const rows = data?.content ?? [];
  const total = data?.totalElements ?? 0;
  const selectable = canWrite && canResendPassword && isLiveStatus(auctnSttsCd);
  // A bidder removed meanwhile leaves the selection.
  const selected = selectable
    ? rows
        .filter((row) => canReceiveRoomPassword(row) && selectedKeys.includes(row.bdrNo))
        .map((row) => row.bdrNo)
    : [];

  const handleResend = () =>
    confirm({
      content: AUCTION_MESSAGES.confirmResendPassword(selected.length),
      okText: t('auction.actions.send'),
      cancelText: SYS_DIALOG_LABELS.cancel,
      onOk: async () => {
        try {
          await resendPassword.mutateAsync(selected);
          toast.success(AUCTION_MESSAGES.passwordSent);
          setSelectedKeys([]);
        } catch (e) {
          alert(errorMessage(e));
        }
      },
    });

  const handleReenter = (bdrNo: string) =>
    confirm({
      content: AUCTION_MESSAGES.confirmReenter(bdrNo),
      okText: t('auction.actions.reenter'),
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
    {
      title: t('auction.fields.bidderNo'),
      dataIndex: 'bdrNo',
      width: 219,
      align: 'center',
      sorter: true,
    },
    {
      title: t('auction.fields.loginId'),
      dataIndex: 'lgnId',
      width: 219,
      sorter: true,
      render: (v?: string) => v || '-',
    },
    {
      title: t('auction.fields.memberName'),
      dataIndex: 'aplcntNm',
      width: 219,
      align: 'center',
      sorter: true,
      render: (v?: string) => v || '-',
    },
    {
      title: t('auction.fields.status'),
      dataIndex: 'ptcpRsltCd',
      width: 219,
      align: 'center',
      sorter: true,
      render: (v: string | undefined, row) =>
        !v && row.entered ? t('auction.fields.present') : codeText(BIDDER_PARTICIPATION_RESULT, v),
    },
    {
      title: t('auction.actions.forcedRemoval'),
      key: 'removal',
      width: 219,
      align: 'center',
      sorter: true,
      render: (_, row) => {
        if (canWrite && row.availableActions?.includes('REMOVE')) {
          return (
            <SysButton size="small" onClick={() => setRemoving(row)}>
              {t('auction.actions.forcedRemoval')}
            </SysButton>
          );
        }
        if (canWrite && row.availableActions?.includes('RE_ENTER')) {
          return (
            <SysButton size="small" onClick={() => handleReenter(row.bdrNo)}>
              {t('auction.actions.reenter')}
            </SysButton>
          );
        }
        return null;
      },
    },
  ];

  return (
    <InfoSection number={2} title={t('auction.sections.bidderAttendance')}>
      <PopupSearchField
        label={t('auction.search.bidders')}
        options={bidderSearchTypeOptions()}
        searchType={list.draft.searchType}
        keyword={list.draft.keyword}
        onChange={list.setDraft}
        onSearch={() => {
          setSelectedKeys([]);
          if (!list.search()) void refetch();
        }}
      />
      <StatusCounts
        items={[
          { label: t('auction.fields.present'), count: summary.presentCount },
          { label: t('auction.fields.confirmedBidders'), count: summary.registeredCount },
        ]}
        action={
          canWrite && (
            <SysButton disabled={!selected.length} onClick={handleResend}>
              {t('auction.actions.resendPassword')}
            </SysButton>
          )
        }
      />
      {error && !data ? (
        <div className={styles.notice}>{errorMessage(error)}</div>
      ) : (
        <>
          <div className={styles.tableFrame}>
            <SysTable<BidderItem>
              fill
              rowKey="bdrNo"
              columns={columns}
              dataSource={rows}
              loading={isLoading}
              sort={list.sort}
              onSortChange={list.setSort}
              rowSelection={
                selectable
                  ? {
                      columnWidth: 38,
                      selectedRowKeys: selected,
                      onChange: (keys) => setSelectedKeys(keys.map(String)),
                      getCheckboxProps: (row) => ({ disabled: !canReceiveRoomPassword(row) }),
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
              onChange={(next) => {
                setSelectedKeys([]);
                list.setPage(next);
              }}
            />
          )}
        </>
      )}
      {removing && (
        <ForcedRemovalPopup auctnNo={auctnNo} bidder={removing} onClose={() => setRemoving(null)} />
      )}
    </InfoSection>
  );
}
