import { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import type { TFunction } from 'i18next';
import type { TableColumnsType } from 'antd';
import { statusCheckCircleFilled, statusWarningFilled } from '@/assets/images';
import FullscreenLoading from '@/components/common/loading/FullscreenLoading';
import { SysTable } from '@/components/common/sys-ui/SysListUi';
import { SysFormModal } from '@/components/common/sys-ui/SysFormUi';
import { SYS_MESSAGES } from '@/config/sys-messages';
import { useNotify } from '@/hooks/use-notify';
import { apiErrorCode, errorMessage } from '@/utils/system-utils';
import type { NplLotUploadError } from '@/api/npl/npl-api';
import ExcelFileField from '../_shared/ExcelFileField';
import { compareText } from '../npl-management/npl-utils';
import { useUploadNplLots, useValidateNplLotUpload } from './use-npl-lots';
import styles from './npl-lot-management.module.scss';

// Upload File (VPA040500P03): registers LOTs with their NPLs from the LOT template. The file is checked as soon as
// it is selected; [Register] needs a file without errors.

/** Wrong columns, empty file, not an .xlsx file. */
const TEMPLATE_ERRORS = ['LOT012', 'EXC001', 'EXC002'];
const ROW_ERRORS = 'LOT011';

const columnsOf = (t: TFunction): TableColumnsType<NplLotUploadError> => [
  {
    title: t('npl.lot.upload.row'),
    dataIndex: 'row',
    width: 100,
    align: 'center',
    sorter: (a, b) => a.row - b.row,
  },
  {
    title: t('system.itemName'),
    dataIndex: 'header',
    width: 200,
    sorter: (a, b) => compareText(a.header, b.header),
    render: (v?: string) => v || '-',
  },
  {
    title: t('npl.lot.upload.inputValue'),
    dataIndex: 'value',
    width: 200,
    ellipsis: true,
    sorter: (a, b) => compareText(a.value, b.value),
    render: (v?: string) => v || '-',
  },
  {
    title: t('npl.lot.upload.errorDetails'),
    dataIndex: 'message',
    sorter: (a, b) => compareText(a.message, b.message),
    render: (v?: string) => v || '-',
  },
];

function ResultBanner({ error, title, text }: { error?: boolean; title: string; text: string }) {
  return (
    <div className={styles.banner} data-error={error || undefined} role="status">
      <img
        src={error ? statusWarningFilled : statusCheckCircleFilled}
        alt=""
        width={16}
        height={16}
      />
      <div>
        <strong>{title}</strong>
        <p>{text}</p>
      </div>
    </div>
  );
}

export default function LotUploadModal({ onClose }: { onClose: () => void }) {
  const { t } = useTranslation();
  const { toast } = useNotify();
  const columns = useMemo(() => columnsOf(t), [t]);
  const [file, setFile] = useState<File | null>(null);
  const check = useValidateNplLotUpload();
  const upload = useUploadNplLots();

  const result = check.data?.data;
  const rowErrors = result?.errors ?? [];
  const errorCount = result ? Math.max(result.errorCnt, rowErrors.length) : 0;
  const busy = check.isPending || upload.isPending;

  const handlePick = (next: File) => {
    setFile(next);
    check.mutate(next);
  };

  const handleRegister = async () => {
    if (!file) return;
    try {
      await upload.mutateAsync(file);
      onClose();
      toast.success(SYS_MESSAGES.registered);
    } catch (error) {
      // Something changed since the check (e.g. an NPL joined another LOT): show the rows.
      if (apiErrorCode(error) === ROW_ERRORS) check.mutate(file);
      else toast.error(errorMessage(error));
    }
  };

  const renderResult = () => {
    if (check.error) {
      return TEMPLATE_ERRORS.includes(apiErrorCode(check.error) ?? '') ? (
        <ResultBanner
          error
          title={t('npl.lot.upload.templateError')}
          text={t('messages.npl.lotTemplateError')}
        />
      ) : (
        <ResultBanner
          error
          title={t('npl.lot.upload.uploadError')}
          text={errorMessage(check.error)}
        />
      );
    }
    if (!result) return null;
    if (errorCount > 0) {
      return (
        <>
          <ResultBanner
            error
            title={t(
              errorCount === 1 ? 'npl.lot.upload.errorSingle' : 'npl.lot.upload.errorTotal',
              {
                total: errorCount,
              },
            )}
            text={t('messages.npl.lotFixErrors')}
          />
          <SysTable<NplLotUploadError>
            className={styles.errorTable}
            rowKey={(row) => `${row.row}-${row.header}-${row.message}`}
            tableLayout="fixed"
            columns={columns}
            dataSource={rowErrors}
            // 5 rows, then the table scrolls.
            scroll={rowErrors.length > 5 ? { y: 190 } : undefined}
          />
        </>
      );
    }
    return (
      <>
        <ResultBanner
          title={t('npl.lot.upload.noErrors')}
          text={`${t('npl.management.fields.lotNo')} ${result.lotCnt}\u2003NPL ${result.nplCnt}`}
        />
        <div className={styles.applyGuide}>
          <strong>{t('messages.npl.lotApplyNow')}</strong>
          <p>{t('messages.npl.lotApplyGuide')}</p>
        </div>
      </>
    );
  };

  return (
    <SysFormModal
      open
      title={t('content.uploadFile')}
      heading={false}
      width={1000}
      submitText={t('common.register')}
      cancelText={t('common.close')}
      submitting={upload.isPending}
      submitDisabled={check.isPending || !result || errorCount > 0}
      onSubmit={() => void handleRegister()}
      onCancel={onClose}
    >
      <div className={styles.upload}>
        <ExcelFileField
          file={file}
          fileType={t('npl.lot.upload.fileType')}
          hint={t('npl.lot.upload.hint')}
          disabled={busy}
          onPick={handlePick}
        />
        {renderResult()}
      </div>
      <FullscreenLoading spinning={busy} />
    </SysFormModal>
  );
}
