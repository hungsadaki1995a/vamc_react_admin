import { useTranslation } from 'react-i18next';
import LoadingSpinner from '@/components/common/loading/LoadingSpinner';
import TextInput from '@/components/inputs/TextInput';
import { NOTI_CHANNEL_LABELS, getNotiRecipientLabels } from '@/api/system/notification-api';
import { ResultBadge } from '@/components/common/sys-ui/SysListUi';
import { SysField, SysFieldGrid, SysFormModal } from '@/components/common/sys-ui/SysFormUi';
import { formatSysDateTime } from '@/utils/system-utils';
import { useNotificationHistory } from './use-notification-histories';
import styles from './notification-history-management.module.scss';

// Notification Send History - Detail popup (VPA090502P01), read only.
// Frame layout: Sent At | Send Result | Channel / Service | Code | Recipient Type / Recipient /
// Failure Reason (failed only) / Title / Content. Content is stored as sent with codes, temporary passwords and
// links with tokens masked (******); the recipient address comes masked from the server.

/** Read-only value box like the frame's grey inputs. */
function ReadOnly({ value }: { value?: string | null }) {
  return <TextInput value={value || '-'} readOnly className={styles.readOnly} />;
}

export default function NotificationHistoryDetailModal({
  logId,
  onClose,
}: {
  logId: string;
  onClose: () => void;
}) {
  const { t } = useTranslation();
  const { data, isFetching, isError, error } = useNotificationHistory(logId);
  const failed = data?.sndngScsYn === 'N';

  return (
    <SysFormModal width={960} open title={t('system.notificationSendDetail')} onCancel={onClose}>
      <LoadingSpinner spinning={isFetching}>
        {isError && <p className={styles.errorText}>{error.message}</p>}
        <SysFieldGrid columns={3}>
          <SysField label={t('system.sentAt')}>
            <ReadOnly
              value={data ? formatSysDateTime(data.notiSndngDt, { withSeconds: true }) : undefined}
            />
          </SysField>
          <SysField label={t('system.sendResult')}>
            <ResultBadge value={data?.sndngScsYn} />
          </SysField>
          <SysField label={t('system.channel')}>
            <ReadOnly
              value={data ? (NOTI_CHANNEL_LABELS[data.notiMediaSe] ?? data.notiMediaSe) : undefined}
            />
          </SysField>
          <SysField label={t('system.service')}>
            <ReadOnly value={data?.notiSrvcNm} />
          </SysField>
          <SysField label={t('system.code')}>
            <ReadOnly value={data?.notiTmplCd} />
          </SysField>
          <SysField label={t('system.recipientType')}>
            <ReadOnly
              value={data?.notiRcvrSeCd ? getNotiRecipientLabels()[data.notiRcvrSeCd] : undefined}
            />
          </SysField>
          <SysField label={t('system.recipient')} span="full">
            <ReadOnly value={data?.notiRcvrAddr} />
          </SysField>
          {failed && (
            <SysField label={t('system.failureReason')} span="full">
              <div className={`${styles.valueBox} ${styles.failText}`}>{data?.failRsn || '-'}</div>
            </SysField>
          )}
          <SysField label={t('common.title')} span="full">
            <ReadOnly value={data?.notiTtl} />
          </SysField>
          <SysField label={t('common.content')} span="full">
            {/* Plain text: the stored content may be HTML from the sender. Long content scrolls. */}
            <div className={`${styles.valueBox} ${styles.contentBox}`}>{data?.notiCn || '-'}</div>
          </SysField>
        </SysFieldGrid>
      </LoadingSpinner>
    </SysFormModal>
  );
}
