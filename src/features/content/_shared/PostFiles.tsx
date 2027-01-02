import { useRef, useState } from 'react';
import type { DragEvent } from 'react';
import { useTranslation } from 'react-i18next';
import { DeleteOutlined } from '@ant-design/icons';
import { deleteDanger, download as downloadIcon, filePlusFilled } from '@/assets/images';
import FileTypeIcon from '@/components/common/file/FileTypeIcon';
import ActionButton from '@/components/common/actions/ActionButton';
import TextInput from '@/components/inputs/TextInput';
import { useNotify } from '@/hooks/use-notify';
import type { ContentFile, FileBoard } from '@/api/contents/post-api';
import { SysButton } from '@/components/common/sys-ui/SysListUi';
import { errorMessage } from '@/utils/system-utils';
import styles from '@/components/common/sys-ui/system-page.module.scss';
import {
  originalFileName,
  useAttachmentPreview,
  useContentFileGroup,
  useDownloadContentFile,
  useLocalFileUrl,
} from './use-content-files';
import postStyles from './post.module.scss';
import { isValidContentFile } from './content-validation';

// File inputs of the content popups. Picked files stay in the popup (nothing is uploaded or deleted here);
// the popup sends them with `useCommitPostFiles` when [Register] / [Edit] is clicked.

/** Design: max 5 files, 10MB each (E03 / E04). */
const MAX_FILES = 5;
const MAX_FILE_BYTES = 10 * 1024 * 1024;
const ALLOWED_EXTENSIONS = [
  'pdf',
  'png',
  'jpg',
  'jpeg',
  'mp3',
  'mp4',
  'webm',
  'doc',
  'docx',
  'xlsx',
  'zip',
];
const IMAGE_EXTENSIONS = ['png', 'jpg', 'jpeg'];

/** Saves a picked (not yet uploaded) file from the browser memory. */
function downloadLocalFile(file: File) {
  const url = window.URL.createObjectURL(file);
  const link = document.createElement('a');
  link.href = url;
  link.download = file.name;
  document.body.appendChild(link);
  link.click();
  link.remove();
  window.URL.revokeObjectURL(url);
}

interface AttachmentSectionProps {
  singleFilePick?: boolean;
  /** Saved attachments of the post that are still kept. */
  files: ContentFile[];
  /** Picked files waiting for [Register] / [Edit]. */
  pending: File[];
  disabled?: boolean;
  /** A saved file was removed (deleted on submit). */
  onRemoveSaved: (file: ContentFile) => void;
  onPendingChange: (files: File[]) => void;
}

/**
 * "Attachments  Total n  [Upload File]" block under the popup grid: drop area with a guide text,
 * one row per file with [delete] and [download] icons (E03 / E04 below the area). Saved files are listed first,
 * then the picked ones (a picked file downloads from the browser memory until the post is saved).
 */
