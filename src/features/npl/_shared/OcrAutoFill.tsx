import { useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import type { OcrDocType, OcrIdSubtype, OcrJob, OcrScreenId } from '@/api/common/ocr-api';
import { aiEditSpark } from '@/assets/images';
import { SysButton } from '@/components/common/sys-ui/SysListUi';
import AppSelect from '@/components/inputs/AppSelect';
import { useNotify } from '@/hooks/use-notify';
import {
  idSubtypeOf,
  idSubtypeOptions,
  isIdDocument,
  ocrFilesValid,
  ocrLines,
  type OcrApplied,
  type OcrDocument,
  type OcrLine,
} from './ocr-box';
import { idSides, OCR_EXTENSIONS, type OcrOutcome } from './ocr-job';
import { useOcrJob } from './use-ocr-job';
import styles from './npl-popups.module.scss';

// "AI OCR Auto-fill" box of the Register/Edit popups. The documents are attached to the record as before, then read
// by the server; the recognized values fill the form and the box lists what to check. Reading never blocks saving:
// when it fails the documents stay attached and the values are entered by hand.

const LINE_CLASS: Record<OcrLine['tone'], string> = {
  error: styles.ocrError,
  info: styles.ocrInfo,
  ok: styles.ocrOk,
  check: styles.ocrCheck,
};

/** What the lines under the box are about; the texts are built while rendering, so they follow the language. */
type OcrState =
  | { kind: 'invalidFile' }
  | { kind: 'refused'; text: string }
  | { kind: 'reading' }
  | { kind: 'ended'; outcome: OcrOutcome; applied: OcrApplied | null };

interface OcrAutoFillProps {
  /** Edit mode: asks first, because recognized values replace the entered ones. */
  confirmReplace: boolean;
  /** Shown when the documents were attached but could not be read: where they went, and to enter by hand. */
  unavailableMessage: string;
  /** Adds the documents to the form; returns an error message when they cannot be added. */
  onAttach: (files: File[]) => string | undefined | void;
  screenId: OcrScreenId;
  /** Documents this screen reads (at least one); several show a choice. */
  documents: OcrDocument[];
  /** ID type chosen in the form: preselects the kind of an ID document. */
  idType?: string | null;
  /** Fills the form from the recognized values of a finished job. */
  onValues: (job: OcrJob, docType: OcrDocType) => OcrApplied | Promise<OcrApplied>;
}

export default function OcrAutoFill({
  confirmReplace,
  unavailableMessage,
  onAttach,
  screenId,
  documents,
  idType,
  onValues,
}: OcrAutoFillProps) {
  const { t } = useTranslation();
  const { dialog } = useNotify();
  const input = useRef<HTMLInputElement>(null);
  const { busy, read } = useOcrJob();
  const [state, setState] = useState<OcrState | null>(null);
  const [pickedType, setPickedType] = useState<OcrDocType>();
  const [pickedSubtype, setPickedSubtype] = useState<OcrIdSubtype>();

  const docType =
    documents.find((document) => document.docType === pickedType)?.docType ?? documents[0].docType;
  const idDocument = isIdDocument(docType);
  const subtype = pickedSubtype ?? idSubtypeOf(idType);

  const stateLines = (): OcrLine[] => {
    if (!state) return [];
    if (state.kind === 'invalidFile')
      return [{ tone: 'error', text: t('messages.npl.nplOcrInvalidFile') }];
    if (state.kind === 'refused') return [{ tone: 'error', text: state.text }];
    if (state.kind === 'reading') return [{ tone: 'info', text: t('messages.ocr.reading') }];
    return ocrLines(state.outcome, state.applied, unavailableMessage, t);
  };

  const handleClick = () => {
    if (!confirmReplace) {
      input.current?.click();
      return;
    }
    dialog.confirm({
      content: t('messages.npl.nplOcrReplace'),
      okText: t('npl.shared.ocr.attach'),
      cancelText: t('common.cancel'),
      onOk: () => input.current?.click(),
    });
  };

  const handleFiles = async (files: File[]) => {
    if (files.length === 0) return;
    // Nothing is attached when one file has another format or is too large.
    if (!ocrFilesValid(files)) {
      setState({ kind: 'invalidFile' });
      return;
    }
    const error = onAttach(files);
    if (error) {
      setState({ kind: 'refused', text: error });
      return;
    }
    setState({ kind: 'reading' });
    const outcome = await read(
      {
        screenId,
        docType,
        docSubtype: idDocument ? subtype : undefined,
        files: idDocument ? idSides(files) : undefined,
      },
      files,
    );
    if (outcome.kind === 'cancelled') return;
    const applied = outcome.kind === 'values' ? await onValues(outcome.job, docType) : null;
    setState({ kind: 'ended', outcome, applied });
  };

  return (
    <div className={styles.ocr}>
      <div className={styles.ocrBox}>
        <span className={styles.ocrIcon}>
          <img src={aiEditSpark} alt="" width={16} height={16} />
        </span>
        <div className={styles.ocrText}>
          <strong>{t('npl.shared.ocr.title')}</strong>
          <span>{t('npl.shared.ocr.guide')}</span>
        </div>
        {documents.length > 1 && (
          <AppSelect<OcrDocType>
            className={styles.ocrSelect}
            aria-label={t('npl.shared.ocr.documentType')}
            value={docType}
            disabled={busy}
            options={documents.map((document) => ({
              value: document.docType,
              label: document.label,
            }))}
            onChange={(value) => setPickedType(value)}
          />
        )}
        {idDocument && (
          <AppSelect<OcrIdSubtype>
            className={styles.ocrSubtype}
            aria-label={t('npl.shared.ocr.idDocumentType')}
            value={subtype}
            disabled={busy}
            options={idSubtypeOptions(t)}
            onChange={(value) => setPickedSubtype(value)}
          />
        )}
        <input
          ref={input}
          type="file"
          multiple
          accept={OCR_EXTENSIONS.map((extension) => `.${extension}`).join(',')}
          className={styles.hiddenInput}
          onChange={(event) => {
            const files = Array.from(event.target.files ?? []);
            event.target.value = '';
            void handleFiles(files);
          }}
        />
        <SysButton loading={busy} onClick={handleClick}>
          {t('npl.shared.ocr.attachDocument')}
        </SysButton>
      </div>
      {stateLines().map((line) => (
        <div key={`${line.tone}:${line.text}`} className={LINE_CLASS[line.tone]}>
          {line.text}
        </div>
      ))}
    </div>
  );
}
