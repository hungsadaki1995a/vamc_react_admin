import { useRef, useState } from 'react';
import type { DragEvent, ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { deleteDanger, download as downloadIcon, eye as eyeIcon } from '@/assets/images';
import ActionButton from '@/components/common/actions/ActionButton';
import FileTypeIcon from '@/components/common/file/FileTypeIcon';
import { fileExtension } from '@/components/common/file/file-extension';
import { SysButton } from '@/components/common/sys-ui/SysListUi';
import { useApiTask } from '@/hooks/use-api-action';
import { useNotify } from '@/hooks/use-notify';
import { openAttachment } from '@/api/common/attachment-api';
import { auctionFileName, downloadAuctionFile } from '@/api/auction/auction-api';
import type { AuctionFile, AuctionFileKind } from '@/api/auction/auction-api';
import { errorMessage } from '@/utils/system-utils';
import { AUCTION_MESSAGES } from './auction-messages';
import { FILE_LIMITS, MAX_FILE_BYTES, fileCount, keptFiles } from './file-draft';
import type { FileDraft } from './file-draft';
import { InfoSection } from './InfoTable';
import styles from './auction.module.scss';

function FileRow({
  name,
  plain,
  onPreview,
  onDownload,
  onDelete,
}: {
  name: string;
  /** Without the file type icon. */
  plain?: boolean;
  onPreview?: () => void;
  onDownload?: () => void;
  onDelete?: () => void;
}) {
  const { t } = useTranslation();
  return (
    <li className={styles.fileRow}>
      {!plain && <FileTypeIcon name={name} size={18} />}
      <span className={styles.fileName} title={name}>
        {name}
      </span>
      <span className={styles.fileActions}>
        {onDelete && (
          <button
            type="button"
            aria-label={t('auction.files.delete', { name })}
            title={t('common.delete')}
            onClick={onDelete}
          >
            <img src={deleteDanger} alt="" width={16} height={16} />
          </button>
        )}
        {onPreview && (
          <button
            type="button"
            aria-label={t('auction.files.view', { name })}
            title={t('auction.actions.view')}
            onClick={onPreview}
          >
            <img src={eyeIcon} alt="" width={16} height={16} />
          </button>
        )}
        {onDownload && (
          <button
            type="button"
            aria-label={t('auction.files.download', { name })}
            title={t('auction.actions.download')}
            onClick={onDownload}
          >
            <img src={downloadIcon} alt="" width={16} height={16} />
          </button>
        )}
      </span>
    </li>
  );
}

function useStoredFile() {
  const { toast } = useNotify();
  const download = useApiTask(downloadAuctionFile);
  const preview = useApiTask(openAttachment);
  const onError = (error: unknown) => toast.error(errorMessage(error));
  return {
    download: (file: AuctionFile) => download.mutate(file, { onError }),
    preview: (file: AuctionFile) =>
      file.previewUrl ? () => preview.mutate(file.previewUrl as string, { onError }) : undefined,
  };
}

/** Stored files, read only. */
export function AuctionFileList({ files }: { files?: AuctionFile[] }) {
  const stored = useStoredFile();
  if (!files?.length) return <>-</>;
  return (
    <ul className={styles.fileList}>
      {files.map((file) => (
        <FileRow
          key={file.fileSeq}
          name={auctionFileName(file)}
          onDownload={() => stored.download(file)}
        />
      ))}
    </ul>
  );
}

export interface AuctionFileFieldProps {
  kind: AuctionFileKind;
  /** Stored files. */
  files?: AuctionFile[];
  draft: FileDraft;
  onChange: (draft: FileDraft) => void;
}

/** File picker with its checks. A single-file kind replaces its file. */
function useFilePicker({ kind, files, draft, onChange }: AuctionFileFieldProps) {
  const { t } = useTranslation();
  const ref = useRef<HTMLInputElement>(null);
  const [error, setError] = useState<string>();
  const { extensions, max } = FILE_LIMITS[kind];
  const single = max === 1;

  const pick = (picked: File[]) => {
    if (ref.current) ref.current.value = '';
    if (!picked.length) return;
    if (
      picked.some(
        (file) => !extensions.includes(fileExtension(file.name)) || file.size > MAX_FILE_BYTES,
      )
    ) {
      setError(AUCTION_MESSAGES.invalidFiles(extensions.join(', ')));
      return;
    }
    if (picked.length + (single ? 0 : fileCount(files, draft)) > max) {
      setError(AUCTION_MESSAGES.maxFiles(max));
      return;
    }
    setError(undefined);
    onChange(
      single
        ? { added: picked, removed: (files ?? []).map((file) => file.fileSeq) }
        : { ...draft, added: [...draft.added, ...picked] },
    );
  };

  return {
    error,
    open: () => ref.current?.click(),
    dropZone: {
      onDragOver: (e: DragEvent) => e.preventDefault(),
      onDrop: (e: DragEvent) => {
        e.preventDefault();
        pick(Array.from(e.dataTransfer.files));
      },
    },
    input: (
      <input
        ref={ref}
        type="file"
        hidden
        multiple={!single}
        aria-label={t('auction.actions.uploadFile')}
        accept={extensions.map((extension) => `.${extension}`).join(',')}
        onChange={(e) => pick(Array.from(e.target.files ?? []))}
      />
    ),
  };
}

/** Stored and picked files with [Delete]. */
function DraftFileList({
  files,
  draft,
  plain,
  onChange,
}: Omit<AuctionFileFieldProps, 'kind'> & { plain?: boolean }) {
  const stored = useStoredFile();
  return (
    <ul className={styles.fileList}>
      {keptFiles(files, draft).map((file) => (
        <FileRow
          key={file.fileSeq}
          name={auctionFileName(file)}
          plain={plain}
          onPreview={stored.preview(file)}
          onDownload={() => stored.download(file)}
          onDelete={() => onChange({ ...draft, removed: [...draft.removed, file.fileSeq] })}
        />
      ))}
      {draft.added.map((file, index) => (
        <FileRow
          key={`${index}-${file.name}`}
          name={file.name}
          plain={plain}
          onDelete={() => onChange({ ...draft, added: draft.added.filter((_, i) => i !== index) })}
        />
      ))}
    </ul>
  );
}

/** File field of a table row: grey box with the files + [Attachment]; files can be dropped on it. */
export function AuctionFileField(props: AuctionFileFieldProps) {
  const { t } = useTranslation();
  const picker = useFilePicker(props);
  return (
    <>
      <div className={styles.attachment} {...picker.dropZone}>
        {picker.input}
        <div className={styles.box}>
          {fileCount(props.files, props.draft) > 0 && <DraftFileList {...props} />}
        </div>
        <ActionButton
          className={styles.lightButton}
          intent="secondary"
          appearance="outlined"
          onClick={picker.open}
        >
          {t('auction.actions.attach')}
        </ActionButton>
      </div>
      {picker.error && <div className={styles.fieldError}>{picker.error}</div>}
    </>
  );
}

function FileSection({
  title,
  total,
  action,
  error,
  children,
}: {
  title: string;
  total: number;
  action?: ReactNode;
  error?: string;
  children?: ReactNode;
}) {
  const { t } = useTranslation();
  return (
    <InfoSection
      title={
        <>
          {title} <span className={styles.total}>{t('auction.files.total', { n: total })}</span>
        </>
      }
      actions={action}
    >
      {children}
      {error && (
        <div className={styles.fieldError} role="alert">
          {error}
        </div>
      )}
    </InfoSection>
  );
}

/** "Submitted Documents | Total n" with the dashed file area, read only. */
export function AuctionFileArea({ title, files }: { title: string; files?: AuctionFile[] }) {
  const stored = useStoredFile();
  return (
    <FileSection title={title} total={files?.length ?? 0}>
      <div className={styles.fileArea}>
        <ul className={styles.fileList}>
          {files?.map((file) => (
            <FileRow
              key={file.fileSeq}
              plain
              name={auctionFileName(file)}
              onPreview={stored.preview(file)}
              onDownload={() => stored.download(file)}
            />
          ))}
        </ul>
      </div>
    </FileSection>
  );
}

/** The same area with [Upload File], [Delete] and drop. */
export function AuctionFileAreaField({
  title,
  error,
  ...props
}: AuctionFileFieldProps & { title: string; error?: string }) {
  const { t } = useTranslation();
  const picker = useFilePicker(props);
  return (
    <FileSection
      title={title}
      total={fileCount(props.files, props.draft)}
      error={picker.error ?? error}
      action={<SysButton onClick={picker.open}>{t('auction.actions.uploadFile')}</SysButton>}
    >
      {picker.input}
      <div className={styles.fileArea} {...picker.dropZone}>
        <DraftFileList {...props} plain />
      </div>
    </FileSection>
  );
}
