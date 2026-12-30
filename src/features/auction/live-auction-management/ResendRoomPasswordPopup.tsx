import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import type { TFunction } from 'i18next';
import type { TableColumnsType } from 'antd';
import { SysTable } from '@/components/common/sys-ui/SysListUi';
import { useNotify } from '@/hooks/use-notify';
import { useSysDialogs } from '@/hooks/use-sys-dialogs';
import type { BidderItem } from '@/api/auction/auction-api';
import { errorMessage } from '@/utils/system-utils';
import { byText } from '../_shared/auction-constants';
import { AUCTION_MESSAGES } from '../_shared/auction-messages';
import AuctionPopup from '../_shared/AuctionPopup';
import { canReceiveRoomPassword } from './live-auction-form';
import { useLiveParticipants, useResendRoomPassword } from './use-live-auctions';
import styles from '../_shared/auction.module.scss';

// Resend Bidding Room Password popup (VPA060503P05): while the auction is awaited, once the room is open.

/** Most bidders one request accepts; the list has no pager so that the header selects everyone. */
const MAX_TARGETS = 500;

const columnsOf = (t: TFunction): TableColumnsType<BidderItem> => [
  {
    title: t('auction.fields.bidderNo'),
    dataIndex: 'bdrNo',
    width: 205,
    align: 'center',
    sorter: byText((row) => row.bdrNo),
  },
  {
    title: t('auction.fields.loginId'),
    dataIndex: 'lgnId',
    width: 205,
    sorter: byText((row) => row.lgnId),
    render: (v?: string) => v || '-',
  },
  {
    title: t('auction.fields.memberName'),
    dataIndex: 'aplcntNm',
    width: 205,
    align: 'center',
    sorter: byText((row) => row.aplcntNm),
    render: (v?: string) => v || '-',
  },
];

export interface ResendRoomPasswordPopupProps {
  auctnNo: string;
  auctnSttsCd?: string;
  onClose: () => void;
}

export default function ResendRoomPasswordPopup({
  auctnNo,
  auctnSttsCd,
  onClose,
}: ResendRoomPasswordPopupProps) {
  const { t } = useTranslation();
  const { toast } = useNotify();
  const { alert } = useSysDialogs();
  const [selectedKeys, setSelectedKeys] = useState<string[]>([]);
  const { data, isLoading, error } = useLiveParticipants(
    auctnNo,
    auctnSttsCd,
    {},
    { page: 1, size: MAX_TARGETS },
  );
  const resendPassword = useResendRoomPassword(auctnNo);
  const rows = (data?.content ?? []).filter(canReceiveRoomPassword);
  // A bidder who left the list meanwhile leaves the selection.
  const selected = rows.map((row) => row.bdrNo).filter((bdrNo) => selectedKeys.includes(bdrNo));

  const handleSend = async () => {
    try {
      await resendPassword.mutateAsync(selected);
      toast.success(AUCTION_MESSAGES.passwordSent);
      onClose();
    } catch (e) {
      alert(errorMessage(e));
    }
  };

  return (
    <AuctionPopup
      width={720}
      title={t('auction.actions.resendPassword')}
      heading={null}
      onCancel={onClose}
      onSubmit={() => void handleSend()}
      submitText={t('auction.actions.send')}
      submitDisabled={!selected.length}
      submitting={resendPassword.isPending}
    >
      <div className={styles.lead}>{AUCTION_MESSAGES.selectResendTargets}</div>
      {error && !data ? (
        <div className={styles.notice}>{errorMessage(error)}</div>
      ) : (
        <SysTable<BidderItem>
          rowKey="bdrNo"
          columns={columnsOf(t)}
          dataSource={rows}
          loading={isLoading}
          scroll={{ y: 360 }}
          rowSelection={{
            columnWidth: 38,
            selectedRowKeys: selected,
            onChange: (keys) => setSelectedKeys(keys.map(String)),
          }}
        />
      )}
    </AuctionPopup>
  );
}
