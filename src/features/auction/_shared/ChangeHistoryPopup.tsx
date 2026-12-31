import { useTranslation } from 'react-i18next';
import type { TableColumnsType } from 'antd';
import i18n from '@/lib/i18n';
import { SysTable } from '@/components/common/sys-ui/SysListUi';
import type { AuctionChange } from '@/api/auction/auction-api';
import { codeLabel } from '@/lib/i18n/code-label';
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

/** AUCTN_CHG_ITEM_CD (`auction.changeItems`) → labels of its before / after codes. */
const CHANGE_VALUES: Record<string, Record<string, { label: string }>> = {
  IDNTY: TASK_STATUS,
  DCMNT: BIDDER_DOCUMENT_STATUS,
  DPST: DEPOSIT,
  FEE: BIDDER_DEPOSIT_STATUS,
  WTHDR: BIDDER_QUALIFICATION,
  DPRCS: DEPOSIT,
};

function changeText(
  { chgItemCd, bdrNo, bfrVal, aftVal, chgRsn }: AuctionChange,
  withBidder: boolean,
) {
  if (chgItemCd === 'EXTN') {
    return i18n.t('auction.history.endTime', {
      before: formatSysDateTime(bfrVal),
      after: formatSysDateTime(aftVal),
    });
  }
  const values = CHANGE_VALUES[chgItemCd];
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
  const { t } = useTranslation();
  const columns: TableColumnsType<AuctionChange> = [
    {
      title: t('auction.fields.changedAt'),
      dataIndex: 'chgDt',
      width: 170,
      align: 'center',
      render: (v?: string) => formatSysDateTime(v, { withSeconds: true }),
    },
    {
      title: t('auction.fields.changeItem'),
      dataIndex: 'chgItemCd',
      width: 180,
      align: 'center',
      render: (v: string) => codeLabel('auction.changeItems', v),
    },
    {
      title: t('auction.fields.changeDetails'),
      key: 'details',
      render: (_v, row) => <span className={styles.multiline}>{changeText(row, withBidder)}</span>,
    },
    {
      title: t('auction.fields.changedBy'),
      dataIndex: 'chgByNm',
      width: 160,
      align: 'center',
      render: (v?: string) => v || t('auction.history.system'),
    },
  ];
  // Rows have no key of their own and never change while the popup is open.
  const rows = (changes ?? []).map((row, index) => ({ ...row, key: index }));
  return (
    <AuctionPopup title={t('auction.actions.viewHistory')} width={820} onCancel={onClose}>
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
