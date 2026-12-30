import { useState } from 'react';
import type { TableColumnsType } from 'antd';
import Popup from '@/components/common/popup/Popup';
import { SysTable } from '@/components/common/sys-ui/SysListUi';
import { SYS_DIALOG_LABELS } from '@/config/sys-messages';
import { useNotify } from '@/hooks/use-notify';
import { useSysDialogs } from '@/hooks/use-sys-dialogs';
import type { BidderItem } from '@/api/auction/auction-api';
import { errorMessage } from '@/utils/system-utils';
import { AUCTION_MESSAGES } from '../_shared/auction-messages';
import { canReceiveRoomPassword } from './live-auction-form';
import { useLiveParticipants, useResendRoomPassword } from './use-live-auctions';
import styles from '../_shared/auction.module.scss';

// Resend Bidding Room Password popup (VPA060503P05): while the auction is awaited, once the room is open.

/** Most bidders one request accepts; the list has no pager so that the header selects everyone. */
const MAX_TARGETS = 500;

const columns: TableColumnsType<BidderItem> = [
  { title: 'Bidder No.', dataIndex: 'bdrNo', width: 170, align: 'center' },
  { title: 'Login ID', dataIndex: 'lgnId', render: (v?: string) => v || '-' },
  {
    title: 'Member Name',
    dataIndex: 'aplcntNm',
    align: 'center',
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
  const { toast } = useNotify();
  const { alert } = useSysDialogs();
  const [selectedKeys, setSelectedKeys] = useState<string[]>([]);
  const { data, isLoading, error } = useLiveParticipants(auctnNo, auctnSttsCd, {
    page: 1,
    size: MAX_TARGETS,
  });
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
    <Popup
      open
      width={720}
      title="Resend Bidding Room Password"
      footerAlign="right"
      onCancel={onClose}
      cancelText={SYS_DIALOG_LABELS.cancel}
      onConfirm={() => void handleSend()}
      confirmText="Send"
      confirmDisabled={!selected.length}
      confirmLoading={resendPassword.isPending}
    >
      <div className={styles.field}>{AUCTION_MESSAGES.selectResendTargets}</div>
      {error && !data ? (
        <div className={styles.notice}>{errorMessage(error)}</div>
      ) : (
        <SysTable<BidderItem>
          rowKey="bdrNo"
          columns={columns}
          dataSource={rows}
          loading={isLoading}
          scroll={{ y: 360 }}
          rowSelection={{
            selectedRowKeys: selected,
            onChange: (keys) => setSelectedKeys(keys.map(String)),
          }}
        />
      )}
    </Popup>
  );
}
