import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import Popup from '@/components/common/popup/Popup';
import DataTable from '@/components/common/table/DataTable';
import type { ApplicationChange } from '@/api/trade/trade-api';
import { formatDateTime } from '@/utils/date-format';
import { consulting } from './consulting-display';
import { useConsultingChanges } from './use-consulting';

export default function ConsultingHistory({ id, onClose }: { id: string; onClose: () => void }) {
  const { t } = useTranslation();
  const [page, setPage] = useState(1);
  const { data, isFetching, isError } = useConsultingChanges(id, page);
  return (
    <Popup
      open
      width={900}
      title={t('trade.saleApplication.detail.historyTitle')}
      onCancel={onClose}
      cancelText={t('messages.dialog.close')}
      footerAlign="right"
    >
      {isError ? (
        <div role="alert">{t('messages.trade.historyLoadFailed')}</div>
      ) : (
        <DataTable<ApplicationChange>
          rowKey="no"
          loading={isFetching}
          dataSource={data?.content ?? []}
          locale={{ emptyText: t('trade.saleApplication.detail.noHistory') }}
          pagination={{
            current: page,
            total: data?.totalElements,
            pageSize: 10,
            onChange: setPage,
            showSizeChanger: false,
          }}
          columns={[
            {
              title: consulting('history.date'),
              dataIndex: 'chgDt',
              render: (value: string) => formatDateTime(value),
            },
            {
              title: consulting('history.field'),
              key: 'item',
              render: (_, row) => row.chgItemNm || row.chgItemCd,
            },
            {
              title: consulting('history.before'),
              key: 'before',
              render: (_, row) => row.bfrNm || row.bfrVal || '-',
            },
            {
              title: consulting('history.after'),
              key: 'after',
              render: (_, row) => row.aftNm || row.aftVal || '-',
            },
            { title: consulting('history.changedBy'), dataIndex: 'chgByNm' },
          ]}
        />
      )}
    </Popup>
  );
}
