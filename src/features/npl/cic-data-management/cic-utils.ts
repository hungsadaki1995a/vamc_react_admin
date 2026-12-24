import type { TableColumnsType } from 'antd';
import dayjs from 'dayjs';
import type { Dayjs } from 'dayjs';
import customParseFormat from 'dayjs/plugin/customParseFormat';
import { CORPORATE } from './cic-fields';
import type {
  CicColumnNode,
  CicField,
  CicMask,
  CicRecord,
  CicSection,
  CicSheetConfig,
} from './cic-fields';
import styles from './cic-data-management.module.scss';

dayjs.extend(customParseFormat);

export const CIC_TITLE = 'CIC Data Management';
export const CIC_BREADCRUMB = ['NPL Information Management', CIC_TITLE];

/** Register/edit and detail popups: 1200px wide, 210px label cells (design). */
export const CIC_POPUP_WIDTH = 1200;
export const CIC_LABEL_WIDTH = 210;

/** Counts in the design's number format: 1.250. */
export function formatCount(value?: number): string {
  return value === undefined ? '-' : value.toLocaleString('vi-VN');
}

/** `-` for an empty value (items without value, extra columns not in CIC). */
export function orDash(value?: string | null): string {
  return value === undefined || value === null || value.trim() === '' ? '-' : value;
}

/** Integrated Form date format. */
export const CIC_DATE_FORMAT = 'DD-MM-YYYY';

export function parseCicDate(value?: string): Dayjs | null {
  if (!value) return null;
  const parsed = dayjs(value, CIC_DATE_FORMAT, true);
  return parsed.isValid() ? parsed : null;
}

/** Sections of a record: the Customer Type / Collateral Type Code areas only when they apply. */
export function visibleSections(
  config: CicSheetConfig,
  values: Record<string, string>,
): CicSection[] {
  return config.sections.filter((section) => !section.when || section.when(values));
}

// ── List masking (Customer Name, ID, Phone Number, Address) ───────────────────

function maskName(value: string): string {
  const words = value.trim().split(/\s+/);
  if (words.length < 2) return value;
  const [first, ...rest] = words;
  const last = rest.pop() ?? '';
  const middle = rest.map((word) => `${word.charAt(0)}***`);
  return [first, ...middle, rest.length ? last.charAt(0) : `${last.charAt(0)}***`].join(' ');
}

function maskKeep(value: string, head: number, tail: number): string {
  if (value.length <= head + tail) return value;
  return `${value.slice(0, head)}****${value.slice(value.length - tail)}`;
}

const MASKS: Record<CicMask, (value: string) => string> = {
  // CIC001200 → CIC***1200, KH005300 → KH***5300
  code: (value) => value.replace(/^([A-Za-z]*)\d*?(\d{4})$/, '$1***$2'),
  id: (value) => maskKeep(value, 4, 4),
  tax: (value) => maskKeep(value, 4, 2),
  phone: (value) => maskKeep(value, 3, 3),
  name: maskName,
  // Số 12, Ngõ 34 → Số **, Ngõ **
  address: (value) => value.replace(/\d/g, '*'),
  // Hà Nội, Ba Đình → Hà Nội, ***
  region: (value) => (value.includes(',') ? `${value.split(',')[0]}, ***` : value),
};

/** List cell value: masked, `-` when empty. Corporate names are not personal data and stay as they are. */
export function listValue(record: CicRecord, key: string, field: CicField): string {
  if (key === 'no') return String(record.no);
  const value = record.values[key];
  if (!value) return '-';
  const corporateName =
    field.mask === 'name' && key !== 'repNm' && record.values.custTp === CORPORATE;
  return field.mask && !corporateName ? MASKS[field.mask](value) : value;
}

// ── Sorting ──────────────────────────────────────────────────────────────────

