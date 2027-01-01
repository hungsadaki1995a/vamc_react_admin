import type { TFunction } from 'i18next';
import type { OcrDocType, OcrIdSubtype } from '@/api/common/ocr-api';
import { fileExtension } from '@/components/common/file/file-extension';
import {
  OCR_EXTENSIONS,
  OCR_MAX_BYTES,
  OCR_MAX_FILES,
  OCR_MAX_TOTAL_BYTES,
  type OcrOutcome,
} from './ocr-job';

// What the "AI OCR Auto-fill" box offers and says, shared with the member popup that has its own banner.

/** One kind of document a screen can read. */
export interface OcrDocument {
  docType: OcrDocType;
  label: string;
}

/** What filling the form did. */
export interface OcrApplied {
  /** Number of form values that were filled. */
  filled: number;
  /** Labels of the filled values the user has to check. */
  check: string[];
  /** Further remarks, e.g. that the document holds several loans. */
  notes?: string[];
}

export interface OcrLine {
  tone: 'error' | 'info' | 'ok' | 'check';
  text: string;
}

/** Kinds of ID document a reading accepts. */
export const ID_SUBTYPES: { value: OcrIdSubtype }[] = [
  { value: 'UNKN' },
  { value: 'CCCD' },
  { value: 'CMND' },
  { value: 'PSPT' },
];

/** Options of the ID document select; call it while rendering, so the labels follow the language. */
export function idSubtypeOptions(t: TFunction): { value: OcrIdSubtype; label: string }[] {
  return ID_SUBTYPES.map(({ value }) => {
    if (value === 'UNKN') return { value, label: t('npl.shared.ocr.autoDetect') };
    if (value === 'PSPT') return { value, label: t('npl.shared.ocr.passport') };
    return { value, label: value };
  });
}

export function isIdDocument(docType: OcrDocType): boolean {
  return docType === 'ID_CARD' || docType === 'LGL_RPRSV_ID_CARD';
}

/** Kind of ID document from the ID type chosen in the form; other kinds are found out by the server. */
export function idSubtypeOf(idType?: string | null): OcrIdSubtype {
  return idType === 'CCCD' || idType === 'CMND' || idType === 'PSPT' ? idType : 'UNKN';
}

/** Files of one reading: format, size of each file, number of files and total size. */
export function ocrFilesValid(files: File[]): boolean {
  return (
    files.length > 0 &&
    files.length <= OCR_MAX_FILES &&
    files.every(
      (file) => OCR_EXTENSIONS.includes(fileExtension(file.name)) && file.size <= OCR_MAX_BYTES,
    ) &&
    files.reduce((total, file) => total + file.size, 0) <= OCR_MAX_TOTAL_BYTES
  );
}

/** Lines shown under the box for the end of one reading. */
export function ocrLines(
  outcome: OcrOutcome,
  applied: OcrApplied | null,
  unavailableMessage: string,
  t: TFunction,
): OcrLine[] {
  if (outcome.kind === 'cancelled') return [];
  if (outcome.kind === 'unavailable') return [{ tone: 'info', text: unavailableMessage }];
  if (outcome.kind === 'timeout') return [{ tone: 'info', text: t('messages.ocr.timeout') }];
  if (outcome.kind === 'message')
    return [{ tone: 'error', text: outcome.text || t('messages.ocr.notUsable') }];
  if (!applied || applied.filled === 0) return [{ tone: 'info', text: t('messages.ocr.nothing') }];
  const lines: OcrLine[] = [
    { tone: 'ok', text: t('messages.ocr.filled', { total: applied.filled }) },
  ];
  (applied.notes ?? []).forEach((text) => lines.push({ tone: 'info', text }));
  if (applied.check.length > 0)
    lines.push({
      tone: 'check',
      text: t('messages.ocr.check', { fields: applied.check.join(', ') }),
    });
  return lines;
}
