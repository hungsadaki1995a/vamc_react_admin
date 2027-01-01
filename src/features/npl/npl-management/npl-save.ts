import dayjs from 'dayjs';
import customParseFormat from 'dayjs/plugin/customParseFormat';
import { API_DATE_ISO, SYS_DATE_FORMAT } from '@/config/sys-constants';
import type { NplDetail, SaveNplRequest } from '@/api/npl/npl-api';
import { toSavedFile } from '../_shared/npl-file';
import type { NplFile } from '../_shared/npl-file';
import { storedFileMap } from '../_shared/stored-files';
import type { StoredFiles } from '../_shared/stored-files';
import { NPL_FIELDS } from './npl-fields';
import type { NplFieldKey, NplValues } from './npl-fields';
import { VAMC_ASSET, formatDmyDash } from './npl-utils';
import type { CreditorValue } from './npl-utils';

dayjs.extend(customParseFormat);

// NPL Register/Edit (VPA040200P01): popup values ↔ POST /npls and PUT /npls/{bndCd}. Select items hold codes, dates
// are DD-MM-YYYY and amounts plain numbers in the popup.

export const DEFAULT_CURRENCY = 'VND';

/** Request field of each item the popup saves. The detail has the dates as `…Dmy` (ddMMyyyy) instead of `…Dt`. */
const REQUEST_FIELDS = {
  category: 'nplAstSeCd',
  nplNm: 'bndNm',
  nplEngNm: 'bndEngNm',
  loanCtrtNo: 'loanCtrtNo',
  assumAgrNo: 'daaNum',
  creditExtTp: 'loanCtrtTypeCd',
  lendingMethod: 'lndMthCd',
  interestRate: 'lonInrRat',
  creditTerm: 'crdTrmCd',
  loanCtrtDt: 'lonCtrDt',
  loanDisbDt: 'loanExcnDt',
  assumEndDt: 'loanMtryDt',
  purposeIndustry: 'prpIndCd',
  purposeSector: 'prpSctCd',
  purposeDesc: 'prpDsc',
  balanceDt: 'blncCrtrDt',
  currency: 'crncCd',
  outstanding: 'prnBlnc',
  overduePrin: 'ovdPrnAmt',
  onBookPrin: 'prnBlncOn',
  offBookPrin: 'prnBlncOff',
  prinOverdueDt: 'argBgngDt',
  restructCnt: 'rstCnt',
  overdueInt: 'ovdIntAmt',
  intOverdueDt: 'intOvdDt',
  restructPrin: 'rstPrnAmt',
  provision: 'unsdBddbtApamt',
  restructInt: 'rstIntAmt',
  penalty: 'pnlt',
  unpaidFees: 'otspyFee',
  unpaidInt: 'otspyIntAmt',
  duesTotal: 'tintPnltOtspyFee',
  appraisalAmt: 'bndEvlAmt',
  internalClass: 'bndClsfGrdCd',
  cicClass: 'cicClsCd',
  resolutionPlan: 'bndPrcsMsrsCd',
  resolutionDesc: 'bndPrcsMsrsCn',
  proposedPrice: 'prpDspslPrc',
  saleDt: 'dspslCmptnDt',
  finalPrice: 'lastDspslPrc',
  fiCustomerNo: 'cusNum',
  cicCustomerNo: 'dbtCicCd',
} as const satisfies Partial<Record<NplFieldKey, keyof SaveNplRequest>>;

type SavedKey = keyof typeof REQUEST_FIELDS;
const SAVED_KEYS = Object.keys(REQUEST_FIELDS) as SavedKey[];

/** Popup values of the stored NPL; register mode starts with VAMC Asset in VND. */
export function toFormValues(npl?: NplDetail): NplValues {
  if (!npl) return { category: VAMC_ASSET, currency: DEFAULT_CURRENCY };
  const stored = npl as unknown as Record<string, string | number | null | undefined>;
  const values: NplValues = { nplCd: npl.bndCd, lotNo: npl.lot?.bndLotNo ?? npl.lot?.bndLotId };
  for (const key of SAVED_KEYS) {
    const field = REQUEST_FIELDS[key];
    const isDate = NPL_FIELDS[key].type === 'date';
    const value =
      key === 'internalClass'
        ? npl.evaluation?.bndClsfGrdCd
        : stored[isDate ? field.replace(/Dt$/, 'Dmy') : field];
    if (value === undefined || value === null || value === '') continue;
    values[key] = isDate ? formatDmyDash(String(value)) : String(value);
  }
  // Without a CIC code the platform term is shown: Medium/Long-Term may be CIC 02 or 03, so it is not guessed.
  values.creditTerm ??= npl.bndMtrySeCd;
  values.currency ??= DEFAULT_CURRENCY;
  return values;
}

const toIsoDate = (value: string) => {
  const date = dayjs(value, SYS_DATE_FORMAT, true);
  return date.isValid() ? date.format(API_DATE_ISO) : undefined;
};

/** Platform term of the CIC codes with a fixed term; 04 is decided by the server from the loan dates. */
const PLATFORM_TERMS: Record<string, string> = { '01': 'SHTM', '02': 'LTRM', '03': 'LTRM' };

/** Both loan dates are given, in order: the server can tell the platform term without a Credit Term. */
export function hasLoanPeriod(values: NplValues): boolean {
  const from = dayjs(values.loanDisbDt ?? '', SYS_DATE_FORMAT, true);
  const to = dayjs(values.assumEndDt ?? '', SYS_DATE_FORMAT, true);
  return from.isValid() && to.isValid() && !to.isBefore(from);
}

/**
 * A CIC code goes with its platform term; an untouched platform term is sent back alone while the loan dates stay;
 * an empty Credit Term, or new loan dates under an untouched platform term, let the server take the term from the dates.
 */
