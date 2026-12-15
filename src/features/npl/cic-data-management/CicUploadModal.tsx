import { useRef, useState } from 'react';
import type { DragEvent } from 'react';
import dayjs from 'dayjs';
import ActionButton from '@/components/common/actions/ActionButton';
import FileTypeIcon from '@/components/common/file/FileTypeIcon';
import { SysFormModal } from '@/components/common/sys-ui/SysFormUi';
import { useAuthStore } from '@/stores/auth-store';
import type { BulkUpload } from './cic-mock-data';
import styles from './cic-data-management.module.scss';

// Upload File (VPA040100P01): one original Excel (.xlsx) received from CIC, as is. The file content is not checked
// here: the batch validates it and converts it into the Integrated Form.

const ACCEPT = '.xlsx';

interface CicUploadModalProps {
  onClose: () => void;
  /** No API yet: the file is added to the list as Not Run. */
  onRegistered: (upload: BulkUpload) => void;
}

export default function CicUploadModal({ onClose, onRegistered }: CicUploadModalProps) {
  const userId = useAuthStore((s) => s.user?.usrId);
  const inputRef = useRef<HTMLInputElement>(null);
  const [file, setFile] = useState<File | null>(null);
  const [dragging, setDragging] = useState(false);

  /** Only the first .xlsx file is taken. */
  const pick = (files: FileList | null) => {
    const next = Array.from(files ?? []).find((candidate) => candidate.name.toLowerCase().endsWith(ACCEPT));
    if (next) setFile(next);
  };

  const handleDrop = (event: DragEvent<HTMLDivElement>) => {
    event.preventDefault();
    setDragging(false);
    pick(event.dataTransfer.files);
  };

  const handleRegister = () => {
    if (!file) return;
    onRegistered({
      id: `upload-${Date.now()}`,
      uploadedAt: dayjs().toISOString(),
      fileName: file.name,
      result: 'NOT_RUN',
      uploadedBy: userId ?? '-',
    });
  };

  return (
    <SysFormModal
      open
      title="Upload File"
      heading={false}
      width={1000}
      submitText="Register"
      cancelText="Close"
      submitDisabled={!file}
      onSubmit={handleRegister}
      onCancel={onClose}
    >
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
          <span className={styles.selectedFileType}>CIC Template (.xlsx)</span>
          <ActionButton
            size="small"
            intent="quaternary"
            appearance="outlined"
            className={styles.changeFile}
            onClick={() => inputRef.current?.click()}
          >
            Change File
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
          <span className={styles.dropTitle}>Drag and drop a file or click to select</span>
          <span className={styles.dropHint}>1 Excel file (.xlsx) received from CIC</span>
        </div>
      )}
    </SysFormModal>
  );
}
