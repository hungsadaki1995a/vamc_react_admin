import { useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { aiEditSpark } from '@/assets/images';
import { fileExtension } from '@/components/common/file/file-extension';
import { SysButton } from '@/components/common/sys-ui/SysListUi';
import { useNotify } from '@/hooks/use-notify';
import styles from './npl-popups.module.scss';

// "AI OCR Auto-fill" box of the NPL and Collateral Asset Register/Edit popups.
// TODO(schema): the server has no OCR service yet. Documents are checked and attached, and the box says that the
// values have to be entered manually.

const EXTENSIONS = ['jpg', 'jpeg', 'png', 'pdf'];
const MAX_BYTES = 10 * 1024 * 1024;

interface OcrAutoFillProps {
  /** Edit mode: asks first, because recognized values replace the entered ones. */
  confirmReplace: boolean;
  /** Shown after attaching: no recognition yet, and where the document went. */
  unavailableMessage: string;
  /** Adds the documents to the form; returns an error message when they cannot be added. */
  onAttach: (files: File[]) => string | undefined | void;
}

export default function OcrAutoFill({
  confirmReplace,
  unavailableMessage,
  onAttach,
}: OcrAutoFillProps) {
  const { t } = useTranslation();
  const { dialog } = useNotify();
  const input = useRef<HTMLInputElement>(null);
  const [message, setMessage] = useState<{ error: boolean; text: string } | null>(null);

  const handleClick = () => {
    if (!confirmReplace) {
      input.current?.click();
      return;
    }
    dialog.confirm({
      content: t('messages.npl.nplOcrReplace'),
      okText: t('npl.common.attach'),
      cancelText: t('common.cancel'),
      onOk: () => input.current?.click(),
    });
  };

  const handleFiles = (files: File[]) => {
    if (files.length === 0) return;
    // Nothing is attached when one file has another format or is too large.
    if (
      files.some((file) => !EXTENSIONS.includes(fileExtension(file.name)) || file.size > MAX_BYTES)
    ) {
      setMessage({ error: true, text: t('messages.npl.nplOcrInvalidFile') });
      return;
    }
    const error = onAttach(files);
    setMessage(error ? { error: true, text: error } : { error: false, text: unavailableMessage });
  };

  return (
    <div className={styles.ocr}>
      <div className={styles.ocrBox}>
        <span className={styles.ocrIcon}>
          <img src={aiEditSpark} alt="" width={16} height={16} />
        </span>
        <div className={styles.ocrText}>
          <strong>{t('npl.common.ocr.title')}</strong>
          <span>{t('npl.common.ocr.description')}</span>
        </div>
        <input
          ref={input}
          type="file"
          multiple
          accept={EXTENSIONS.map((extension) => `.${extension}`).join(',')}
          className={styles.hiddenInput}
          onChange={(event) => {
            handleFiles(Array.from(event.target.files ?? []));
            event.target.value = '';
          }}
        />
        <SysButton onClick={handleClick}>{t('npl.common.ocr.attachDocument')}</SysButton>
      </div>
      {message && (
        <div className={message.error ? styles.ocrError : styles.ocrInfo}>{message.text}</div>
      )}
    </div>
  );
}
