import type { BadgeTone } from '@/components/common/sys-ui/SysListUi';
import type { NplDetail, NplItem, NplSearch } from '@/api/npl/npl-api';
import { ALL } from '@/config/sys-constants';
import i18n from '@/lib/i18n';
import { NPL_FIELDS } from './npl-fields';
import type { NplField, NplFieldKey, NplValues } from './npl-fields';

export const NPL_TITLE = 'NPL Management';
export const NPL_BREADCRUMB = ['NPL Information Management', NPL_TITLE];

/** Register/edit and detail popups: 1200px wide, 210px label cells (design). */
export const NPL_POPUP_WIDTH = 1200;
export const NPL_LABEL_WIDTH = 210;

export const NPL_MENU = 'A04020000';
export const DEBTOR_MENU = 'A04040000';
export const COLLATERAL_MENU = 'A04030000';

// ── Codes ────────────────────────────────────────────────────────────────────

/** BND_STTS_CD. */
export const UNDER_CONTRACT = 'UC';
export const SOLD = 'SD';

/** Also the Collateral Asset Status (CLTR_AST_STTS_CD). */
export const NPL_STATUS: Record<string, string> = {
  SA: 'On Sale',
  [UNDER_CONTRACT]: 'Under Contract',
  [SOLD]: 'Sale Completed',
};

/** NPL_AST_SE_CD: labels come from the code group. */
export const VAMC_ASSET = 'V';
/** Not offered in the Asset Category filter. */
export const MEMBER_REGISTERED = 'M';

export type DisclosureStatus = 'before' | 'open' | 'suspended' | 'sold';

export const DISCLOSURE_STATUS: Record<DisclosureStatus, { label: string; tone: BadgeTone }> = {
  before: { label: 'Before Disclosure', tone: 'gray' },
  open: { label: 'In Disclosure', tone: 'blue' },
  suspended: { label: 'Disclosure Suspended', tone: 'red' },
  sold: { label: 'Sale Completed', tone: 'orange' },
};

/** EXPSR_STTS_CD. */
export const DISCLOSURE_BY_CODE: Record<string, DisclosureStatus> = {
  BF: 'before',
  ON: 'open',
  SP: 'suspended',
  SC: 'sold',
};

export const disclosureStatus = (npl: Pick<NplItem, 'expsrSttsCd'>): DisclosureStatus =>
  DISCLOSURE_BY_CODE[npl.expsrSttsCd ?? ''] ?? 'before';

// ── Search ───────────────────────────────────────────────────────────────────

/** Code filters hold one code of their group (`/api/v1/codes`); ALL = no condition. */
export interface NplFilter {
  /** EXPSR_STTS_CD. */
  disclosure: string;
  lotYn: '' | 'Y' | 'N';
  /** NPL_AST_SE_CD. */
  category: string;
  /** BND_MTRY_SE_CD. */
  term: string;
  /** BND_CLSF_GRD_CD. */
  classification: string;
  searchBy: 'bndCd' | 'bndNm' | 'dbtrCd' | 'loanCtrtNo';
  keyword: string;
  /** Creditor (institution or branch) name keyword. */
  creditor: string;
  /** Deleted NPLs only. */
  deleted: boolean;
}

export const INITIAL_FILTER: NplFilter = {
  disclosure: ALL,
  lotYn: ALL,
  category: ALL,
  term: ALL,
  classification: ALL,
  searchBy: 'bndCd',
  keyword: '',
  creditor: '',
  deleted: false,
};

export function toNplSearch(filter: NplFilter): NplSearch {
  const keyword = filter.keyword.trim();
  const creditor = filter.creditor.trim();
  return {
    ...(filter.disclosure ? { expsrSttsCds: [filter.disclosure] } : {}),
    ...(filter.lotYn ? { lotYn: filter.lotYn } : {}),
    ...(filter.category ? { nplAstSeCds: [filter.category] } : {}),
    ...(filter.term ? { bndMtrySeCds: [filter.term] } : {}),
    ...(filter.classification ? { bndClsfGrdCds: [filter.classification] } : {}),
    ...(keyword ? { [filter.searchBy]: keyword } : {}),
    ...(creditor ? { crdtrNm: creditor } : {}),
    ...(filter.deleted ? { delYn: 'Y' as const } : {}),
  };
}

