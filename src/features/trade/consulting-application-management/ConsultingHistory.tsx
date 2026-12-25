import { useState } from 'react';
import Popup from '@/components/common/popup/Popup';
import DataTable from '@/components/common/table/DataTable';
import { getConsultingChanges, type ApplicationChange } from '@/api/trade/trade-api';
import { useApiQuery } from '@/hooks/use-api-query';
import { formatDateTime } from '@/utils/date-format';

export default function ConsultingHistory({ id, onClose }: { id: string; onClose: () => void }) {
  const [page, setPage] = useState(1);
  const { data, isFetching, isError } = useApiQuery(
    ['trade', 'applications', 'detail', id, 'changes', page],
    () => getConsultingChanges(id, page),
  );
  return (
    <Popup
      open
      width={900}
      title="Change History"
      onCancel={onClose}
      cancelText="Close"
      footerAlign="right"
    >
      {isError ? (
        'Unable to load change history.'
      ) : (
        <DataTable<ApplicationChange>
          rowKey="no"
          loading={isFetching}
          dataSource={data?.content ?? []}
          pagination={{
            current: page,
            total: data?.totalElements,
            pageSize: 10,
            onChange: setPage,
            showSizeChanger: false,
          }}
          columns={[
            { title: 'Date', dataIndex: 'chgDt', render: (value) => formatDateTime(value) },
            { title: 'Field', key: 'item', render: (_, r) => r.chgItemNm || r.chgItemCd },
            { title: 'Before', key: 'before', render: (_, r) => r.bfrNm || r.bfrVal || '-' },
            { title: 'After', key: 'after', render: (_, r) => r.aftNm || r.aftVal || '-' },
            { title: 'Changed by', dataIndex: 'chgByNm' },
          ]}
        />
      )}
    </Popup>
  );
}
