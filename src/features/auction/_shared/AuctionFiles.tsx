import { useRef, useState } from 'react';
import type { DragEvent } from 'react';
import { deleteDanger, download as downloadIcon } from '@/assets/images';
import FileTypeIcon from '@/components/common/file/FileTypeIcon';
import { fileExtension } from '@/components/common/file/file-extension';
import { SysButton } from '@/components/common/sys-ui/SysListUi';
import { useApiTask } from '@/hooks/use-api-action';
import { useNotify } from '@/hooks/use-notify';
import { auctionFileName, downloadAuctionFile } from '@/api/auction/auction-api';
import type { AuctionFile, AuctionFileKind } from '@/api/auction/auction-api';
import { errorMessage } from '@/utils/system-utils';
import { AUCTION_MESSAGES } from './auction-messages';
import { FILE_LIMITS, MAX_FILE_BYTES, fileCount, keptFiles } from './file-draft';
import type { FileDraft } from './file-draft';
import styles from './auction.module.scss';

function FileRow({
  name,
  onDownload,
  onDelete,
}: {
  name: string;
  onDownload?: () => void;
  onDelete?: () => void;
}) {
  return (
    <li className={styles.fileRow}>
      <FileTypeIcon name={name} size={18} />
      <span className={styles.fileName} title={name}>
        {name}
      </span>
      {onDownload && (
        <button type="button" aria-label={`Download ${name}`} title="Download" onClick={onDownload}>
          <img src={downloadIcon} alt="" width={16} height={16} />
        </button>
      )}
      {onDelete && (
        <button type="button" aria-label={`Delete ${name}`} title="Delete" onClick={onDelete}>
          <img src={deleteDanger} alt="" width={16} height={16} />
        </button>
      )}
    </li>
  );
}

function useDownload() {
  const { toast } = useNotify();
  const download = useApiTask(downloadAuctionFile);
  return (file: AuctionFile) =>
    download.mutate(file, { onError: (error) => toast.error(errorMessage(error)) });
}

/** Stored files, read only. */
export function AuctionFileList({ files }: { files?: AuctionFile[] }) {
  const download = useDownload();
  if (!files?.length) return <>-</>;
  return (
    <ul className={styles.fileList}>
      {files.map((file) => (
        <FileRow
          key={file.fileSeq}
          name={auctionFileName(file)}
          onDownload={() => download(file)}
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

/** [Upload File] / drop area with the stored and the picked files. A single-file kind replaces its file. */
export function AuctionFileField({ kind, files, draft, onChange }: AuctionFileFieldProps) {
  const input = useRef<HTMLInputElement>(null);
  const [error, setError] = useState<string>();
  const download = useDownload();
  const { extensions, max } = FILE_LIMITS[kind];
  const single = max === 1;

  const pick = (picked: File[]) => {
    if (input.current) input.current.value = '';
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

  return (
    <div
      className={styles.files}
      onDragOver={(e) => e.preventDefault()}
      onDrop={(e: DragEvent<HTMLDivElement>) => {
        e.preventDefault();
        pick(Array.from(e.dataTransfer.files));
      }}
    >
      <input
        ref={input}
        type="file"
        hidden
        multiple={!single}
        aria-label={`Upload ${kind}`}
        accept={extensions.map((extension) => `.${extension}`).join(',')}
        onChange={(e) => pick(Array.from(e.target.files ?? []))}
      />
      <SysButton onClick={() => input.current?.click()}>Upload File</SysButton>
      {fileCount(files, draft) > 0 && (
        <ul className={styles.fileList}>
          {keptFiles(files, draft).map((file) => (
            <FileRow
              key={file.fileSeq}
              name={auctionFileName(file)}
              onDownload={() => download(file)}
              onDelete={() => onChange({ ...draft, removed: [...draft.removed, file.fileSeq] })}
            />
          ))}
          {draft.added.map((file, index) => (
            <FileRow
              key={`${index}-${file.name}`}
              name={file.name}
              onDelete={() =>
                onChange({ ...draft, added: draft.added.filter((_, i) => i !== index) })
              }
            />
          ))}
        </ul>
      )}
      {error && <div className={styles.fieldError}>{error}</div>}
    </div>
  );
}
