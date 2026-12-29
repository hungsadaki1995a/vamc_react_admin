import { useState } from 'react';
import i18n from '@/lib/i18n';
import { useTranslation } from 'react-i18next';
import type { TableColumnsType } from 'antd';
import AppSelect from '@/components/inputs/AppSelect';
import TextInput from '@/components/inputs/TextInput';
import { useMenuPermission } from '@/hooks/use-menu-permission';
import type { BatchJobItem, BatchJobSearch } from '@/api/system/batch-api';
import { SYS_PAGE_SIZE, getUseYnFilterOptions } from '@/config/sys-constants';
import {
  DateTimeText,
  ResultBadge,
  SysButton,
  SysExcelButton,
  SysFilterItem,
  SysFilterPanel,
  SysPage,
  SysPager,
  SysSearchActions,
  SysSectionHeader,
  SysTable,
  SysTitleBar,
  UseBadge,
} from '@/components/common/sys-ui/SysListUi';
import { usePagedList } from '@/hooks/use-paged-list';
import BatchHistoryModal from './BatchHistoryModal';
import BatchJobModal from './BatchJobModal';
import { getBatchBreadcrumb, toResult } from './batch-utils';
import { useBatchJobs, useDownloadBatchJobs } from './use-batch-jobs';
import styles from './batch-management.module.scss';

/** Edit popup target: `null` = closed, `'new'` = register mode. */
type EditTarget = BatchJobItem | 'new' | null;

// Fixed layout: every column keeps its width and Description ellipsizes, so all 8 columns stay visible (design).
const getColumns = (): TableColumnsType<BatchJobItem> => [
  {
    title: i18n.t('system.use'),
    dataIndex: 'scheduleVtlzYn',
    sorter: true,
    width: 80,
    align: 'center',
    render: (value: boolean) => <UseBadge value={value} />,
  },
  {
    title: i18n.t('system.jobName'),
    dataIndex: 'btchJobNm',
    sorter: true,
    width: 320,
    ellipsis: true,
  },
  { title: i18n.t('system.description'), dataIndex: 'jobExpln', sorter: true, ellipsis: true },
  {
    title: i18n.t('system.cron'),
    dataIndex: 'cronExpression',
    sorter: true,
    width: 200,
    ellipsis: true,
    render: (value?: string) => value || '-',
  },
  {
    title: i18n.t('system.lastRun'),
    dataIndex: 'lastExcnAt',
    sorter: true,
    width: 160,
    render: (value?: string) => <DateTimeText value={value} seconds />,
  },
  {
    title: i18n.t('system.latestResult'),
    dataIndex: 'lastBtchStts',
    sorter: true,
    width: 120,
    align: 'center',
    render: (value?: string) => <ResultBadge value={toResult(value)} />,
  },
  {
    title: i18n.t('common.modifiedDate'),
    key: 'mdfcnDt',
    sorter: true,
    width: 160,
    // Modified date when the job was edited; otherwise (missing / null / empty) the created date.
    render: (_value, row) => <DateTimeText value={row.mdfcnDt || row.crtDt} seconds />,
  },
];

/** Batch Management - List (VPA09040401, menu A09040400). */
export default function BatchManagement() {
  const { t } = useTranslation();
  const { canWrite } = useMenuPermission();

  const list = usePagedList<BatchJobSearch>({ useYn: '', btchJobNm: '' });
  const { data, isFetching, refetch } = useBatchJobs(list.applied, list.pageQuery);
  const download = useDownloadBatchJobs();

  const [editTarget, setEditTarget] = useState<EditTarget>(null);
  const [historyJob, setHistoryJob] = useState<string | null>(null);

  const total = data?.totalElements ?? 0;

  return (
    <SysPage fill>
      <SysTitleBar title={t('system.batchManagement')} breadcrumb={getBatchBreadcrumb()} />
      <SysFilterPanel>
        <SysFilterItem label={t('system.use')}>
          <AppSelect
            options={getUseYnFilterOptions()}
            value={list.draft.useYn}
            onChange={(useYn) => list.setDraft({ useYn: (useYn ?? '') as BatchJobSearch['useYn'] })}
          />
        </SysFilterItem>
        <SysFilterItem label={t('system.jobName')}>
          <TextInput
            value={list.draft.btchJobNm}
            maxLength={100}
            allowClear
            onChange={(e) => list.setDraft({ btchJobNm: e.target.value })}
            onPressEnter={() => {
              if (!list.search()) void refetch();
            }}
          />
        </SysFilterItem>
      </SysFilterPanel>
      <SysSearchActions
        onReset={() => {
          if (!list.reset()) void refetch();
        }}
        onSearch={() => {
          if (!list.search()) void refetch();
        }}
        loading={isFetching}
      />
      <SysSectionHeader
        total={total}
        actions={
          <SysExcelButton
            loading={download.isPending}
            onClick={() => download.mutate(list.applied)}
            disabled={total === 0}
          />
        }
        primaryActions={
          canWrite && (
            <SysButton look="navy" onClick={() => setEditTarget('new')}>
              {t('common.new')}
            </SysButton>
          )
        }
      />
      <div className={styles.listBody}>
        <SysTable<BatchJobItem>
          fill
          tableLayout="fixed"
          rowKey="btchJobNm"
          columns={getColumns()}
          dataSource={data?.content ?? []}
          loading={isFetching && !data}
          onRowClick={setEditTarget}
          sort={list.sort}
          onSortChange={list.setSort}
        />
        <SysPager page={list.page} pageSize={SYS_PAGE_SIZE} total={total} onChange={list.setPage} />
      </div>

      {editTarget && (
        <BatchJobModal
          key={editTarget === 'new' ? 'edit:new' : `edit:${editTarget.btchJobNm}`}
          job={editTarget === 'new' ? undefined : editTarget}
          canWrite={canWrite}
          onClose={() => setEditTarget(null)}
          onOpenHistory={setHistoryJob}
        />
      )}
      {historyJob && (
        <BatchHistoryModal
          key={`history:${historyJob}`}
          jobName={historyJob}
          onClose={() => setHistoryJob(null)}
        />
      )}
    </SysPage>
  );
}
