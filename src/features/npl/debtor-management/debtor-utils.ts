import dayjs from 'dayjs';
import customParseFormat from 'dayjs/plugin/customParseFormat';
import { ALL, SYS_DATE_FORMAT } from '@/config/sys-constants';
import type { CodeSelectOption } from '@/hooks/use-common-codes';
import i18n from '@/lib/i18n';
import type {
  CurrencyAmount,
  DebtorDetail,
  DebtorSearch,
  SaveDebtorRequest,
} from '@/api/npl/npl-api';
import { formatMoney } from '../npl-management/npl-utils';
import type { DebtorFieldKey } from './debtor-fields';

dayjs.extend(customParseFormat);

// ── Codes ────────────────────────────────────────────────────────────────────

/** DBTR_TYPE_CD. */
export const INDIVIDUAL = 'P';
export const CORPORATE = 'O';

// Getters: the labels are looked up each time they are rendered, in the current language.
export const CUSTOMER_TYPES: CodeSelectOption[] = [
  {
    value: INDIVIDUAL,
    get label() {
      return i18n.t('npl.management.debtorTypes.P');
    },
  },
  {
    value: CORPORATE,
    get label() {
      return i18n.t('npl.management.debtorTypes.O');
    },
  },
];
export const BUSINESS_STATUSES: CodeSelectOption[] = [
  {
    value: 'Y',
    get label() {
      return i18n.t('npl.debtor.businessStatuses.Y');
    },
  },
  {
    value: 'N',
    get label() {
      return i18n.t('npl.debtor.businessStatuses.N');
    },
  },
];
export const DELETED = 'D';

/** UII_SE_CD: the ID types of an individual (the group also has the numbers of a company). */
export const CITIZEN_ID = 'CCCD';
export const PERSONAL_ID_TYPES: readonly string[] = [CITIZEN_ID, 'CMND', 'PSPT'];
export const DEBTOR_STATUSES: CodeSelectOption[] = [
  {
    value: 'S',
    get label() {
      return i18n.t('npl.debtor.statuses.S');
    },
  },
  {
    value: DELETED,
    get label() {
      return i18n.t('npl.debtor.statuses.D');
    },
  },
];

// ── Search ───────────────────────────────────────────────────────────────────

export interface DebtorFilter {
  /** DBTR_TYPE_CD, '' = all. */
  type: string;
  searchBy: 'dbtrCd' | 'dbtrNm' | 'cicCd';
  keyword: string;
  linkedYn: '' | 'Y' | 'N';
  institution: string;
}

export const INITIAL_FILTER: DebtorFilter = {
  type: ALL,
  searchBy: 'dbtrCd',
  keyword: '',
  linkedYn: ALL,
  institution: '',
};

/** Server limit per search type. */
export const KEYWORD_MAX: Record<DebtorFilter['searchBy'], number> = {
  dbtrCd: 10,
  dbtrNm: 200,
  cicCd: 12,
};

export function toDebtorSearch(filter: DebtorFilter): DebtorSearch {
  const keyword = filter.keyword.trim();
  const institution = filter.institution.trim();
  return {
    ...(filter.type ? { dbtrTypeCd: filter.type } : {}),
    ...(keyword ? { [filter.searchBy]: keyword } : {}),
    ...(filter.linkedYn ? { linkYn: filter.linkedYn } : {}),
    ...(institution ? { fnstNm: institution } : {}),
  };
}

// ── Display ──────────────────────────────────────────────────────────────────

/** List: CIC0001200 → CIC***1200 (design; the server masks the personal data but not this number). */
export function maskCic(value?: string): string {
  if (!value) return '-';
  if (value.includes('*') || value.length < 7) return value;
  return `${value.slice(0, 3)}***${value.slice(value.length > 7 ? -4 : -3)}`;
}

/** One text per currency. `plainVnd`: the list shows VND without its code. */
export const principalTexts = (amounts?: CurrencyAmount[], plainVnd = false): string[] =>
  (amounts ?? [])
    .filter(({ amount }) => amount != null)
    .map(({ amount, crncCd = 'VND' }) => {
      const text = formatMoney(amount, crncCd);
      return plainVnd && crncCd === 'VND' ? text : `${text} ${crncCd}`;
    });

/** `1201 Ngân hàng Mẫu`. */
export const codeWithName = (code?: string | number, name?: string) =>
  [code, name].filter(Boolean).join(' ');

// ── Form values ──────────────────────────────────────────────────────────────

/** Dates are DD-MM-YYYY, amounts plain numbers. Institution and branch are kept apart. */
export type DebtorValues = Partial<Record<DebtorFieldKey, string>>;

export interface DebtorBranch {
  fnstCd?: string | number;
  fnstNm?: string;
  fnstBrnchCd?: number;
  fnstBrnchNm?: string;
}

export const toDebtorBranch = (debtor?: DebtorDetail): DebtorBranch | null =>
  debtor?.fnstCd || debtor?.fnstBrnchCd != null
    ? {
        fnstCd: debtor.fnstCd,
        fnstNm: debtor.fnstNm,
        fnstBrnchCd: debtor.fnstBrnchCd,
        fnstBrnchNm: debtor.fnstBrnchNm,
      }
    : null;

/**
 * Stored date → DD-MM-YYYY. The API documents yyyyMMdd here while its other `*Dmy` dates are ddMMyyyy; a date of the
 * years 1900-2099 is valid in only one of the two, so both are read.
 */
