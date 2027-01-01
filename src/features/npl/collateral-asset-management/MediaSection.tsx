import { useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { deleteDanger } from '@/assets/images';
import Popup from '@/components/common/popup/Popup';
import { SysButton, SysSectionHeader } from '@/components/common/sys-ui/SysListUi';
import { toLocalFile } from '../_shared/npl-file';
import type { NplFile } from '../_shared/npl-file';
import { MEDIA_ACCEPT, isVideo, mainPhoto, mediaError } from './collateral-files';
import { useMediaBlob } from './use-collateral-assets';
import styles from './collateral-asset.module.scss';

// "Photos, Videos | Total n": thumbnails in one grid, click to enlarge / play. The first photo is the main one.

/** Content of a picked or stored file; stored files are loaded with the login token. */
function useMediaContent(
  { local, saved }: NplFile,
  enabled = true,
): { content?: Blob; failed: boolean } {
  const stored = useMediaBlob(
    !local && enabled ? (saved?.downloadUrl ?? saved?.previewUrl) : undefined,
  );
  return { content: enabled ? (local ?? stored.data) : undefined, failed: stored.isError };
}

/** Photo or player showing a blob; its object URL lives as long as the element. */
function BlobMedia({ content, name }: { content: Blob; name: string }) {
  const element = useRef<HTMLImageElement & HTMLVideoElement>(null);
  useEffect(() => {
    const url = URL.createObjectURL(content);
    if (element.current) element.current.src = url;
    return () => URL.revokeObjectURL(url);
  }, [content]);
  return isVideo(name) ? (
    <video ref={element} controls autoPlay />
  ) : (
    <img ref={element} alt={name} />
  );
}

function Thumbnail({ file, main, onOpen }: { file: NplFile; main: boolean; onOpen: () => void }) {
  const { t } = useTranslation();
  const video = isVideo(file.name);
  // Videos are large: loaded only when played.
  const { content } = useMediaContent(file, !video);
  return (
    <button
      type="button"
      className={styles.thumb}
      aria-label={t(video ? 'npl.collateral.media.play' : 'npl.collateral.media.enlarge', {
        name: file.name,
      })}
      onClick={onOpen}
    >
      {video && <span className={styles.play} />}
      {!video &&
        (content ? (
          <BlobMedia content={content} name={file.name} />
        ) : (
          t('npl.collateral.media.photo')
        ))}
      {main && <span className={styles.mainBadge}>{t('npl.collateral.media.main')}</span>}
    </button>
  );
}

function MediaViewer({ file, onClose }: { file: NplFile; onClose: () => void }) {
  const { t } = useTranslation();
  const { content, failed } = useMediaContent(file);
  return (
    <Popup open width={960} title={file.name} footer={null} onCancel={onClose}>
      <div className={styles.viewer}>
        {failed && t('messages.npl.cltrMediaFailed')}
        {content && <BlobMedia content={content} name={file.name} />}
      </div>
    </Popup>
  );
}

interface MediaSectionProps {
  files: NplFile[];
  /** Given = editable. */
  onChange?: (files: NplFile[]) => void;
}

export default function MediaSection({ files, onChange }: MediaSectionProps) {
  const { t } = useTranslation();
  const input = useRef<HTMLInputElement>(null);
  const [opened, setOpened] = useState<NplFile | null>(null);
  const [error, setError] = useState<ReturnType<typeof mediaError>>();
  const main = mainPhoto(files);

  const handleAdd = (added: File[]) => {
    const problem = mediaError(files, added);
    setError(problem);
    if (!problem && added.length) onChange?.([...files, ...added.map(toLocalFile)]);
  };

  return (
    <section className={styles.media}>
      <SysSectionHeader
        title={t('npl.collateral.sections.media')}
        total={files.length}
        actions={
          onChange && (
            <>
              <input
                ref={input}
                type="file"
                multiple
                accept={MEDIA_ACCEPT}
                className={styles.hiddenInput}
                onChange={(event) => {
                  handleAdd(Array.from(event.target.files ?? []));
                  event.target.value = '';
                }}
              />
              <SysButton onClick={() => input.current?.click()}>
                {t('npl.collateral.media.upload')}
              </SysButton>
            </>
          )
        }
      />
      {onChange && <div className={styles.guide}>{t('messages.npl.cltrMediaGuide')}</div>}
      <ul className={styles.mediaBox}>
        {files.length === 0 && <li className={styles.noMedia}>{t('messages.npl.nplNoFiles')}</li>}
        {files.map((file) => (
          <li key={file.key} className={styles.mediaItem}>
            <Thumbnail file={file} main={file === main} onOpen={() => setOpened(file)} />
            <div className={styles.mediaName}>
              <span title={file.name}>{file.name}</span>
              {onChange && (
                <button
                  type="button"
                  aria-label={t('npl.collateral.media.delete', { name: file.name })}
                  onClick={() => {
                    setError(undefined);
                    onChange(files.filter((other) => other.key !== file.key));
                  }}
                >
                  <img src={deleteDanger} alt="" width={16} height={16} />
                </button>
              )}
            </div>
          </li>
        ))}
      </ul>
      {error && <div className={styles.mediaError}>{t(error)}</div>}
      {opened && <MediaViewer file={opened} onClose={() => setOpened(null)} />}
    </section>
  );
}
