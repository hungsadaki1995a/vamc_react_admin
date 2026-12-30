import type { TableColumnsType } from 'antd';
import { SysFormModal } from '@/components/common/sys-ui/SysFormUi';
import { SysTable } from '@/components/common/sys-ui/SysListUi';
import type { AuctionChange } from '@/api/auction/auction-api';
import { errorMessage, formatSysDateTime } from '@/utils/system-utils';
import { useAuctionHistory } from './use-live-auctions';
import styles from '../_shared/auction.module.scss';

// [View History] of a live auction: forced removals, re-entries and extensions, newest first.

const CHANGE_LABELS: Record<string, string> = {
  RMVL: 'Forced Removal',
  REENT: 'Re-entry',
  EXTN: 'Extension',
};

const columns: TableColumnsType<AuctionChange> = [
  {
    title: 'Date',
    dataIndex: 'chgDt',
    width: 170,
    align: 'center',
    render: (v?: string) => formatSysDateTime(v, { withSeconds: true }),
  },
  {
    title: 'Change',
    dataIndex: 'chgItemCd',
    width: 140,
    align: 'center',
    render: (v: string) => CHANGE_LABELS[v] ?? v,
  },
  {
    title: 'Details',
    key: 'details',
    render: (_v, row) => (
      <span className={styles.multiline}>
        {row.chgItemCd === 'EXTN'
          ? `End Time : ${formatSysDateTime(row.bfrVal)} → ${formatSysDateTime(row.aftVal)}`
          : [row.bdrNo, row.chgRsn].filter(Boolean).join('\n') || '-'}
      </span>
    ),
  },
  {
    title: 'Changed By',
    dataIndex: 'chgByNm',
    width: 160,
    align: 'center',
    render: (v?: string) => v || 'System',
  },
];

export default function AuctionHistoryPopup({
  auctnNo,
  onClose,
}: {
  auctnNo: string;
  onClose: () => void;
}) {
  const { data, isLoading, error } = useAuctionHistory(auctnNo);
  // Rows have no key of their own and never change while the popup is open.
  const rows = (data ?? []).map((row, index) => ({ ...row, key: index }));
  return (
    <SysFormModal open title="View History" width={820} onCancel={onClose}>
      {error && !data ? (
        <div className={styles.notice}>{errorMessage(error)}</div>
      ) : (
        <SysTable<AuctionChange>
          rowKey="key"
          columns={columns}
          dataSource={rows}
          loading={isLoading}
          scroll={{ y: 400 }}
        />
      )}
    </SysFormModal>
  );
}
