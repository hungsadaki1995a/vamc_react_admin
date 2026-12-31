import { useRef } from 'react';
import { useTranslation } from 'react-i18next';
import { deleteDanger, download as downloadIcon, eye } from '@/assets/images';
import FileTypeIcon from '@/components/common/file/FileTypeIcon';
import { SysButton, SysSectionHeader } from '@/components/common/sys-ui/SysListUi';
import { useNotify } from '@/hooks/use-notify';
import { errorMessage } from '@/utils/system-utils';
import { openLocalFile, toLocalFile } from './npl-file';
import type { NplFile } from './npl-file';
import { useDownloadNplFile, useOpenNplFile } from './use-npl-popups';
import styles from './npl-popups.module.scss';

interface NplFileSectionProps {
  title: string;
  files: NplFile[];
  /** Line under the title. */
  hint?: string;
  /** Given = editable: [Upload File] and the delete icon are shown. */
  onChange?: (files: NplFile[]) => void;
}

/** "Evaluation Files | Total n" / "Related Files | Total n" with preview and download per row. */
export default function NplFileSection({ title, files, hint, onChange }: NplFileSectionProps) {
  const { t } = useTranslation();
  const { toast } = useNotify();
  const input = useRef<HTMLInputElement>(null);
  const openFile = useOpenNplFile();
  const downloadFile = useDownloadNplFile();
  const onError = (error: unknown) => toast.error(errorMessage(error));

  const preview = ({ local, saved }: NplFile) => {
    if (local) openLocalFile(local, false);
    else if (saved?.previewUrl) openFile.mutate(saved.previewUrl, { onError });
  };
  const download = ({ local, saved, name }: NplFile) => {
    if (local) openLocalFile(local, true);
    else if (saved?.downloadUrl) downloadFile.mutate({ url: saved.downloadUrl, name }, { onError });
  };

  return (
    <section className={styles.files}>
      <SysSectionHeader
        title={title}
        total={files.length}
        actions={
          onChange && (
            <>
              <input
                ref={input}
                type="file"
                multiple
                className={styles.hiddenInput}
                onChange={(event) => {
                  onChange([...files, ...Array.from(event.target.files ?? [], toLocalFile)]);
                  event.target.value = '';
                }}
              />
              <SysButton onClick={() => input.current?.click()}>
                {t('npl.common.uploadFile')}
              </SysButton>
            </>
          )
        }
      />
      {hint && <div className={styles.fileHint}>{hint}</div>}
      <ul className={styles.fileBox}>
        {files.length === 0 && <li className={styles.noFiles}>{t('messages.npl.nplNoFiles')}</li>}
        {files.map((file) => (
          <li key={file.key} className={styles.fileRow}>
            <span className={styles.fileInfo}>
              <FileTypeIcon name={file.name} size={18} />
              <span className={styles.fileName} title={file.name}>
                {file.name}
              </span>
            </span>
            <span className={styles.fileActions}>
              {onChange && (
                <button
                  type="button"
                  aria-label={t('npl.common.file.deleteAria', { name: file.name })}
                  onClick={() => onChange(files.filter((other) => other.key !== file.key))}
                >
                  <img src={deleteDanger} alt="" width={16} height={16} />
                </button>
              )}
              <span className={styles.fileDivider} />
              <button
                type="button"
                aria-label={t('npl.common.file.previewAria', { name: file.name })}
                disabled={!file.local && !file.saved?.previewUrl}
                onClick={() => preview(file)}
              >
                <img src={eye} alt="" width={16} height={16} />
              </button>
              <span className={styles.fileDivider} />
              <button
                type="button"
                aria-label={t('npl.common.file.downloadAria', { name: file.name })}
                disabled={!file.local && !file.saved?.downloadUrl}
                onClick={() => download(file)}
              >
                <img src={downloadIcon} alt="" width={16} height={16} />
              </button>
            </span>
          </li>
        ))}
      </ul>
    </section>
  );
}
