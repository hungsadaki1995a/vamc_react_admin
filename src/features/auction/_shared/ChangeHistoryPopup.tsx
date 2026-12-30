import type { TableColumnsType } from 'antd';
import { SysTable } from '@/components/common/sys-ui/SysListUi';
import type { AuctionChange } from '@/api/auction/auction-api';
import { errorMessage, formatSysDateTime } from '@/utils/system-utils';
import {
  BIDDER_DEPOSIT_STATUS,
  BIDDER_DOCUMENT_STATUS,
  BIDDER_QUALIFICATION,
  DEPOSIT_PROCESSING,
  TASK_STATUS,
} from './auction-constants';
import AuctionPopup from './AuctionPopup';
import styles from './auction.module.scss';

// [View History] of a live auction or of one bidder: the recorded changes, newest first.

const DEPOSIT = { ...BIDDER_DEPOSIT_STATUS, ...DEPOSIT_PROCESSING };

/** AUCTN_CHG_ITEM_CD → label, and the labels of its before / after codes. */
const CHANGES: Record<string, { label: string; values?: Record<string, { label: string }> }> = {
  RMVL: { label: 'Forced Removal' },
  REENT: { label: 'Re-entry' },
  EXTN: { label: 'Extension' },
  IDNTY: { label: 'Identity Check', values: TASK_STATUS },
  DCMNT: { label: 'Document Submission', values: BIDDER_DOCUMENT_STATUS },
  DPST: { label: 'Deposit Payment', values: DEPOSIT },
  FEE: { label: 'Participation Fee Payment', values: BIDDER_DEPOSIT_STATUS },
  WTHDR: { label: 'Participation Withdrawal', values: BIDDER_QUALIFICATION },
  DPRCS: { label: 'Deposit Processing', values: DEPOSIT },
};

function changeText(
  { chgItemCd, bdrNo, bfrVal, aftVal, chgRsn }: AuctionChange,
  withBidder: boolean,
) {
  if (chgItemCd === 'EXTN') {
    return `End Time : ${formatSysDateTime(bfrVal)} → ${formatSysDateTime(aftVal)}`;
  }
  const values = CHANGES[chgItemCd]?.values;
  const nameOf = (code?: string) => (code ? (values?.[code]?.label ?? code) : '-');
  const lines = [
    withBidder && bdrNo,
    values && (bfrVal || aftVal) && `${nameOf(bfrVal)} → ${nameOf(aftVal)}`,
    chgRsn,
  ];
  return lines.filter(Boolean).join('\n') || '-';
}

export interface ChangeHistoryPopupProps {
  changes?: AuctionChange[];
  loading: boolean;
  error: unknown;
  /** The history covers several bidders: each row names its own. */
  withBidder?: boolean;
  onClose: () => void;
}

export default function ChangeHistoryPopup({
  changes,
  loading,
  error,
  withBidder = false,
  onClose,
}: ChangeHistoryPopupProps) {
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
      width: 180,
      align: 'center',
      render: (v: string) => CHANGES[v]?.label ?? v,
    },
    {
      title: 'Details',
      key: 'details',
      render: (_v, row) => <span className={styles.multiline}>{changeText(row, withBidder)}</span>,
    },
    {
      title: 'Changed By',
      dataIndex: 'chgByNm',
      width: 160,
      align: 'center',
      render: (v?: string) => v || 'System',
    },
  ];
  // Rows have no key of their own and never change while the popup is open.
  const rows = (changes ?? []).map((row, index) => ({ ...row, key: index }));
  return (
    <AuctionPopup title="View History" width={820} onCancel={onClose}>
      {error && !changes ? (
        <div className={styles.notice}>{errorMessage(error)}</div>
      ) : (
        <SysTable<AuctionChange>
          rowKey="key"
          columns={columns}
          dataSource={rows}
          loading={loading}
          scroll={{ y: 400 }}
        />
      )}
    </AuctionPopup>
  );
}
