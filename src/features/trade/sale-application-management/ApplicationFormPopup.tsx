import { useTranslation } from 'react-i18next';
import type { TFunction } from 'i18next';
import type { TableColumnsType } from 'antd';
import ActionButton from '@/components/common/actions/ActionButton';
import LoadingSpinner from '@/components/common/loading/LoadingSpinner';
import Popup from '@/components/common/popup/Popup';
import DataTable from '@/components/common/table/DataTable';
import { useCommonCodes } from '@/hooks/use-common-codes';
import { useNotify } from '@/hooks/use-notify';
import { applicationNo } from '@/api/trade/trade-api';
import type { TradeFile, TradeNpl } from '@/api/trade/trade-api';
import { errorMessage, formatAmount } from '@/utils/system-utils';
import { useOpenTradeFile } from '../_shared/use-trade-application-actions';
import { useTradeApplicationReport } from '../_shared/use-trade-applications';
import {
  deriveSaleStatus,
  formatAskingPrice,
  formatDateDash,
  maskPersonName,
} from './sale-application-utils';
import styles from './sale-application-management.module.scss';

// Application Form Popup (VPA020600P01): shows the submitted application form data from GET /reports/sale/applications/{id}
// along with any attached original / scanned files.

const nplColumns = (t: TFunction): TableColumnsType<TradeNpl> => [
  {
    title: t('trade.common.nplCode'),
    dataIndex: 'bndCd',
    width: 130,
    render: (v?: string) => v || '-',
  },
  { title: t('trade.common.nplName'), dataIndex: 'bndNm', render: (v?: string) => v || '-' },
  {
    title: t('trade.common.creditor'),
    dataIndex: 'crdtrNm',
    width: 160,
    render: (v?: string) => v || '-',
  },
  {
    title: t('trade.application.popup.loanContract'),
    dataIndex: 'loanCtrtNo',
    width: 140,
    render: (v?: string) => v || '-',
  },
  {
    title: t('trade.common.principalBalance'),
    dataIndex: 'prnBlnc',
    width: 140,
    align: 'right',
    render: (v?: number) => formatAmount(v),
  },
  {
    title: t('trade.common.appraisedValue'),
    dataIndex: 'bndEvlAmt',
    width: 140,
    align: 'right',
    render: (v?: number) => formatAmount(v),
  },
];

export interface ApplicationFormPopupProps {
  srvcAplyId: string;
  onClose: () => void;
}

