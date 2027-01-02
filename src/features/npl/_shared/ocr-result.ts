import type { OcrField, OcrFields, OcrJob, OcrRow } from '@/api/common/ocr-api';

// Reading the answer of a document reading (OCR) job. No React and no form knowledge here: each form keeps its own
// small mapping next to it and uses these readers.

type Source = OcrFields | OcrRow | undefined;

function fieldOf(source: Source, name: string): OcrField | undefined {
  const field = source?.[name];
  return field && !Array.isArray(field) ? field : undefined;
}

function clean(value: unknown): string | undefined {
  if (typeof value !== 'string' && typeof value !== 'number') return undefined;
  const text = String(value).trim();
  return text || undefined;
}

/**
 * System value of a date, master code or phone number (`mapped`). Never the printed text: when the server could not
 * convert it there is nothing to put into a date, select or code field, and the name is in `review`.
 */
export function ocrSystem(source: Source, name: string): string | undefined {
  return clean(fieldOf(source, name)?.mapped);
}

/** Value used as printed; a field that carries `mapped` gives its system value. */
export function ocrText(source: Source, name: string): string | undefined {
  const field = fieldOf(source, name);
  if (!field) return undefined;
  return 'mapped' in field ? clean(field.mapped) : clean(field.value);
}

/** Text as printed on the document, whatever system value comes with it: for free text items only. */
export function ocrPrinted(source: Source, name: string): string | undefined {
  return clean(fieldOf(source, name)?.value);
}

/** Amount or other number as a plain number string (`1727000000`, `126.5`). */
export function ocrNumber(source: Source, name: string): string | undefined {
  const text = ocrText(source, name);
  return text && /^\d+(\.\d+)?$/.test(text) ? text : undefined;
}

/** Date as the NPL forms keep it: `DD-MM-YYYY`. */
export function ocrDate(source: Source, name: string): string | undefined {
  const iso = isoDate(source, name);
  return iso ? `${iso.slice(8, 10)}-${iso.slice(5, 7)}-${iso.slice(0, 4)}` : undefined;
}

/** Date as the server converts it: `yyyy-MM-dd`. */
export function isoDate(source: Source, name: string): string | undefined {
  const iso = ocrSystem(source, name);
  return iso && /^\d{4}-\d{2}-\d{2}$/.test(iso) ? iso : undefined;
}

/** A code that must be one of the allowed values (select options), else nothing. */
export function ocrCode(
  source: Source,
  name: string,
  allowed: readonly string[],
): string | undefined {
  const code = ocrText(source, name);
  return code && allowed.includes(code) ? code : undefined;
}

/** Bank and branch of `FNST_BRNCH_NM`. */
export function ocrBranch(source: Source): { bank?: string; branch?: string; name?: string } {
  const field = fieldOf(source, 'FNST_BRNCH_NM');
  return {
    bank: clean(field?.mapped),
    branch: clean(field?.mappedBranch),
    name: clean(field?.value),
  };
}

/** Items of a list (`loans`, `collaterals`). */
export function ocrRows(fields: OcrFields | undefined, list: string): OcrRow[] {
  const rows = fields?.[list];
  return Array.isArray(rows) ? rows : [];
}

/**
 * Labels of the values to check. `review` names a list item as `loans[0].LOAN_CTRT_NO`: only the item the form was
 * filled from (`row`) counts. Names without a label are not on this form and are left out.
 */
export function ocrReviewLabels(
  job: Pick<OcrJob, 'review'>,
  labels: Record<string, string>,
  list?: string,
  row = 0,
): string[] {
  const found: string[] = [];
  (job.review ?? []).forEach((entry) => {
    const item = /^(\w+)\[(\d+)\]\.(\w+)$/.exec(entry);
    if (item && (item[1] !== list || Number(item[2]) !== row)) return;
    const label = labels[item ? item[3] : entry];
    if (label && !found.includes(label)) found.push(label);
  });
  return found;
}

/** Keeps the entries that have a value: what a form merges into its state. */
export function filled<T extends object>(values: T): Partial<T> {
  return Object.fromEntries(
    Object.entries(values).filter(([, value]) => value !== undefined && value !== ''),
  ) as Partial<T>;
}
