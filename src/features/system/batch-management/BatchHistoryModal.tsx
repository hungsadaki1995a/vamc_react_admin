import { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import type { TableColumnsType } from 'antd';
import type { BatchHistoryItem } from '@/api/system/batch-api';
import { SYS_PAGE_SIZE } from '@/config/sys-constants';
import {
  DateTimeText,
  ResultBadge,
  SysPager,
  SysTable,
  UseBadge,
} from '@/components/common/sys-ui/SysListUi';
import { SysFormModal } from '@/components/common/sys-ui/SysFormUi';
import type { SortState } from '@/hooks/use-paged-list';
import { toResult } from './batch-utils';
import { useBatchHistory, useBatchJob } from './use-batch-jobs';
import styles from './batch-management.module.scss';

interface BatchHistoryModalProps {
  jobName: string;
  onClose: () => void;
}

/** Popup width of the design (4268:127511). */
const HISTORY_MODAL_WIDTH = 500;

/** Batch Management - Execution History (VPA090404P02), read-only. Mount with `key={jobName}`. */
export default function BatchHistoryModal({ jobName, onClose }: BatchHistoryModalProps) {
  const { t } = useTranslation();
  const [page, setPage] = useState(1);
  const [sort, setSortState] = useState<SortState>();
  const pageQuery = useMemo(
    () => ({ page, size: SYS_PAGE_SIZE, sortBy: sort?.sortBy, sortDirection: sort?.sortDirection }),
    [page, sort],
  );
  // A sort change returns to page 1.
  const setSort = (next?: SortState) => {
    setSortState(next);
    setPage(1);
  };

  const { data: job } = useBatchJob(jobName);
  const { data, isFetching } = useBatchHistory(jobName, pageQuery);
  const total = data?.totalElements ?? 0;

  const columns: TableColumnsType<BatchHistoryItem> = [
    {
      title: t('common.no'),
      key: 'no',
      width: 70,
      // Row number in the current order (newest first by default), from 1 as in the design.
      render: (_value, _row, index) => (page - 1) * SYS_PAGE_SIZE + index + 1,
    },
    {
      title: t('system.runAt'),
      dataIndex: 'bgngDt',
      sorter: true,
      render: (value?: string) => <DateTimeText value={value} seconds />,
    },
    {
      title: t('system.result'),
      dataIndex: 'btchStts',
      sorter: true,
      width: 90,
      align: 'center',
      render: (value?: string) => <ResultBadge value={toResult(value)} />,
    },
  ];

  return (
    <SysFormModal
      open
      title={t('system.batchExecutionHistory')}
      onCancel={onClose}
      width={HISTORY_MODAL_WIDTH}
    >
      {/* Job information: Job Name, then Cron and Use on the second line. */}
      <div className={styles.jobInfo}>
        <div className={styles.jobInfoRow}>
          <span className={styles.jobInfoItem}>
            <span className={styles.jobInfoLabel}>{t('system.jobName')}</span>
            <span className={styles.jobInfoValue}>{jobName}</span>
          </span>
        </div>
        <div className={styles.jobInfoRow}>
          <span className={styles.jobInfoItem}>
            <span className={styles.jobInfoLabel}>{t('system.cron')}</span>
            <span className={styles.jobInfoValue}>{job?.cronExpression || '-'}</span>
          </span>
          <span className={styles.jobInfoItem}>
            <span className={styles.jobInfoLabel}>{t('system.use')}</span>
            {job ? <UseBadge value={job.scheduleVtlzYn} /> : '-'}
          </span>
        </div>
      </div>
      {/* Fixed-height frame (styles.historyTable): 6 rows visible, the rest of the 20-row page scrolls under the
          sticky header; no scrollbar while the rows fit (empty result included). */}
      <SysTable<BatchHistoryItem>
        fill
        rowKey="btchHstryId"
        tableLayout="fixed"
        columns={columns}
        dataSource={data?.content ?? []}
        loading={isFetching && !data}
        className={styles.historyTable}
        sort={sort}
        onSortChange={setSort}
      />
      <SysPager page={page} pageSize={SYS_PAGE_SIZE} total={total} onChange={setPage} />
    </SysFormModal>
  );
}