export default function ApplicationFormPopup({ srvcAplyId, onClose }: ApplicationFormPopupProps) {
  const { t } = useTranslation();
  const { toast } = useNotify();
  const { data: report, isFetching, isError } = useTradeApplicationReport('sale', srvcAplyId);
  const contractKinds = useCommonCodes('CTRT_KND_CD');
  const openFile = useOpenTradeFile();

  const detail = report?.data;
  const files: TradeFile[] = detail?.files ?? [];
  const nplSummary =
    detail?.bndLotYn === 'Y' || detail?.bndLotId
      ? detail?.bndLotNm || detail?.bndLotId || '-'
      : (detail?.npls ?? [])
          .map((n) => n.bndCd)
          .filter(Boolean)
          .join(', ') ||
        detail?.bndCd ||
        '-';
  const status = detail ? deriveSaleStatus(detail) : null;
  const channelKey = detail?.aplyPathCd === 'MANL' ? 'MANL' : 'WEB';

  const handleOpenFile = (url: string) =>
    openFile.mutate(url, {
      onError: (error) => toast.error(errorMessage(error, t('messages.api.requestFailed'))),
    });

  const footer = (
    <div className={styles.popupFooter}>
      {detail && (
        <ActionButton intent="primary" appearance="outlined" onClick={() => window.print()}>
          {t('trade.common.print')}
        </ActionButton>
      )}
      <ActionButton intent="primary" appearance="outlined" onClick={onClose}>
        {t('messages.dialog.close')}
      </ActionButton>
    </div>
  );

  return (
    <Popup
      open
      width={860}
      title={
        detail
          ? `${t('trade.saleApplication.formPopupTitle')} — ${applicationNo(detail)}`
          : t('trade.saleApplication.formPopupTitle')
      }
      onCancel={onClose}
      footer={footer}
    >
      {!detail ? (
        <LoadingSpinner spinning={isFetching}>
          <div className={styles.popupLoading}>
            {isError ? t('messages.api.requestFailed') : null}
          </div>
        </LoadingSpinner>
      ) : (
        <>
          <section className={styles.popupSection}>
            <div className={styles.popupSectionTitle}>{t('trade.common.application')}</div>
            <div className={styles.infoGrid}>
              <div className={styles.cellLabel}>{t('trade.common.applicationNo')}</div>
              <div className={styles.cellValue}>{applicationNo(detail)}</div>
              <div className={styles.cellLabel}>{t('trade.common.applicationStatus')}</div>
              <div className={styles.cellValue}>
                {status
                  ? t(`trade.saleApplication.statuses.${status.key}`)
                  : detail.srvcPrcsSttsNm || '-'}
              </div>
              <div className={styles.cellLabel}>{t('trade.common.applicationChannel')}</div>
              <div className={styles.cellValue}>
                {t(`trade.saleApplication.channels.${channelKey}`)}
              </div>
              <div className={styles.cellLabel}>{t('trade.application.board.applicationDate')}</div>
              <div className={styles.cellValue}>{formatDateDash(detail.srvcAplyDmy)}</div>
              <div className={styles.cellLabel}>{t('trade.common.memberCode')}</div>
              <div className={styles.cellValue}>{detail.mbrNo || '-'}</div>
              <div className={styles.cellLabel}>{t('trade.common.applicant')}</div>
              <div className={styles.cellValue}>{maskPersonName(detail.mbrNm)}</div>
              <div className={styles.cellLabel}>{t('trade.common.nplLotCode')}</div>
              <div className={styles.cellValue}>{nplSummary}</div>
              <div className={styles.cellLabel}>{t('trade.common.askingPrice')}</div>
              <div className={styles.cellValue}>
                {formatAskingPrice(detail.prpDsplPrc, detail.crncCd)}
              </div>
              <div className={styles.cellLabel}>{t('trade.common.contractKind')}</div>
              <div className={styles.cellValue}>
                {contractKinds.find((c) => c.value === detail.ctrtKndCd)?.label ??
                  detail.ctrtKndCd ??
                  '-'}
              </div>
              <div className={styles.cellLabel}>{t('trade.saleApplication.generatedAt')}</div>
              <div className={styles.cellValue}>{report?.generatedAt || '-'}</div>
            </div>
          </section>

          {(detail.npls?.length ?? 0) > 0 && (
            <section className={styles.popupSection}>
              <div className={styles.popupSectionTitle}>{t('trade.common.npls')}</div>
              <DataTable<TradeNpl>
                rowKey={(r) => r.bndCd || r.loanCtrtNo || ''}
                columns={nplColumns(t)}
                dataSource={detail.npls}
                pagination={false}
              />
            </section>
          )}

          <section className={styles.popupSection}>
            <div className={styles.popupSectionTitle}>
              {t('trade.saleApplication.submittedFiles')}
            </div>
            {files.length === 0 ? (
              <div className={styles.emptyNotice}>{t('trade.saleApplication.noAttachedFiles')}</div>
            ) : (
              <ul className={styles.filesList}>
                {files.map((file) => (
                  <li key={`${file.fileUnqId}-${file.fileSeq}`} className={styles.fileRow}>
                    <span>{file.fileNm || file.fileUnqId}</span>
                    {file.fileSz !== undefined && (
                      <span className={styles.fileSize}>
                        {formatAmount(Math.ceil(file.fileSz / 1024))} KB
                      </span>
                    )}
                    {file.previewUrl && (
                      <button
                        type="button"
                        className={styles.linkButton}
                        onClick={() => handleOpenFile(file.previewUrl as string)}
                      >
                        {t('trade.common.preview')}
                      </button>
                    )}
                    {file.downloadUrl && (
                      <button
                        type="button"
                        className={styles.linkButton}
                        onClick={() => handleOpenFile(file.downloadUrl as string)}
                      >
                        {t('trade.common.download')}
                      </button>
                    )}
                  </li>
                ))}
              </ul>
            )}
          </section>
        </>
      )}
    </Popup>
  );
}