export function AttachmentSection({
  singleFilePick,
  files,
  pending,
  disabled,
  onRemoveSaved,
  onPendingChange,
}: AttachmentSectionProps) {
  const { t } = useTranslation();
  const { toast } = useNotify();
  const input = useRef<HTMLInputElement>(null);
  const [dragging, setDragging] = useState(false);
  const [error, setError] = useState<string>();
  const downloadFile = useDownloadContentFile();
  const total = files.length + pending.length;

  const handlePick = (picked: File[]) => {
    if (input.current) input.current.value = '';
    if (picked.length === 0 || disabled) return;
    // Checked in the design order: extension > size > count.
    if (picked.some((file) => !isValidContentFile(file, ALLOWED_EXTENSIONS, MAX_FILE_BYTES))) {
      setError(
        t('messages.content.post.invalidFiles', { extensions: ALLOWED_EXTENSIONS.join(', ') }),
      );
      return;
    }
    if (total + picked.length > MAX_FILES) {
      setError(t('messages.content.post.maxFiles', { max: MAX_FILES }));
      return;
    }
    if (singleFilePick && picked.length > 1) {
      setError(t('messages.content.post.singleFilePick'));
      return;
    }
    setError(undefined);
    onPendingChange([...pending, ...picked]);
  };

  const handleDownload = async (file: ContentFile) => {
    try {
      await downloadFile.mutateAsync(file);
    } catch (e) {
      toast.error(errorMessage(e));
    }
  };

  const handleDrop = (e: DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setDragging(false);
    handlePick(Array.from(e.dataTransfer.files));
  };

  /** One file row of the design (3838:65583): 18px type icon + name … [delete] | [download]. */
  const fileRow = (key: string, name: string, onDelete: () => void, onDownload: () => void) => (
    <li key={key} className={postStyles.fileRow}>
      <span className={postStyles.fileInfo}>
        <FileTypeIcon name={name} size={18} />
        <span className={postStyles.fileName} title={name}>
          {name}
        </span>
      </span>
      <span className={postStyles.fileActions}>
        {!disabled && (
          <>
            <button
              type="button"
              className={postStyles.fileAction}
              title={t('common.delete')}
              aria-label={t('content.deleteFile', { name })}
              onClick={onDelete}
            >
              <img src={deleteDanger} alt="" width={16} height={16} />
            </button>
            <span className={postStyles.fileDivider} />
          </>
        )}
        <button
          type="button"
          className={postStyles.fileAction}
          title={t('content.download')}
          aria-label={t('content.downloadFile', { name })}
          onClick={onDownload}
        >
          <img src={downloadIcon} alt="" width={16} height={16} />
        </button>
      </span>
    </li>
  );

  return (
    <section className={postStyles.attachments}>
      <div className={postStyles.attachmentsHeader}>
        <span className={postStyles.attachmentsTitle}>{t('content.attachments')}</span>
        <span className={postStyles.attachmentsTotal}>
          {t('common.total')} {total}
        </span>
        <input
          ref={input}
          type="file"
          multiple={!singleFilePick}
          hidden
          accept={ALLOWED_EXTENSIONS.map((ext) => `.${ext}`).join(',')}
          onChange={(e) => handlePick(Array.from(e.target.files ?? []))}
        />
        <SysButton
          className={`${postStyles.attachmentsUpload} ${postStyles.uploadButton}`}
          disabled={disabled}
          onClick={() => input.current?.click()}
        >
          {t('content.uploadFile')}
        </SysButton>
      </div>
      <div
        className={postStyles.dropArea}
        data-dragging={dragging || undefined}
        data-error={error ? true : undefined}
        onDragOver={(e) => {
          e.preventDefault();
          if (!disabled) setDragging(true);
        }}
        onDragLeave={() => setDragging(false)}
        onDrop={handleDrop}
      >
        {total === 0 ? (
          <div className={postStyles.dropGuide}>
            <img
              src={filePlusFilled}
              alt=""
              width={36}
              height={36}
              className={postStyles.dropIcon}
            />
            <span>{t('messages.content.post.dropGuide')}</span>
          </div>
        ) : (
          <ul className={postStyles.fileList}>
            {files.map((file) =>
              fileRow(
                `saved-${file.fileSeq}`,
                originalFileName(file.fileNm),
                () => onRemoveSaved(file),
                () => handleDownload(file),
              ),
            )}
            {/* Picked files download from the browser memory until the post is saved. */}
            {pending.map((file, index) =>
              fileRow(
                `pending-${index}-${file.name}`,
                file.name,
                () => onPendingChange(pending.filter((_, i) => i !== index)),
                () => downloadLocalFile(file),
              ),
            )}
          </ul>
        )}
      </div>
      {error && <div className={postStyles.attachmentsError}>{error}</div>}
    </section>
  );
}

interface ThumbnailFieldProps {
  board: FileBoard;
  /** Saved thumbnail group. */
  fileUnqId?: string;
  /** Picked image waiting for [Register] / [Edit]. */
  pending?: File;
  disabled?: boolean;
  onPick: (file: File) => void;
}

