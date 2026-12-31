import type { TableColumnsType } from 'antd';
import dayjs from 'dayjs';
import type { Dayjs } from 'dayjs';
import customParseFormat from 'dayjs/plugin/customParseFormat';
import type { CicRow } from '@/api/npl/cic-api';
import type { CodeLookup } from '@/api/common/common-code-api';
import type { CodeSelectOption } from '@/hooks/use-common-codes';
import { decimalText, numericError } from '../_shared/numeric-validation';
import { DEBT_SHEET, COLLATERAL_SHEET } from './cic-fields';
import type { CicColumnNode, CicField, CicSection, CicSheetConfig, CicValues } from './cic-fields';
import styles from './cic-data-management.module.scss';

dayjs.extend(customParseFormat);

export const CIC_TITLE = 'CIC Data Management';
export const CIC_BREADCRUMB = ['NPL Information Management', CIC_TITLE];

/** Register/edit and detail popups: 1200px wide, 210px label cells (design). */
export const CIC_POPUP_WIDTH = 1200;
export const CIC_LABEL_WIDTH = 210;

/** Codes per group, as returned by `useCodeGroups`. */
export type CicCodes = Record<string, CodeLookup[]>;

/** Code groups of both sheets, loaded in one call and shared by the lists and the popups. */
export const CIC_CODE_GROUPS: string[] = [
  ...new Set(
    [DEBT_SHEET, COLLATERAL_SHEET].flatMap((config) =>
      Object.values(config.fields).flatMap(({ group }) => (group ? [group] : [])),
    ),
  ),
];

/** Counts in the design's number format: 1.250. */
export function formatCount(value?: number): string {
  return value == null ? '-' : value.toLocaleString('vi-VN');
}

/** `-` for an empty value (items without value, extra columns not in CIC). */
export function orDash(value?: string | null): string {
  return value === undefined || value === null || value.trim() === '' ? '-' : value;
}

/** Shown date format; the server keeps `ddMMyyyy`. */
export const CIC_DATE_FORMAT = 'DD-MM-YYYY';
const SERVER_DATE_FORMAT = 'DDMMYYYY';

export function parseCicDate(value?: string): Dayjs | null {
  if (!value) return null;
  const parsed = dayjs(value, SERVER_DATE_FORMAT, true);
  return parsed.isValid() ? parsed : null;
}

export const toCicDate = (date: Dayjs | null): string => date?.format(SERVER_DATE_FORMAT) ?? '';

// ── Numbers ──────────────────────────────────────────────────────────────────

/** 1067.5 → 1.067,5. */
export function formatAmount(value: string): string {
  const number = Number(value);
  return Number.isNaN(number)
    ? value
    : number.toLocaleString('vi-VN', { maximumFractionDigits: 6 });
}

/** Recognize a complete pasted Vietnamese amount. Keep malformed input for the inline error. */
export function parseAmount(text: string, pasted: boolean): string {
  if (pasted && /^\d{1,3}(?:\.\d{3})+(?:,\d+)?$/.test(text)) {
    return text.replaceAll('.', '').replace(',', '.');
  }
  return decimalText(text);
}

export function cicNumberError(field: CicField, value?: string) {
  switch (field.type) {
    case 'amount':
      return numericError(value, 'decimal', 24);
    case 'decimal':
      // Rates and coordinates previously accepted signed decimals.
      return numericError(value, 'signed', field.max ?? 24);
    case 'count':
      return numericError(value, 'integer', 9);
    case 'digits':
      return numericError(value, 'digits', field.max ?? 24);
    default:
      return undefined;
  }
}

// ── Values ───────────────────────────────────────────────────────────────────

/** Field values of a row as text; labels and the other response fields are left out. */
export function toCicValues(config: CicSheetConfig, row?: CicRow): CicValues {
  if (!row) return {};
  return Object.fromEntries(
    Object.keys(config.fields)
      .filter((key) => row[key] !== undefined && row[key] !== null)
      .map((key) => [key, String(row[key])]),
  );
}

