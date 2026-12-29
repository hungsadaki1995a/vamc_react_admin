import { useMemo, useState } from 'react';
import type { TableColumnsType } from 'antd';
import type { Dayjs } from 'dayjs';
import ActionButton from '@/components/common/actions/ActionButton';
import { AppRangePicker } from '@/components/inputs/AppDatePicker';
import AppSelect from '@/components/inputs/AppSelect';
import TextInput from '@/components/inputs/TextInput';
import {
  DateTimeText,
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
import { SYS_CODE_PAGE_SIZE, SYS_DATE_FORMAT } from '@/config/sys-constants';
import { formatSysDateTime, lastDaysRange } from '@/utils/system-utils';
import CicFailureModal from './CicFailureModal';
import CicUploadModal from './CicUploadModal';
import type { BatchResult, BulkUpload } from './cic-mock-data';
import { downloadSheet, formatCount } from './cic-utils';
import styles from './cic-data-management.module.scss';

// Bulk Registration tab (VPA04010002): batch results of the uploaded CIC source Excel files.

type ResultFilter = BatchResult | 'ALL';

interface BulkFilter {
  period: [Dayjs | null, Dayjs | null] | null;
  result: ResultFilter;
  fileName: string;
}

const RESULT_LABELS: Record<BatchResult, { label: string; tone: BadgeTone }> = {
  NOT_RUN: { label: 'Not Run', tone: 'blue' },
  SUCCESS: { label: 'Success', tone: 'green' },
  PARTIAL_FAILURE: { label: 'Partial Failure', tone: 'red' },
  FAILURE: { label: 'Failure', tone: 'red' },
};

const RESULT_OPTIONS: { value: ResultFilter; label: string }[] = [
  { value: 'ALL', label: 'All' },
  ...(Object.keys(RESULT_LABELS) as BatchResult[]).map((value) => ({
    value,
    label: RESULT_LABELS[value].label,
  })),
];

/** Upload Time: the last 30 days including today. */
function initialFilter(): BulkFilter {
  return { period: lastDaysRange(30), result: 'ALL', fileName: '' };
}

function matches(upload: BulkUpload, filter: BulkFilter): boolean {
  const [from, to] = filter.period ?? [null, null];
  const uploaded = new Date(upload.uploadedAt);
  if (from && uploaded < from.startOf('day').toDate()) return false;
  if (to && uploaded > to.endOf('day').toDate()) return false;
  if (filter.result !== 'ALL' && upload.result !== filter.result) return false;
  const keyword = filter.fileName.trim().toLowerCase();
  return !keyword || upload.fileName.toLowerCase().includes(keyword);
}

const compareNumber = (a?: number, b?: number) => (a ?? -1) - (b ?? -1);
const compareText = (a?: string, b?: string) => (a ?? '').localeCompare(b ?? '');

interface BulkRegistrationTabProps {
  uploads: BulkUpload[];
  canWrite: boolean;
  onUploaded: (upload: BulkUpload) => void;
}

export default function BulkRegistrationTab({
  uploads,
  canWrite,
  onUploaded,
}: BulkRegistrationTabProps) {
  const [draft, setDraft] = useState<BulkFilter>(initialFilter);
  const [applied, setApplied] = useState<BulkFilter>(draft);
  const [page, setPage] = useState(1);
  const [uploadOpen, setUploadOpen] = useState(false);
  const [failureTarget, setFailureTarget] = useState<BulkUpload | null>(null);
  const [downloading, setDownloading] = useState(false);

  // Latest Upload Time first.
  const rows = useMemo(
    () =>
      uploads
        .filter((upload) => matches(upload, applied))
        .sort((a, b) => b.uploadedAt.localeCompare(a.uploadedAt)),
    [uploads, applied],
  );
  const pageRows = rows.slice((page - 1) * SYS_CODE_PAGE_SIZE, page * SYS_CODE_PAGE_SIZE);

  const search = (next: BulkFilter) => {
    setApplied(next);
    setPage(1);
  };

  const handleReset = () => {
    const next = initialFilter();
    setDraft(next);
    search(next);
  };

  const handleDownload = async () => {
    setDownloading(true);
    try {
      await downloadSheet(
        'cic_bulk_registration',
        [
          'Upload Time',
          'File Name',
          'Batch Result',
          'Total Count',
          'Success',
          'Failure',
          'Applied Time',
          'Uploaded By',
        ],
        rows.map((upload) => [
          formatSysDateTime(upload.uploadedAt),
          upload.fileName,
          RESULT_LABELS[upload.result].label,
          formatCount(upload.totalCount),
          formatCount(upload.successCount),
          formatCount(upload.failureCount),
          formatSysDateTime(upload.appliedAt),
          upload.uploadedBy,
        ]),
      );
    } finally {
      setDownloading(false);
    }
  };

  const columns: TableColumnsType<BulkUpload> = [
    {
      title: 'Upload Time',
      dataIndex: 'uploadedAt',
      width: 150,
      align: 'center',
      sorter: (a, b) => compareText(a.uploadedAt, b.uploadedAt),
      render: (value: string) => <DateTimeText value={value} />,
    },
    {
      title: 'File Name',
      dataIndex: 'fileName',
      ellipsis: true,
      sorter: (a, b) => compareText(a.fileName, b.fileName),
    },
    {
      title: 'Batch Result',
      dataIndex: 'result',
      width: 110,
      align: 'center',
      sorter: (a, b) => compareText(RESULT_LABELS[a.result].label, RESULT_LABELS[b.result].label),
      render: (value: BatchResult) => (
        <StatusBadge tone={RESULT_LABELS[value].tone}>{RESULT_LABELS[value].label}</StatusBadge>
      ),
    },
    {
      title: 'Total Count',
      dataIndex: 'totalCount',
      width: 106,
      align: 'right',
      sorter: (a, b) => compareNumber(a.totalCount, b.totalCount),
      render: (value?: number) => formatCount(value),
    },
    {
      title: 'Success',
      dataIndex: 'successCount',
      width: 100,
      align: 'right',
      sorter: (a, b) => compareNumber(a.successCount, b.successCount),
      render: (value?: number) => formatCount(value),
    },
    {
      title: 'Failure',
      dataIndex: 'failureCount',
      width: 100,
      align: 'right',
      sorter: (a, b) => compareNumber(a.failureCount, b.failureCount),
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
      title: 'Applied Time',
      dataIndex: 'appliedAt',
      width: 150,
      align: 'center',
      sorter: (a, b) => compareText(a.appliedAt, b.appliedAt),
      render: (value?: string) => <DateTimeText value={value} />,
    },
    {
      title: 'Uploaded By',
      dataIndex: 'uploadedBy',
      width: 120,
      align: 'center',
      sorter: (a, b) => compareText(a.uploadedBy, b.uploadedBy),
    },
  ];

  return (
    <>
      <SysFilterPanel>
        <SysFilterItem label="Upload Time">
          <AppRangePicker
            className={styles.rangePicker}
            value={draft.period}
            format={SYS_DATE_FORMAT}
            placeholder={['DD-MM-YYYY', 'DD-MM-YYYY']}
            onChange={(period) => setDraft((current) => ({ ...current, period }))}
          />
        </SysFilterItem>
        <SysFilterItem label="Batch Result">
          <AppSelect<ResultFilter>
            value={draft.result}
            options={RESULT_OPTIONS}
            onChange={(result) => setDraft((current) => ({ ...current, result }))}
          />
        </SysFilterItem>
        <SysFilterItem label="File Name">
          <TextInput
            value={draft.fileName}
            allowClear
            maxLength={100}
            onChange={(event) =>
              setDraft((current) => ({ ...current, fileName: event.target.value }))
            }
            onPressEnter={() => search(draft)}
          />
        </SysFilterItem>
      </SysFilterPanel>
      <SysSearchActions onReset={handleReset} onSearch={() => search(draft)} />
      <SysSectionHeader
        total={rows.length}
        actions={
          <>
            {canWrite && (
              <ActionButton action="excelUpload" onClick={() => setUploadOpen(true)}>
                Excel Upload
              </ActionButton>
            )}
            <SysExcelButton
              onClick={() => void handleDownload()}
              loading={downloading}
              disabled={rows.length === 0}
            />
          </>
        }
      />
      <div className={styles.listBody}>
        <SysTable<BulkUpload>
          fill
          tableLayout="fixed"
          rowKey="id"
          columns={columns}
          dataSource={pageRows}
        />
        <SysPager
          page={page}
          pageSize={SYS_CODE_PAGE_SIZE}
          total={rows.length}
          onChange={setPage}
        />
      </div>

      {uploadOpen && (
        <CicUploadModal
          onClose={() => setUploadOpen(false)}
          onRegistered={(upload) => {
            onUploaded(upload);
            setUploadOpen(false);
          }}
        />
      )}
      {failureTarget && (
        <CicFailureModal upload={failureTarget} onClose={() => setFailureTarget(null)} />
      )}
    </>
  );
}
