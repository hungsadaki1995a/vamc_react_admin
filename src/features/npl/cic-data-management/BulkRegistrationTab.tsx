import { useState } from 'react';
import type { TableColumnsType } from 'antd';
import type { Dayjs } from 'dayjs';
import type { ParseKeys } from 'i18next';
import { useTranslation } from 'react-i18next';
import ActionButton from '@/components/common/actions/ActionButton';
import { AppRangePicker } from '@/components/inputs/AppDatePicker';
import AppSelect from '@/components/inputs/AppSelect';
import TextInput from '@/components/inputs/TextInput';
import {
  StatusBadge,
  SysExcelButton,
  SysFilterItem,
  SysFilterPanel,
  SysPager,
  SysSearchActions,
  SysSectionHeader,
  SysTable,
} from '@/components/common/sys-ui/SysListUi';
import type { BadgeTone } from '@/components/common/sys-ui/SysListUi';
import { ALL, SYS_CODE_PAGE_SIZE, SYS_DATE_FORMAT } from '@/config/sys-constants';
import { usePagedList } from '@/hooks/use-paged-list';
import { lastDaysRange } from '@/utils/system-utils';
import type { CicBatchResult, CicUpload, CicUploadSearch } from '@/api/npl/cic-api';
import CicFailureModal from './CicFailureModal';
import CicUploadModal from './CicUploadModal';
import { formatCount, orDash } from './cic-utils';
import { useCicUploads, useDownloadCicUploads } from './use-cic-data';
import styles from './cic-data-management.module.scss';

// Bulk Registration tab (VPA04010002): batch results of the uploaded CIC source Excel files.

type ResultFilter = CicBatchResult | typeof ALL;

interface BulkFilter {
  period: [Dayjs | null, Dayjs | null] | null;
  result: ResultFilter;
  fileName: string;
}

const RESULTS: Record<CicBatchResult, { labelKey: ParseKeys; tone: BadgeTone }> = {
  NR: { labelKey: 'npl.cic.results.NR', tone: 'blue' },
  SC: { labelKey: 'npl.cic.results.SC', tone: 'green' },
  PF: { labelKey: 'npl.cic.results.PF', tone: 'red' },
  FL: { labelKey: 'npl.cic.results.FL', tone: 'red' },
};

const RESULT_OPTIONS: { value: ResultFilter; labelKey: ParseKeys }[] = [
  { value: ALL, labelKey: 'common.all' },
  ...(Object.keys(RESULTS) as CicBatchResult[]).map((value) => ({
    value,
    labelKey: RESULTS[value].labelKey,
  })),
];

/** Latest Upload Time first. */
const DEFAULT_SORT = { sortBy: 'uploadDt', sortDirection: 'DESC' } as const;
const API_DATE = 'YYYY-MM-DD';

/** Upload Time: the last 30 days including today. */
const initialFilter = (): BulkFilter => ({ period: lastDaysRange(30), result: ALL, fileName: '' });

const toSearch = ({ period, result, fileName }: BulkFilter): CicUploadSearch => ({
  fromDt: period?.[0]?.format(API_DATE),
  toDt: period?.[1]?.format(API_DATE),
  batchResult: result === ALL ? undefined : result,
  fileName: fileName.trim(),
});

