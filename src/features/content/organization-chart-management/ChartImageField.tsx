import { useRef, useState } from 'react';
import type { ChangeEvent, DragEvent } from 'react';
import { useTranslation } from 'react-i18next';
import { CloseCircleFilled, InboxOutlined } from '@ant-design/icons';
import TextInput from '@/components/inputs/TextInput';
import { SysButton } from '@/components/common/sys-ui/SysListUi';
import styles from './organization-chart-management.module.scss';

// One "Chart Image" row: file name, [Preview] (new window, disabled without a file) and [Upload File];
// a file can also be dropped on the row. Format / size are checked before the upload (E03).

const ACCEPT = '.png,.jpg,.jpeg,image/png,image/jpeg';

interface ChartImageFieldProps {
  /** Original name of the registered / uploaded file. */
  fileName?: string;
  hasFile: boolean;
  disabled: boolean;
  busy: boolean;
  previewing: boolean;
  ariaLabel: string;
  onFile: (file: File) => void;
  onRemove: () => void;
  onPreview: () => void;
}

export default function ChartImageField({
  fileName,
  hasFile,
  disabled,
  busy,
  previewing,
  ariaLabel,
  onFile,
  onRemove,
  onPreview,
}: ChartImageFieldProps) {
  const { t } = useTranslation();
  const inputRef = useRef<HTMLInputElement>(null);
  const [dragging, setDragging] = useState(false);
  const canUpload = !disabled && !busy;
  const dropHint = t('messages.content.orgChart.dropImage');
  const removeLabel = t('messages.content.orgChart.remove', { label: ariaLabel });

  const pick = (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (canUpload && file) onFile(file);
  };

  const drop = (event: DragEvent<HTMLDivElement>) => {
    event.preventDefault();
    setDragging(false);
    if (!canUpload) return;
    const file = event.dataTransfer.files?.[0];
    if (file) onFile(file);
  };

  return (
    <div
      className={styles.imageRow}
      data-droppable={canUpload}
      data-dragging={canUpload && dragging}
      onDragOver={(event) => {
        event.preventDefault();
        event.dataTransfer.dropEffect = canUpload ? 'copy' : 'none';
        if (canUpload) setDragging(true);
      }}
      onDragLeave={(event) => {
        if (!event.currentTarget.contains(event.relatedTarget as Node | null)) setDragging(false);
      }}
      onDrop={drop}
    >
      <TextInput
        className={styles.fileName}
        readOnly
        aria-label={ariaLabel}
        value={hasFile ? fileName || t('messages.content.attachedImage') : ''}
        placeholder={disabled ? t('messages.content.orgChart.noImage') : dropHint}
        title={disabled ? undefined : dropHint}
        prefix={!disabled && <InboxOutlined aria-hidden />}
        suffix={
          hasFile &&
          !disabled && (
            <button
              type="button"
              className={styles.remove}
              aria-label={removeLabel}
              title={removeLabel}
              disabled={busy}
              onClick={onRemove}
            >
              <CloseCircleFilled aria-hidden />
            </button>
          )
        }
      />
      <SysButton disabled={!hasFile || previewing} onClick={onPreview}>
        {t('messages.content.orgChart.preview')}
      </SysButton>
      {!disabled && (
        <>
          <SysButton disabled={busy} onClick={() => inputRef.current?.click()}>
            {t('messages.content.orgChart.upload')}
          </SysButton>
          <input
            ref={inputRef}
            type="file"
            accept={ACCEPT}
            hidden
            disabled={busy}
            onChange={pick}
          />
        </>
      )}
    </div>
  );
}