function toTermFields(
  values: NplValues,
  npl?: NplDetail,
): Pick<SaveNplRequest, 'crdTrmCd' | 'bndMtrySeCd'> {
  const term = values.creditTerm?.trim() ?? '';
  if (!term) return { crdTrmCd: '', bndMtrySeCd: undefined };
  if (npl && !npl.crdTrmCd && term === npl.bndMtrySeCd) {
    const stored = toFormValues(npl);
    const datesChanged =
      values.loanDisbDt !== stored.loanDisbDt || values.assumEndDt !== stored.assumEndDt;
    return datesChanged && hasLoanPeriod(values)
      ? { crdTrmCd: '', bndMtrySeCd: undefined }
      : { crdTrmCd: undefined, bndMtrySeCd: term };
  }
  return { crdTrmCd: term, bndMtrySeCd: PLATFORM_TERMS[term] ?? npl?.bndMtrySeCd };
}

const toNumber = (value: string) => {
  const number = Number(value);
  return Number.isFinite(number) ? number : undefined;
};

/** On-book + Off-book Principal Balance; undefined when both are empty, '' when one is not a number. */
export function principalSum({ onBookPrin, offBookPrin }: NplValues): string | undefined {
  const parts = [onBookPrin, offBookPrin].flatMap((value) => value?.trim() || []);
  if (!parts.length) return undefined;
  const sum = parts.reduce((total, value) => total + Number(value), 0);
  return Number.isFinite(sum) ? String(Number(sum.toFixed(2))) : '';
}

/**
 * Outstanding Debt and Total Outstanding Principal: the server has one amount for both. It is the sum of the on-book
 * and off-book balances, and is typed only when both are empty.
 */
export const outstandingPrincipal = (values: NplValues): string | undefined =>
  principalSum(values) ?? values.outstanding;

/**
 * Register / edit body without the file groups. Empty items are left out: on Edit that clears them, except the Sale
 * Information. The two debtor numbers are always sent: left out they would be kept, '' clears them. The registering
 * member is not on the popup and is sent back as stored.
 */
export function toSaveNplRequest(
  values: NplValues,
  creditor: CreditorValue,
  npl?: NplDetail,
): SaveNplRequest {
  const body: Record<string, string | number | undefined> = {};
  for (const key of SAVED_KEYS) {
    const value = values[key]?.trim();
    if (!value) continue;
    const { type } = NPL_FIELDS[key];
    body[REQUEST_FIELDS[key]] =
      type === 'date'
        ? toIsoDate(value)
        : type === 'amount' || type === 'number'
          ? toNumber(value)
          : value;
  }
  const amount = (value?: string) => (value?.trim() ? toNumber(value.trim()) : undefined);
  return {
    ...(body as Partial<SaveNplRequest>),
    prnBlnc: amount(outstandingPrincipal(values)),
    prnBlncOn: amount(values.onBookPrin) ?? null,
    prnBlncOff: amount(values.offBookPrin) ?? null,
    pnlt: amount(values.penalty) ?? null,
    otspyFee: amount(values.unpaidFees) ?? null,
    otspyIntAmt: amount(values.unpaidInt) ?? null,
    tintPnltOtspyFee: amount(values.duesTotal) ?? null,
    bndEvlAmt: amount(values.appraisalAmt) ?? null,
    nplAstSeCd: values.category?.trim() || VAMC_ASSET,
    loanCtrtNo: values.loanCtrtNo?.trim() ?? '',
    ...toTermFields(values, npl),
    crdtrCd: creditor.crdtrCd ?? '',
    crdtrBrnchCd: Number(creditor.branchCd),
    mbrNo: npl?.mbrNo,
    cusNum: values.fiCustomerNo?.trim() ?? '',
    dbtCicCd: values.cicCustomerNo?.trim() ?? '',
  };
}

/** Server validation messages by popup item; the creditor fields go to the Creditor Information section. */
export type NplFieldErrors = Partial<Record<NplFieldKey | 'creditor', string>>;

const ITEM_OF_FIELD: Record<string, NplFieldKey> = {
  ...Object.fromEntries(SAVED_KEYS.map((key) => [REQUEST_FIELDS[key], key])),
  bndMtrySeCd: 'creditTerm',
  creditTermPresent: 'creditTerm',
};

export function toFieldErrors(validation?: Record<string, string>): NplFieldErrors {
  const errors: NplFieldErrors = {};
  for (const [field, message] of Object.entries(validation ?? {})) {
    const item =
      field === 'crdtrCd' || field === 'crdtrBrnchCd' ? 'creditor' : ITEM_OF_FIELD[field];
    if (item) errors[item] ??= message;
  }
  return errors;
}

// ── Files ────────────────────────────────────────────────────────────────────

/** Request fields holding the file groups. */
export type NplFileGroup = 'fileUnqId' | 'evlFileUnqId';
export type NplStoredFiles = StoredFiles<NplFileGroup>;

export interface NplFormFiles {
  /** Latest evaluation's group. */
  evaluation: NplFile[];
  /** The other files of the NPL. */
  related: NplFile[];
}

export function toFormFiles(npl?: NplDetail): NplFormFiles {
  return {
    evaluation: (npl?.evaluation?.files ?? []).map(toSavedFile),
    related: (npl?.files ?? []).map(toSavedFile),
  };
}

export function toStoredFiles(npl?: NplDetail): NplStoredFiles {
  const { evaluation, related } = toFormFiles(npl);
  return {
    groups: {
      fileUnqId: npl?.fileUnqId || undefined,
      evlFileUnqId: npl?.evaluation?.evlFileUnqId || undefined,
    },
    files: storedFileMap([...evaluation, ...related]),
  };
}