const NUMERIC = new Set<CicField['type']>(['amount', 'decimal', 'count', 'branch']);

/**
 * Request body: the shown areas only, so a changed Customer Type / Collateral Type Code drops the values of the
 * other area. Empty and server-set fields are left out.
 */
export function toCicRequest(config: CicSheetConfig, values: CicValues): CicRow {
  const request: CicRow = {};
  for (const key of visibleSections(config, values).flatMap((section) => section.fields)) {
    const value = (values[key] ?? '').trim();
    const { type } = config.fields[key];
    if (!value || type === 'readonly') continue;
    // The other institution's branch code is a number on the server too.
    request[key] = NUMERIC.has(type) || key === 'shrdFnstBrnchCd' ? Number(value) : value;
  }
  return request;
}

/** Sections of a row: the Customer Type / Collateral Type Code areas only when they apply. */
export function visibleSections(config: CicSheetConfig, values: CicValues): CicSection[] {
  return config.sections.filter((section) => !section.when || section.when(values));
}

// ── Display ──────────────────────────────────────────────────────────────────

/** `entShpCd` → `entShpNm`: the server's label of a coded field. */
const labelKey = (key: string) => key.replace(/(Cd|No)$/, 'Nm');

export function fieldOptions(field: CicField, codes: CicCodes): CodeSelectOption[] {
  if (field.options) return field.options;
  return (codes[field.group ?? ''] ?? []).map(({ cd, cdNm, cdNmLocalized }) => ({
    value: cd,
    // Currencies are shown by code.
    label: field.group === 'CRNC_CD' ? cd : (cdNmLocalized ?? cdNm),
  }));
}

/** Shown value of a list cell or detail item, `-` when empty. The list is masked by the server already. */
export function cicText(row: CicRow, key: string, field: CicField, codes: CicCodes): string {
  const raw = row[key];
  if (raw === undefined || raw === null || raw === '') return '-';
  const value = String(raw);
  switch (field.type) {
    case 'amount':
    case 'count':
      return formatAmount(value);
    case 'date':
      return parseCicDate(value)?.format(CIC_DATE_FORMAT) ?? value;
    case 'code':
    case 'option': {
      const label = fieldOptions(field, codes).find((option) => option.value === value)?.label;
      return label ?? String(row[labelKey(key)] ?? value);
    }
    case 'province':
    case 'ward':
      return String(row[labelKey(key)] ?? value);
    default:
      return value;
  }
}

/** Label of a stored code that is no longer offered (inactive), so that an edit does not show a bare code. */
export const storedLabel = (row: CicRow | undefined, key: string, value: string): string =>
  row && String(row[key] ?? '') === value ? String(row[labelKey(key)] ?? value) : value;

// ── List columns ─────────────────────────────────────────────────────────────

/** First leaf of a header group, to tell groups with the same title apart. */
const firstLeaf = (node: CicColumnNode): string =>
  typeof node === 'string' ? node : firstLeaf(node.children[0]);

/** Integrated Form column tree: header groups over the column names; the server sorts `sortFields` only. */
export function buildColumns(
  config: CicSheetConfig,
  codes: CicCodes,
  nodes: CicColumnNode[] = config.columns,
): TableColumnsType<CicRow> {
  return nodes.map((node) => {
    if (typeof node !== 'string') {
      return {
        title: node.title,
        key: `group:${node.title}:${firstLeaf(node)}`,
        onHeaderCell: () => ({ className: styles.groupHeader }),
        children: buildColumns(config, codes, node.children),
      };
    }
    const field = config.fields[node];
    return {
      title: field.label,
      key: node,
      width: field.width,
      align: 'center' as const,
      ellipsis: true,
      sorter: config.sortFields.includes(node),
      render: (_: unknown, row: CicRow) => cicText(row, node, field, codes),
    };
  });
}
