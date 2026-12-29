import { useState } from 'react';
import type { TableColumnsType } from 'antd';
import FileTypeIcon from '@/components/common/file/FileTypeIcon';
import { SysFormModal } from '@/components/common/sys-ui/SysFormUi';
import { SysPager, SysTable } from '@/components/common/sys-ui/SysListUi';
import { SYS_CODE_PAGE_SIZE } from '@/config/sys-constants';
import type { CicUpload, CicUploadError } from '@/api/npl/cic-api';
import PanelLoadError from '../_shared/PanelLoadError';
import { formatCount, orDash } from './cic-utils';
import { useCicUploadErrors } from './use-cic-data';
import styles from './cic-data-management.module.scss';

// Failure Details (VPA040100P04): cells of an uploaded file that could not be applied, by sheet and row.

const SHEET_LABELS: Record<CicUploadError['cicShetSeCd'], string> = {
  DEBT: 'Debt',
  CLTR: 'Collateral Asset',
};

const COLUMNS: TableColumnsType<CicUploadError> = [
  {
    title: 'Sheet, Row',
    key: 'sheetRow',
    width: 160,
    align: 'center',
    render: (_, row) => `${SHEET_LABELS[row.cicShetSeCd] ?? row.cicShetSeCd} ${row.rowNo ?? ''}`,
  },
  { title: 'Item Name', dataIndex: 'itemNm', width: 220, ellipsis: true, render: orDash },
  { title: 'Input Value', dataIndex: 'inptVl', width: 200, ellipsis: true, render: orDash },
  { title: 'Error Details', dataIndex: 'errMsg', ellipsis: true, render: orDash },
];

export default function CicFailureModal({
  upload,
  onClose,
}: {
  upload: CicUpload;
  onClose: () => void;
}) {
  const [page, setPage] = useState(1);
  const { data, error, isFetching, refetch } = useCicUploadErrors(upload.cicUpldId, {
    page,
    size: SYS_CODE_PAGE_SIZE,
  });
  const total = data?.totalElements ?? 0;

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
        <FileTypeIcon name={upload.orgnlFileNm ?? ''} size={16} />
        <span className={styles.selectedFileName}>{upload.orgnlFileNm}</span>
        {/* Rows, not cells: one row can have several errors below. */}
        <span className={styles.failureCount}>
          {formatCount(upload.failNocs)} failures out of {formatCount(upload.totNocs)}
        </span>
      </div>
      {error ? (
        <PanelLoadError error={error} onRetry={() => void refetch()} />
      ) : (
        <>
          <SysTable<CicUploadError>
            className={styles.failureTable}
            tableLayout="fixed"
            rowKey="cicUpldErrId"
            columns={COLUMNS}
            dataSource={data?.content ?? []}
            loading={isFetching}
            scroll={{ y: 380 }}
          />
          {total > SYS_CODE_PAGE_SIZE && (
            <SysPager page={page} pageSize={SYS_CODE_PAGE_SIZE} total={total} onChange={setPage} />
          )}
        </>
      )}
    </SysFormModal>
  );
}
