import { useState } from 'react';
import i18n from '@/lib/i18n';
import { useTranslation } from 'react-i18next';
import DOMPurify from 'dompurify';
import { download } from '@/assets/images';
import FileTypeIcon from '@/components/common/file/FileTypeIcon';
import type { ContentFile, NotificationChannel } from '@/api/contents/inquiry-api';
import LoadingSpinner from '@/components/common/loading/LoadingSpinner';
import { useNotify } from '@/hooks/use-notify';
import { useMenuPermission } from '@/hooks/use-menu-permission';
import { ApiError } from '@/lib/api/error';
import RichTextEditor from '@/features/content/_shared/RichTextEditor';
import { hasRichContent } from '../_shared/content-validation';
import {
  originalFileName,
  useDownloadContentFile,
} from '@/features/content/_shared/use-content-files';
import { SysField, SysFieldGrid, SysFormModal } from '@/components/common/sys-ui/SysFormUi';
import { formatSysDateTime } from '@/utils/system-utils';
import type { InquiryItem } from './inquiry.types';
import { useAnswerInquiry, useInquiryDetail } from './use-inquiry-detail';
import styles from './inquiry-detail-modal.module.scss';

// Direct Inquiry Management - Answer (VPA070400P01). The inquiry is read only; an answer is written once
// and cannot be edited after it is sent, so an answered inquiry opens read only with [Close].

interface InquiryDetailModalProps {
  visible: boolean;
  inquiry: InquiryItem | null;
  onClose: () => void;
}

const getChannelLabels = (): Record<string, string> => ({
  EMAIL: i18n.t('common.email'),
  ZALO: 'Zalo',
});

/** "Email, Zalo" — the channels used once answered, the ones the answer will use before; "-" when none. */
function channelText(channels?: NotificationChannel[]): string {
  const labels = (channels ?? []).map((code) => getChannelLabels()[code] ?? code);
  return labels.length > 0 ? labels.join(', ') : '-';
}

export default function InquiryDetailModal({ visible, inquiry, onClose }: InquiryDetailModalProps) {
  const { t } = useTranslation();
  const { toast } = useNotify();
  const { canWrite } = useMenuPermission();
  const pstNo = inquiry?.pstNo || inquiry?.id;
  const { data: detail, error: loadError } = useInquiryDetail(visible ? pstNo : undefined, {
    enabled: visible && Boolean(pstNo),
  });
  const answerInquiry = useAnswerInquiry();
  const downloadFile = useDownloadContentFile();

  // Draft per inquiry, so opening another inquiry starts empty.
  const [draft, setDraft] = useState<{ key?: string; text: string }>({ text: '' });
  const [error, setError] = useState<string>();
  const answerText = draft.key === pstNo ? draft.text : '';

  if (!visible || !inquiry) return null;

  // Only the detail API is shown — no list values while it loads or when it fails.
  const answered = (detail?.answerStatus || 'UNANSWERED').toUpperCase() === 'ANSWERED';
  const canAnswer = canWrite && Boolean(detail) && !answered;
  const attachments = detail?.attachments ?? [];
  const contact = [detail?.inquirerEmail, detail?.inquirerPhone].filter(Boolean).join(', ') || '-';

  const close = () => {
    setDraft({ text: '' });
    setError(undefined);
    onClose();
  };

  const handleAnswer = async () => {
    const text = answerText.trim();
    if (!hasRichContent(text)) {
      setError(t('messages.content.inquiry.answerRequired'));
      return;
    }
    if (!pstNo) return;
    try {
      // The hook refreshes the list and this detail on success.
      await answerInquiry.mutateAsync({ pstNo: String(pstNo), answer: text });
    } catch (err) {
      toast.error(ApiError.from(err).message);
      return;
    }
    toast.success(t('messages.sys.updated'));
    close();
  };

  const handleDownload = async (file: ContentFile) => {
    try {
      await downloadFile.mutateAsync(file);
    } catch (err) {
      toast.error(ApiError.from(err).message);
    }
  };

  return (
    <SysFormModal
      open
      title={t('content.directInquiryAnswer')}
      width={1200}
      onCancel={close}
      onSubmit={canAnswer ? handleAnswer : undefined}
      submitText={t('content.sendAnswer')}
      submitting={answerInquiry.isPending}
    >
      {loadError ? (
        // One call; a failure is shown here (no retry, no list values), [Close] only.
        <div className={styles.loadError} role="alert">
          {loadError.message || t('messages.api.loadFailed')}
        </div>
      ) : !detail ? (
        <LoadingSpinner spinning>
          <div className={styles.loading} />
        </LoadingSpinner>
      ) : (
        <SysFieldGrid columns={2}>
          <SysField label={t('content.inquiryType')}>{detail.categoryNm || '-'}</SysField>
          {/* Login ID of General / Full members; "-" for non-members and Temporary members. */}
          <SysField label={t('content.loginId')}>{detail.customerLoginId || '-'}</SysField>
          <SysField label={t('content.inquirer')}>{detail.inquirerNm || '-'}</SysField>
          <SysField label={t('content.emailMobile')}>{contact}</SysField>
          <SysField label={t('content.answerNotification')}>
            {channelText(detail.notificationChannels)}
          </SysField>
          <SysField label={t('common.registeredDate')}>{formatSysDateTime(detail.crtDt)}</SysField>
          <SysField label={t('content.inquiryTitle')} span="full">
            {detail.title || '-'}
          </SysField>
          {attachments.length > 0 && (
            <SysField label={t('content.attachments')} span="full">
              <ul className={styles.files}>
                {attachments.map((file) => (
                  <li key={`${file.fileUnqId}-${file.fileSeq}`} className={styles.file}>
                    <FileTypeIcon name={originalFileName(file.fileNm)} size={18} />
                    <span className={styles.fileName}>{originalFileName(file.fileNm)}</span>
                    {/* Design: bare 16px download glyph (#666699) at the end of the row, no button frame. */}
                    <button
                      type="button"
                      className={styles.download}
                      title={t('content.download')}
                      aria-label={t('content.downloadFile', {
                        name: originalFileName(file.fileNm),
                      })}
                      onClick={() => handleDownload(file)}
                    >
                      <img src={download} alt="" width={16} height={16} />
                    </button>
                  </li>
                ))}
              </ul>
            </SysField>
          )}
          <SysField label={t('content.inquiryContent')} span="full">
            <div className={styles.content}>{detail.content || ''}</div>
          </SysField>
          <SysField label={t('content.answer')} required={canAnswer} span="full" error={error}>
            {!canAnswer ? (
              <div
                className={styles.answer}
                // Sent answers are editor HTML (older ones plain text).
                // eslint-disable-next-line react/no-danger -- sanitized with DOMPurify
                dangerouslySetInnerHTML={{ __html: DOMPurify.sanitize(detail.answer || '-') }}
              />
            ) : (
              <div className={styles.answerEditor}>
                <RichTextEditor
                  validateImageUrls
                  ariaLabel={t('content.answer')}
                  placeholder={t('content.enterTheAnswer')}
                  invalid={Boolean(error)}
                  value={answerText}
                  onChange={(html) => {
                    setDraft({ key: pstNo, text: html });
                    if (error) setError(undefined);
                  }}
                />
              </div>
            )}
          </SysField>
        </SysFieldGrid>
      )}
    </SysFormModal>
  );
}
