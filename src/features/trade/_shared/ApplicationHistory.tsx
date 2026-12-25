import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import Popup from '@/components/common/popup/Popup';
import DataTable from '@/components/common/table/DataTable';
import type { ApplicationChange, TradeAppKind } from '@/api/trade/trade-api';
import { formatDateTime } from '@/utils/date-format';
import { consulting } from './application-display';
import { useApplicationChanges } from './use-application-details';

/** Change History popup (VPA021800P01) of an application or a contract; the caller loads the page. */
export function ChangeHistoryPopup({
  data,
  isFetching,
  isError,
  page,
  onPage,
  onClose,
}: {
  data?: { content: ApplicationChange[]; totalElements: number };
  isFetching: boolean;
  isError: boolean;
  page: number;
  onPage: (page: number) => void;
  onClose: () => void;
}) {
  const { t } = useTranslation();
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
            onChange: onPage,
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

/** Application Change History. */
export default function ApplicationHistory({
  kind,
  id,
  onClose,
}: {
  kind: TradeAppKind;
  id: string;
  onClose: () => void;
}) {
  const [page, setPage] = useState(1);
  const { data, isFetching, isError } = useApplicationChanges(kind, id, page);
  return (
    <ChangeHistoryPopup
      data={data ?? undefined}
      isFetching={isFetching}
      isError={isError}
      page={page}
      onPage={setPage}
      onClose={onClose}
    />
  );
}
