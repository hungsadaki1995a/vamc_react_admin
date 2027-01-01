import { useRef, useState } from 'react';
import type { DragEvent } from 'react';
import { useTranslation } from 'react-i18next';
import ActionButton from '@/components/common/actions/ActionButton';
import FileTypeIcon from '@/components/common/file/FileTypeIcon';
import styles from './excel-file-field.module.scss';

// One Excel file of an Upload File popup: drag and drop or click, then [Change File].

const ACCEPT = '.xlsx';

interface ExcelFileFieldProps {
  file: File | null;
  /** Shown after the file name, e.g. "LOT Template (.xlsx)". */
  fileType: string;
  /** Shown in the drop zone. */
  hint: string;
  /** Blocks [Change File]. */
  disabled?: boolean;
  onPick: (file: File) => void;
}

export default function ExcelFileField({
  file,
  fileType,
  hint,
  disabled = false,
  onPick,
}: ExcelFileFieldProps) {
  const { t } = useTranslation();
  const inputRef = useRef<HTMLInputElement>(null);
  const [dragging, setDragging] = useState(false);

  /** Only the first .xlsx file is taken. */
  const pick = (files: FileList | null) => {
    const next = Array.from(files ?? []).find((candidate) =>
      candidate.name.toLowerCase().endsWith(ACCEPT),
    );
    if (next) onPick(next);
  };

  const handleDrop = (event: DragEvent<HTMLDivElement>) => {
    event.preventDefault();
    setDragging(false);
    pick(event.dataTransfer.files);
  };

  return (
    <>
      <input
        ref={inputRef}
        type="file"
        accept={ACCEPT}
        className={styles.hiddenInput}
        onChange={(event) => {
          pick(event.target.files);
          event.target.value = '';
        }}
      />
      {file ? (
        <div className={styles.selectedFile}>
          <FileTypeIcon name={file.name} size={16} />
          <span className={styles.selectedFileName}>{file.name}</span>
          <span className={styles.selectedFileType}>{fileType}</span>
          <ActionButton
            size="small"
            intent="quaternary"
            appearance="outlined"
            className={styles.changeFile}
            disabled={disabled}
            onClick={() => inputRef.current?.click()}
          >
            {t('npl.shared.file.change')}
          </ActionButton>
        </div>
      ) : (
        <div
          role="button"
          tabIndex={0}
          className={styles.dropZone}
          data-dragging={dragging || undefined}
          onClick={() => inputRef.current?.click()}
          onKeyDown={(event) => {
            if (event.key === 'Enter' || event.key === ' ') inputRef.current?.click();
          }}
          onDragOver={(event) => {
            event.preventDefault();
            setDragging(true);
          }}
          onDragLeave={() => setDragging(false)}
          onDrop={handleDrop}
        >
          <span className={styles.dropTitle}>{t('npl.shared.file.drop')}</span>
          <span className={styles.dropHint}>{hint}</span>
        </div>
      )}
    </>
  );
}