function formatStoredDate(value?: string): string | undefined {
  if (!value) return undefined;
  const date = ['YYYYMMDD', 'DDMMYYYY']
    .map((format) => dayjs(value, format, true))
    .find((parsed) => parsed.isValid());
  return date ? date.format(SYS_DATE_FORMAT) : value;
}

export function toDebtorValues(debtor?: DebtorDetail): DebtorValues {
  if (!debtor) return {};
  return {
    dbtrCd: debtor.dbtrCd,
    dbtrTypeCd: debtor.dbtrTypeCd,
    dbtrNm: debtor.dbtrNm,
    dbtrEngNm: debtor.dbtrEngNm,
    crdtrDbtrCd: debtor.crdtrDbtrCd,
    cicCd: debtor.cicCd,
    uiiSeCd: debtor.uiiSeCd,
    uiiNo: debtor.uiiNo,
    uiiIssuDt: formatStoredDate(debtor.uiiIssuDmy),
    uiiIssuInstNm: debtor.uiiIssuInstNm,
    mctpvCd: debtor.mctpvCd,
    distCd: debtor.distCd,
    daddr: debtor.daddr,
    dbtrCrdntAttGrdNo: debtor.dbtrCrdntAttGrdNo,
    entSalsSttsYn: debtor.entSalsSttsYn,
    actTknCd: debtor.actTknCd,
    entShpCd: debtor.entShpCd,
    brno: debtor.brno,
    cptl: debtor.cptl == null ? undefined : String(debtor.cptl),
    telNum: debtor.telNum,
    fndDmy: formatStoredDate(debtor.fndDmy),
    empCnt: debtor.empCnt == null ? undefined : String(debtor.empCnt),
    rprNam: debtor.rprNam,
    rprIdn: debtor.rprIdn,
    rprIssDmy: formatStoredDate(debtor.rprIssDmy),
    rprIssNam: debtor.rprIssNam,
  };
}

/**
 * Form values: an ID stored for a company (tax code) must not turn up as ID No. when the type changes. The ID Type is
 * CCCD until another one is chosen.
 */
export function toDebtorFormValues(debtor?: DebtorDetail): DebtorValues {
  const stored = toDebtorValues(debtor);
  const values = {
    ...stored,
    uiiSeCd: PERSONAL_ID_TYPES.includes(stored.uiiSeCd ?? '') ? stored.uiiSeCd : CITIZEN_ID,
  };
  return values.dbtrTypeCd === CORPORATE
    ? { ...values, uiiNo: undefined, uiiIssuDt: undefined, uiiIssuInstNm: undefined }
    : values;
}

const toStoredDate = (value: string | undefined, format: string) => {
  const date = dayjs(value, SYS_DATE_FORMAT, true);
  return date.isValid() ? date.format(format) : undefined;
};
const toIsoDate = (value?: string) => toStoredDate(value, 'YYYY-MM-DD');

/** Register / edit body without the file group. The server overwrites the whole record. */
export function toSaveDebtorRequest(
  values: DebtorValues,
  branch: DebtorBranch | null,
  debtor?: DebtorDetail,
): SaveDebtorRequest {
  const trimmed = (value?: string) => value?.trim() || undefined;
  const str = (key: DebtorFieldKey) => trimmed(values[key]);
  // Items of the other customer type are not on the screen: stored ones stay while the type stays, else they go.
  const typeKept = Boolean(debtor) && debtor?.dbtrTypeCd === values.dbtrTypeCd;
  const hidden = typeKept ? toDebtorValues(debtor) : {};
  const identity = values.dbtrTypeCd === INDIVIDUAL ? values : hidden;
  const company = values.dbtrTypeCd === CORPORATE ? values : hidden;

  return {
    dbtrTypeCd: values.dbtrTypeCd ?? '',
    dbtrNm: str('dbtrNm') ?? '',
    dbtrEngNm: str('dbtrEngNm'),
    fnstCd: branch?.fnstCd ? Number(branch.fnstCd) : undefined,
    fnstBrnchCd: branch?.fnstBrnchCd,
    crdtrDbtrCd: str('crdtrDbtrCd'),
    cicCd: str('cicCd'),
    // A company has no ID Type on the screen: the stored one stays, and the server has a default for a new one.
    uiiSeCd: identity.uiiSeCd,
    uiiNo: trimmed(identity.uiiNo),
    uiiIssuDt: toIsoDate(identity.uiiIssuDt),
    uiiIssuInstNm: trimmed(identity.uiiIssuInstNm),
    mctpvCd: values.mctpvCd,
    distCd: values.distCd,
    daddr: str('daddr'),
    telNum: str('telNum') ?? '',
    dbtrCrdntAttGrdNo: values.dbtrCrdntAttGrdNo,
    entSalsSttsYn: values.entSalsSttsYn,
    actTknCd: values.actTknCd,
    entShpCd: company.entShpCd,
    brno: trimmed(company.brno),
    cptl: company.cptl ? Number(company.cptl) : undefined,
    // Dates are sent as yyyy-MM-dd to match SaveDebtorRequest in OpenAPI. The server keeps these items when they are
    // left out, so an emptied one is sent as ''.
    fndDt: toIsoDate(company.fndDmy) ?? '',
    empCnt: company.empCnt ? Number(company.empCnt) : '',
    rprNam: trimmed(company.rprNam) ?? '',
    rprIdn: trimmed(company.rprIdn) ?? '',
    rprIssDt: toIsoDate(company.rprIssDmy) ?? '',
    rprIssNam: trimmed(company.rprIssNam) ?? '',
    crncCd: debtor?.crncCd ?? 'VND',
  };
}