// ── Display ──────────────────────────────────────────────────────────────────

/** Amount by currency: VND 7.867.610.000, USD 120,000.5. */
export function formatMoney(value: number | string | null | undefined, currency = 'VND'): string {
  if (value === undefined || value === null || value === '') return '-';
  const number = Number(value);
  if (Number.isNaN(number)) return '-';
  return currency === 'VND'
    ? number.toLocaleString('vi-VN', { maximumFractionDigits: 0 })
    : number.toLocaleString('en-US', { maximumFractionDigits: 2 });
}

/** Typed amount as a plain number: VND has no decimals, other currencies up to two. */
export function parseMoney(text: string, currency: string): string {
  if (currency === 'VND') return text.replace(/\D/g, '');
  const [whole, ...decimals] = text.replace(/[^\d.]/g, '').split('.');
  return decimals.length ? `${whole}.${decimals.join('').slice(0, 2)}` : whole;
}

export const disclosureStatusLabel = (status: DisclosureStatus) =>
  i18n.t(`npl.common.disclosureStatus.${status}`);

export const saleStatusLabel = (code?: string): string | undefined => {
  if (!code) return undefined;
  if (code === 'SA' || code === 'UC' || code === 'SD') {
    return i18n.t(`npl.common.saleStatus.${code}`);
  }
  return code;
};

/** On- + off-balance principal; prefers prnBlnc when returned directly by the server. */
export function totalPrincipal(npl: NplItem): number | undefined {
  if (npl.prnBlnc != null) return npl.prnBlnc;
  if (npl.prnBlncOn == null && npl.prnBlncOff == null) return undefined;
  return (npl.prnBlncOn ?? 0) + (npl.prnBlncOff ?? 0);
}

/** ddMMyyyy → DD-MM-YYYY. */
export const formatDmyDash = (value?: string | null): string | undefined =>
  value ? value.replace(/^(\d{2})(\d{2})(\d{4})$/, '$1-$2-$3') : undefined;

/** Employee name of the list: Nguyen Van A → N** Van A. */
export function maskName(name?: string | null): string {
  if (!name) return '-';
  if (name === 'User Application') return name;
  const [first, ...rest] = name.trim().split(/\s+/);
  return [`${first.charAt(0)}**`, ...rest].join(' ');
}

/** Detail popup text of an item, `-` when empty. */
export function displayValue(key: NplFieldKey, values: NplValues): string {
  const value = values[key];
  if (!value) return '-';
  const field: NplField = NPL_FIELDS[key];
  if (field.type !== 'amount') return value;
  return `${formatMoney(value, values.currency)} ${values.currency ?? ''}`.trim();
}

// ── Server detail → popup values ─────────────────────────────────────────────

const text = (value?: number | null) =>
  value === undefined || value === null ? undefined : String(value);

/** Code options by group (`useNplFormCodes`). */
export type NplCodes = Record<string, { value: string; label: string }[]>;