/** 1.067 → 1067 (dot thousands), 105.8542 → 105.8542 (decimal). */
function toNumber(value: string): number {
  const plain = /^\d{1,3}(\.\d{3})+$/.test(value)
    ? value.replace(/\./g, '')
    : value.replace(/,/g, '');
  const number = Number(plain);
  return Number.isNaN(number) ? Number.NEGATIVE_INFINITY : number;
}

/** DD-MM-YYYY → YYYYMMDD. */
const toSortableDate = (value: string) => value.split('-').reverse().join('');

export function compareValues(
  a: string | undefined,
  b: string | undefined,
  field: CicField,
): number {
  if (!a || !b) return (a ? 1 : 0) - (b ? 1 : 0);
  if (field.type === 'number') return toNumber(a) - toNumber(b);
  if (field.type === 'date') return toSortableDate(a).localeCompare(toSortableDate(b));
  return a.localeCompare(b, 'vi');
}

// ── List columns ─────────────────────────────────────────────────────────────

/** Leaf field keys of the header tree, in column order. */
export function leafKeys(nodes: CicColumnNode[]): string[] {
  return nodes.flatMap((node) => (typeof node === 'string' ? [node] : leafKeys(node.children)));
}

/** Integrated Form column tree: header groups over the column names, every column sortable (client side). */
export function buildColumns(
  config: CicSheetConfig,
  nodes: CicColumnNode[] = config.columns,
): TableColumnsType<CicRecord> {
  return nodes.map((node) => {
    if (typeof node !== 'string') {
      return {
        title: node.title,
        key: `group:${node.title}:${leafKeys(node.children)[0]}`,
        onHeaderCell: () => ({ className: styles.groupHeader }),
        children: buildColumns(config, node.children),
      };
    }
    const field = config.fields[node];
    return {
      title: field.label,
      key: node,
      width: field.width,
      align: 'center' as const,
      ellipsis: true,
      sorter:
        node === 'no'
          ? (a: CicRecord, b: CicRecord) => a.no - b.no
          : (a: CicRecord, b: CicRecord) => compareValues(a.values[node], b.values[node], field),
      render: (_: unknown, record: CicRecord) => listValue(record, node, field),
    };
  });
}

// ── Search ───────────────────────────────────────────────────────────────────

export interface CicSearch {
  by: string;
  keyword: string;
}

/** Customer Name: exact match; the other conditions: contains (case insensitive). */
export function matchesSearch(record: CicRecord, search: CicSearch): boolean {
  const keyword = search.keyword.trim().toLowerCase();
  if (!keyword) return true;
  const value = (record.values[search.by] ?? '').toLowerCase();
  return search.by === 'custNm' ? value === keyword : value.includes(keyword);
}

/** Same key = same debt / collateral (C01 overwrite on register). */
export function sameKey(
  a: Record<string, string>,
  b: Record<string, string>,
  keyFields: string[],
): boolean {
  return keyFields.every((key) => (a[key] ?? '').trim() === (b[key] ?? '').trim());
}

// ── Excel download (local until the API exists) ──────────────────────────────

export async function downloadSheet(
  fileName: string,
  header: string[],
  rows: string[][],
): Promise<void> {
  const XLSX = await import('xlsx');
  const sheet = XLSX.utils.aoa_to_sheet([header, ...rows]);
  const book = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(book, sheet, 'Sheet1');
  XLSX.writeFile(book, `${fileName}_${dayjs().format('YYYYMMDD')}.xlsx`);
}

/** Debt / collateral list as shown (all pages of the current search, Integrated Form columns). */
export function downloadRecords(config: CicSheetConfig, records: CicRecord[]): Promise<void> {
  const keys = leafKeys(config.columns);
  return downloadSheet(
    config.sheet === 'debt' ? 'cic_debt' : 'cic_collateral_asset',
    keys.map((key) => config.fields[key].label),
    records.map((record) => keys.map((key) => listValue(record, key, config.fields[key]))),
  );
}