/** Design thumbnail row: read-only file name + [Upload File] and the 16:9 guide text (png / jpg / jpeg, 10MB). */
export function ThumbnailField({
  board,
  fileUnqId,
  pending,
  disabled,
  onPick,
}: ThumbnailFieldProps) {
  const { t } = useTranslation();
  const input = useRef<HTMLInputElement>(null);
  const [error, setError] = useState<string>();
  // Name of the saved image (GET of the group only — nothing is uploaded here).
  const { data: group } = useContentFileGroup(board, pending ? undefined : fileUnqId);
  const savedName = group?.files[0]
    ? originalFileName(group.files[0].fileNm)
    : fileUnqId
      ? t('content.imageRegistered')
      : '';
  const name = pending?.name ?? savedName;

  const handlePick = (file?: File) => {
    if (input.current) input.current.value = '';
    if (!file) return;
    if (!isValidContentFile(file, IMAGE_EXTENSIONS, MAX_FILE_BYTES)) {
      setError(
        t('messages.content.post.invalidFiles', { extensions: IMAGE_EXTENSIONS.join(', ') }),
      );
      return;
    }
    setError(undefined);
    onPick(file);
  };

  return (
    <div className={postStyles.thumbnail}>
      <div className={postStyles.thumbnailRow}>
        <TextInput
          readOnly
          placeholder={t('content.registerAnImage')}
          value={name}
          className={postStyles.thumbnailName}
        />
        <input
          ref={input}
          type="file"
          accept={IMAGE_EXTENSIONS.map((ext) => `.${ext}`).join(',')}
          hidden
          onChange={(e) => handlePick(e.target.files?.[0])}
        />
        <SysButton
          className={postStyles.uploadButton}
          disabled={disabled}
          onClick={() => input.current?.click()}
        >
          {t('content.uploadFile')}
        </SysButton>
      </div>
      {error ? (
        <div className={postStyles.thumbnailError}>{error}</div>
      ) : (
        <div className={postStyles.thumbnailHint}>{t('messages.content.post.thumbnailHint')}</div>
      )}
    </div>
  );
}

interface ImageFieldProps {
  /** Saved image group. */
  fileUnqId?: string;
  /** Picked image waiting for [Register] / [Edit]. */
  pending?: File;
  disabled?: boolean;
  onPick: (file: File) => void;
  /** Clears the picked image, or the saved one when nothing is picked. */
  onRemove: () => void;
}

/** "Attach image" row with a preview (thumbnail, portrait, logo, banner image). */
export function ImageField({ fileUnqId, pending, disabled, onPick, onRemove }: ImageFieldProps) {
  const { t } = useTranslation();
  const input = useRef<HTMLInputElement>(null);
  // Saved image: loaded with the bearer token as a blob URL; picked image: a local object URL.
  const savedPreview = useAttachmentPreview(pending ? undefined : fileUnqId);
  const localPreview = useLocalFileUrl(pending);
  const preview = pending ? localPreview : savedPreview;
  const hasImage = !!pending || !!fileUnqId;

  const handlePick = (picked: FileList | null) => {
    const file = picked?.[0];
    if (input.current) input.current.value = '';
    if (file) onPick(file);
  };

  return (
    <div className={styles.stack}>
      <div className={styles.inline}>
        <input
          ref={input}
          type="file"
          accept="image/*"
          hidden
          onChange={(e) => handlePick(e.target.files)}
        />
        <ActionButton size="small" disabled={disabled} onClick={() => input.current?.click()}>
          {t('content.attachImage')}
        </ActionButton>
        {hasImage && !disabled && (
          <a className={styles.textDanger} onClick={onRemove}>
            <DeleteOutlined /> {t('content.remove')}
          </a>
        )}
        {!hasImage && (
          <span className={styles.textMuted}>{t('messages.content.post.noImage')}</span>
        )}
      </div>
      {preview && <img src={preview} alt="" className={styles.imagePreview} />}
    </div>
  );
}