/** Detail popup values; empty items are shown as `-`. */
export function toNplValues(npl: NplDetail, codes: NplCodes = {}): NplValues {
  const label = (key: NplFieldKey, code?: string) => {
    const { group }: NplField = NPL_FIELDS[key];
    if (!code) return undefined;
    return codes[group ?? '']?.find((option) => option.value === code)?.label ?? code;
  };
  const contracts = (npl.relatedContracts ?? []).flatMap(({ srvcCtrtNo }) => srvcCtrtNo || []);
  const disclosure = disclosureStatus(npl);
  // Avoid showing contradictory "On Sale" when the NPL is still Before Disclosure.
  const nplStatus =
    disclosure === 'before' && npl.bndSttsCd === 'SA'
      ? disclosureStatusLabel('before')
      : saleStatusLabel(npl.bndSttsCd);
  return {
    nplCd: npl.bndCd,
    category: label('category', npl.nplAstSeCd),
    nplNm: npl.bndNm,
    nplEngNm: npl.bndEngNm,
    nplStatus,
    loanCtrtNo: npl.loanCtrtNo,
    assumAgrNo: npl.daaNum,
    creditExtTp: label('creditExtTp', npl.loanCtrtTypeCd),
    lendingMethod: label('lendingMethod', npl.lndMthCd),
    interestRate: text(npl.lonInrRat),
    creditTerm: label('creditTerm', npl.bndMtrySeCd),
    loanCtrtDt: formatDmyDash(npl.lonCtrDmy),
    loanDisbDt: formatDmyDash(npl.loanExcnDmy),
    assumEndDt: formatDmyDash(npl.loanMtryDmy),
    purposeIndustry: label('purposeIndustry', npl.prpIndCd),
    purposeSector: label('purposeSector', npl.prpSctCd),
    purposeDesc: npl.prpDsc,
    balanceDt: formatDmyDash(npl.blncCrtrDmy),
    currency: npl.crncCd,
    outstanding: text(npl.prnBlnc ?? totalPrincipal(npl)),
    overduePrin: text(npl.ovdPrnAmt),
    prinOverdueDt: formatDmyDash(npl.argBgngDmy),
    restructCnt: text(npl.rstCnt),
    overdueInt: text(npl.ovdIntAmt),
    intOverdueDt: formatDmyDash(npl.intOvdDmy),
    restructPrin: text(npl.rstPrnAmt),
    provision: text(npl.unsdBddbtApamt),
    restructInt: text(npl.rstIntAmt),
    internalClass: label('internalClass', npl.evaluation?.bndClsfGrdCd),
    cicClass: label('cicClass', npl.cicClsCd),
    resolutionPlan: label('resolutionPlan', npl.bndPrcsMsrsCd),
    resolutionDesc: npl.bndPrcsMsrsCn,
    disclosureStatus: disclosureStatusLabel(disclosure),
    disclosureStartDt: formatDmyDash(npl.expsrBgngDmy),
    disclosureEndDt: formatDmyDash(npl.pblntEndDmy),
    contractNo: contracts.join(', ') || undefined,
    lotNo: npl.lot?.bndLotNo ?? npl.lot?.bndLotId,
    proposedPrice: text(npl.prpDspslPrc),
    saleDt: formatDmyDash(npl.dspslCmptnDmy),
    finalPrice: text(npl.lastDspslPrc),
    fiCustomerNo: npl.cusNum,
    cicCustomerNo: npl.dbtCicCd,
  };
}

export interface CreditorValue {
  branchNm: string;
  branchCd: string;
  /** Financial institution code (FNST_CD). */
  crdtrCd?: string;
  /** System value: the registering member, or the creditor institution when staff registered the NPL. */
  memberNm?: string;
  memberCd?: string;
}

export function toCreditor(npl: NplDetail): CreditorValue | null {
  const creditor = npl.creditors?.[0];
  if (!creditor) return null;
  return {
    branchNm: [creditor.fnstNm, creditor.fnstBrnchNm].filter(Boolean).join(' - ') || '-',
    branchCd: creditor.crdtrBrnchCd || creditor.crdtrCd || '-',
    crdtrCd: creditor.crdtrCd,
    ...(npl.mbrNo
      ? { memberNm: npl.mbrNm, memberCd: npl.mbrNo }
      : { memberNm: creditor.fnstNm, memberCd: creditor.crdtrCd }),
  };
}

export const debtorType = (code?: string) =>
  code
    ? code === 'P'
      ? i18n.t('npl.common.debtorTypes.individual')
      : i18n.t('npl.common.debtorTypes.corporate')
    : '-';

/** Order of rows sorted on the screen; empty values come first. */
export const compareText = (a?: string, b?: string) => (a ?? '').localeCompare(b ?? '');
export const compareNumber = (a?: number, b?: number) => (a ?? -1) - (b ?? -1);
