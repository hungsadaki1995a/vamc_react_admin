import { useTranslation } from 'react-i18next';
import type { TableColumnsType } from 'antd';
import Popup from '@/components/common/popup/Popup';
import DataTable from '@/components/common/table/DataTable';
import type { TradeApplicationHistory } from '@/api/trade/trade-api';
import { formatDateTime } from '@/utils/date-format';

/** Change history of an application (VPA021800P01), opened from Details and Edit. */
export default function SaleApplicationHistoryPopup({
  histories,
  onClose,
}: {
  histories: TradeApplicationHistory[];
  onClose: () => void;
}) {
  const { t } = useTranslation();
  const columns: TableColumnsType<TradeApplicationHistory> = [
    {
      title: t('trade.common.status'),
      dataIndex: 'srvcPrcsSttsNm',
      width: 170,
      render: (v?: string, r?: TradeApplicationHistory) => v || r?.srvcPrcsSttsCd || '-',
    },
    {
      title: t('trade.application.popup.processedAt'),
      dataIndex: 'prcsDt',
      width: 150,
      align: 'center',
      render: (v?: string) => formatDateTime(v),
    },
    {
      title: t('trade.application.popup.processedBy'),
      dataIndex: 'prcsByNm',
      width: 190,
      render: (v?: string, r?: TradeApplicationHistory) => v || r?.prcsBy || '-',
    },
    { title: t('trade.common.note'), dataIndex: 'prcsCn', render: (v?: string) => v || '-' },
  ];
  return (
    <Popup
      open
      width={760}
      title={t('trade.saleApplication.detail.historyTitle')}
      onCancel={onClose}
      footerAlign="right"
      hideCancel
      onConfirm={onClose}
      confirmText={t('messages.dialog.close')}
    >
      <DataTable<TradeApplicationHistory>
        rowKey={(r) => `${r.srvcPrcsSttsCd}-${r.prcsDt}`}
        columns={columns}
        dataSource={histories}
        locale={{ emptyText: t('trade.saleApplication.detail.noHistory') }}
        pagination={false}
      />
    </Popup>
  );
}
