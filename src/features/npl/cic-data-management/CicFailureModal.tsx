import { useMemo } from 'react';
import type { TableColumnsType } from 'antd';
import FileTypeIcon from '@/components/common/file/FileTypeIcon';
import { SysFormModal } from '@/components/common/sys-ui/SysFormUi';
import { SysTable } from '@/components/common/sys-ui/SysListUi';
import { mockFailures } from './cic-mock-data';
import type { BulkUpload, UploadFailure } from './cic-mock-data';
import { formatCount, orDash } from './cic-utils';
import styles from './cic-data-management.module.scss';

// Failure Details (VPA040100P04): rows of an uploaded file that could not be converted, by sheet and row.

const COLUMNS: TableColumnsType<UploadFailure> = [
  { title: 'Sheet, Row', dataIndex: 'sheetRow', width: 140, align: 'center' },
  { title: 'Item Name', dataIndex: 'itemName', width: 220, ellipsis: true },
  {
    title: 'Input Value',
    dataIndex: 'inputValue',
    width: 200,
    ellipsis: true,
    render: (value?: string) => orDash(value),
  },
  { title: 'Error Details', dataIndex: 'errorDetails', ellipsis: true },
];

export default function CicFailureModal({
  upload,
  onClose,
}: {
  upload: BulkUpload;
  onClose: () => void;
}) {
  const failures = useMemo(() => mockFailures(upload), [upload]);

  return (
    <SysFormModal
      open
      title="Failure Details"
      heading={false}
      width={1000}
      onCancel={onClose}
      closeLook="outline"
    >
      <div className={styles.failureSummary}>
        <FileTypeIcon name={upload.fileName} size={16} />
        <span className={styles.selectedFileName}>{upload.fileName}</span>
        <span className={styles.failureCount}>
          {formatCount(failures.length)} failures out of {formatCount(upload.totalCount)}
        </span>
      </div>
      <SysTable<UploadFailure>
        className={styles.failureTable}
        tableLayout="fixed"
        rowKey={(row) => `${row.sheetRow}:${row.itemName}`}
        columns={COLUMNS}
        dataSource={failures}
        scroll={{ y: 380 }}
      />
    </SysFormModal>
  );
}
