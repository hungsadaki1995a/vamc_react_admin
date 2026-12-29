import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import type { TableColumnsType } from 'antd';
import Popup from '@/components/common/popup/Popup';
import { SysPager, SysTable } from '@/components/common/sys-ui/SysListUi';
import { applicationNo } from '@/api/trade/trade-api';
import type {
  ApplicationChange,
  TradeAppKind,
  TradeApplicationDetail,
} from '@/api/trade/trade-api';
import { SYS_PAGE_SIZE } from '@/config/sys-constants';
import { formatDateTime } from '@/utils/date-format';
import { changeValueText, consulting, displayStatusOf, statusText } from './application-display';
import { useApplicationChanges } from './use-application-details';
import styles from './application-history.module.scss';

const collator = new Intl.Collator('vi', { numeric: true });

/** The API has no sort: the headers reorder the rows of the shown page (the server sends the newest first). */
function textColumn(
  title: string,
  key: string,
  width: number | undefined,
  text: (row: ApplicationChange) => string,
): TableColumnsType<ApplicationChange>[number] {
  return {
    title,
    key,
    width,
    sorter: (a, b) => collator.compare(text(a), text(b)),
    render: (_, row) => text(row),
  };
}

/** Change History popup (VPA021800P01) of an application or a contract; the caller loads the page. */
export function ChangeHistoryPopup({
  target,
  data,
  isFetching,
  isError,
  page,
  onPage,
  onClose,
}: {
  /** Number and current status of the application / contract. */
  target: { label: string; value: string }[];
  data?: { content: ApplicationChange[]; totalElements: number };
  isFetching: boolean;
  isError: boolean;
  page: number;
  onPage: (page: number) => void;
  onClose: () => void;
}) {
  const { t } = useTranslation();
  const title = t('trade.saleApplication.detail.historyTitle');
  const rows = data?.content ?? [];
  const columns: TableColumnsType<ApplicationChange> = [
    {
      title: t('trade.common.rowNo'),
      dataIndex: 'no',
      width: 80,
      sorter: (a, b) => (a.no ?? 0) - (b.no ?? 0),
    },
    {
      title: consulting('history.date'),
      dataIndex: 'chgDt',
      width: 200,
      sorter: (a, b) => (a.chgDt ?? '').localeCompare(b.chgDt ?? ''),
      render: (value?: string) => formatDateTime(value).replaceAll('/', '-'),
    },
    textColumn(
      consulting('history.field'),
      'item',
      164,
      (row) => row.chgItemNm || row.chgItemCd || '-',
    ),
    // Before and After have no width: they share what is left (262px each in the design).
    textColumn(consulting('history.before'), 'before', undefined, (row) =>
      changeValueText(row, 'bfr'),
    ),
    textColumn(consulting('history.after'), 'after', undefined, (row) =>
      changeValueText(row, 'aft'),
    ),
    textColumn(consulting('history.changedBy'), 'changedBy', 168, (row) => row.chgByNm || '-'),
  ];

  return (
    <Popup
      open
      width={1200}
      className={styles.history}
      title={title}
      footerAlign="right"
      hideCancel
      onCancel={onClose}
      onConfirm={onClose}
      confirmText={t('messages.dialog.close')}
    >
      <h2 className={styles.heading}>{title}</h2>
      <dl className={styles.target}>
        {target.map(({ label, value }) => (
          <div key={label}>
            <dt>{label}</dt>
            <dd>{value}</dd>
          </div>
        ))}
      </dl>
      {isError ? (
        <div role="alert">{t('messages.trade.historyLoadFailed')}</div>
      ) : (
        <>
          <SysTable<ApplicationChange>
            className={styles.table}
            rowKey="no"
            tableLayout="fixed"
            columns={columns}
            dataSource={rows}
            // A long page scrolls under the header, so the pager and [Close] stay in view.
            scroll={rows.length > 10 ? { y: 'calc(100dvh - 376px)' } : undefined}
            loading={isFetching}
            locale={{ emptyText: t('trade.saleApplication.detail.noHistory') }}
          />
          <div className={styles.pager}>
            <SysPager
              page={page}
              pageSize={SYS_PAGE_SIZE}
              total={data?.totalElements ?? 0}
              onChange={onPage}
            />
          </div>
        </>
      )}
    </Popup>
  );
}

/** Application Change History. */
export default function ApplicationHistory({
  kind,
  detail,
  onClose,
}: {
  kind: TradeAppKind;
  detail: TradeApplicationDetail;
  onClose: () => void;
}) {
  const { t } = useTranslation();
  const [page, setPage] = useState(1);
  const { data, isFetching, isError } = useApplicationChanges(kind, detail.srvcAplyId, page);
  const status = displayStatusOf(detail);
  return (
    <ChangeHistoryPopup
      target={[
        { label: t('trade.common.applicationNo'), value: applicationNo(detail) },
        { label: t('trade.common.applicationStatus'), value: status ? statusText(status) : '-' },
      ]}
      data={data ?? undefined}
      isFetching={isFetching}
      isError={isError}
      page={page}
      onPage={setPage}
      onClose={onClose}
    />
  );
}