export default function BulkRegistrationTab({ canWrite }: { canWrite: boolean }) {
  const { t } = useTranslation();
  const list = usePagedList<BulkFilter>(initialFilter, {
    pageSize: SYS_CODE_PAGE_SIZE,
    defaultSort: DEFAULT_SORT,
  });
  const search = toSearch(list.applied);
  const { data, isFetching, refetch } = useCicUploads(search, list.pageQuery);
  const downloadExcel = useDownloadCicUploads();
  const [uploadOpen, setUploadOpen] = useState(false);
  const [failureTarget, setFailureTarget] = useState<CicUpload | null>(null);

  const total = data?.totalElements ?? 0;

  const handleSearch = () => {
    if (!list.search()) void refetch();
  };
  const handleReset = () => {
    if (!list.reset()) void refetch();
  };

  const columns: TableColumnsType<CicUpload> = [
    {
      title: t('npl.cic.bulk.uploadTime'),
      dataIndex: 'uploadDt',
      width: 150,
      align: 'center',
      sorter: true,
      render: orDash,
    },
    {
      title: t('npl.cic.bulk.fileName'),
      dataIndex: 'orgnlFileNm',
      ellipsis: true,
      sorter: true,
      render: orDash,
    },
    {
      title: t('npl.cic.bulk.batchResult'),
      dataIndex: 'cicBtchRsltCd',
      width: 110,
      align: 'center',
      sorter: true,
      render: (value: CicBatchResult) => (
        <StatusBadge tone={RESULTS[value].tone}>{t(RESULTS[value].labelKey)}</StatusBadge>
      ),
    },
    {
      title: t('npl.cic.bulk.totalCount'),
      dataIndex: 'totNocs',
      width: 106,
      align: 'right',
      sorter: true,
      render: formatCount,
    },
    {
      title: t('npl.cic.bulk.success'),
      dataIndex: 'scsNocs',
      width: 100,
      align: 'right',
      sorter: true,
      render: formatCount,
    },
    {
      title: t('npl.cic.bulk.failure'),
      dataIndex: 'failNocs',
      width: 100,
      align: 'right',
      sorter: true,
      // 0 in gray, 1 or more in red: opens Failure Details (VPA040100P04).
      render: (value: number | undefined, upload) => {
        if (value === undefined) return '-';
        if (value === 0) return <span className={styles.zeroCount}>0</span>;
        return (
          <button
            type="button"
            className={styles.failureLink}
            onClick={(event) => {
              event.stopPropagation();
              setFailureTarget(upload);
            }}
          >
            {formatCount(value)}
          </button>
        );
      },
    },
    {
      title: t('npl.cic.bulk.appliedTime'),
      dataIndex: 'aplyDt',
      width: 150,
      align: 'center',
      sorter: true,
      render: orDash,
    },
    {
      title: t('npl.cic.bulk.uploadedBy'),
      dataIndex: 'crtBy',
      width: 120,
      align: 'center',
      sorter: true,
      render: orDash,
    },
  ];

  return (
    <>
      <SysFilterPanel>
        <SysFilterItem label={t('npl.cic.bulk.uploadTime')} span={2}>
          <AppRangePicker
            className={styles.rangePicker}
            value={list.draft.period}
            format={SYS_DATE_FORMAT}
            placeholder={['DD-MM-YYYY', 'DD-MM-YYYY']}
            onChange={(period) => list.setDraft({ period })}
          />
        </SysFilterItem>
        <SysFilterItem label={t('npl.cic.bulk.batchResult')}>
          <AppSelect<ResultFilter>
            value={list.draft.result}
            options={RESULT_OPTIONS.map(({ value, labelKey }) => ({ value, label: t(labelKey) }))}
            onChange={(result) => list.setDraft({ result })}
          />
        </SysFilterItem>
        <SysFilterItem label={t('npl.cic.bulk.fileName')}>
          <TextInput
            value={list.draft.fileName}
            allowClear
            maxLength={100}
            onChange={(event) => list.setDraft({ fileName: event.target.value })}
            onPressEnter={handleSearch}
          />
        </SysFilterItem>
      </SysFilterPanel>
      <SysSearchActions onReset={handleReset} onSearch={handleSearch} loading={isFetching} />
      <SysSectionHeader
        total={total}
        actions={
          <>
            {canWrite && (
              <ActionButton action="excelUpload" onClick={() => setUploadOpen(true)}>
                {t('npl.cic.bulk.excelUpload')}
              </ActionButton>
            )}
            <SysExcelButton
              onClick={() => downloadExcel.mutate({ ...search, ...list.sort })}
              loading={downloadExcel.isPending}
              disabled={total === 0}
            />
          </>
        }
      />
      <div className={styles.listBody}>
        <SysTable<CicUpload>
          fill
          tableLayout="fixed"
          rowKey="cicUpldId"
          columns={columns}
          dataSource={data?.content ?? []}
          loading={isFetching}
          sort={list.sort}
          onSortChange={list.setSort}
        />
        <SysPager
          page={list.page}
          pageSize={SYS_CODE_PAGE_SIZE}
          total={total}
          onChange={list.setPage}
        />
      </div>

      {uploadOpen && <CicUploadModal onClose={() => setUploadOpen(false)} />}
      {failureTarget && (
        <CicFailureModal upload={failureTarget} onClose={() => setFailureTarget(null)} />
      )}
    </>
  );
}
