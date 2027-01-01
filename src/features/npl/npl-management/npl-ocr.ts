import type { TFunction } from 'i18next';
import type { OcrFields } from '@/api/common/ocr-api';
import type { OcrDocument } from '../_shared/ocr-box';
import {
  filled,
  ocrBranch,
  ocrCode,
  ocrDate,
  ocrNumber,
  ocrRows,
  ocrText,
} from '../_shared/ocr-result';
import type { NplFieldKey, NplValues } from './npl-fields';

// NPL Register/Edit (VPA040200P01): values read from the application form (Form 04) → popup items.

export const NPL_OCR_SCREEN = 'VPA040200P01';
export const nplOcrDocuments = (t: TFunction): OcrDocument[] => [
  { docType: 'FORM_04', label: t('npl.management.ocrDocuments.FORM_04') },
];

/** Name of the list the loans of the form come in. */
export const NPL_OCR_LIST = 'loans';

/** Popup item of each recognized value; a value without an item here has no place on this popup. */
const ITEMS: Record<string, NplFieldKey> = {
  BLNC_CRTR_DMY: 'balanceDt',
  CRNC_CD: 'currency',
  PRP_DSPSL_PRC: 'proposedPrice',
  LOAN_CTRT_NO: 'loanCtrtNo',
  BND_MTRY_SE_CD: 'creditTerm',
  LOAN_CTRT_DMY: 'loanCtrtDt',
  PRN_BLNC: 'outstanding',
  PRN_BLNC_ON: 'onBookPrin',
  PRN_BLNC_OFF: 'offBookPrin',
  UNSD_BDDBT_APAMT: 'provision',
  TINT_PNLT_OTSPY_FEE: 'duesTotal',
};

/** Labels of the recognized values; the creditor is not one of the popup items. */
export const nplOcrLabels = (t: TFunction): Record<string, string> => ({
  FNST_BRNCH_NM: t('npl.management.creditor'),
  ...Object.fromEntries(
    Object.entries(ITEMS).map(([name, key]) => [name, t(`npl.management.fields.${key}`)]),
  ),
});

/**
 * Credit Term (CIC, 4 levels) of the term printed on the form (platform, 2 levels). Only Short-Term has one CIC
 * code; Medium/Long-Term may be CIC 02 or 03, so it is left to the user.
 */
const CIC_TERM_OF: Record<string, string> = { SHTM: '01' };

interface NplOcrContext {
  /** Edit mode: the key items (creditor, Loan Contract No.) are not changed. */
  editing: boolean;
  /** Currency of the popup before reading. */
  currency: string;
  /** Codes the Currency select offers. */
  currencies: readonly string[];
}

export interface NplOcrResult {
  /** Items to merge into the popup values. */
  values: NplValues;
  /** Bank and branch code of the creditor, to be looked up; not in edit mode. */
  creditor?: { bank: string; branch: string };
  /** Number of loans the document holds; the values come from the first one. */
  loans: number;
  /** Items that were read but need the user's choice. */
  undecided: NplFieldKey[];
}

export function nplOcrValues(fields: OcrFields | undefined, context: NplOcrContext): NplOcrResult {
  const loans = ocrRows(fields, NPL_OCR_LIST);
  const loan = loans[0];
  const currency = ocrCode(fields, 'CRNC_CD', context.currencies);
  // VND has no decimals
  const whole = (currency ?? context.currency) === 'VND';
  const amount = (source: typeof fields | typeof loan, name: string) => {
    const number = ocrNumber(source, name);
    return number && whole ? number.split('.')[0] : number;
  };
  const term = ocrText(loan, 'BND_MTRY_SE_CD');
  const creditTerm = term ? CIC_TERM_OF[term] : undefined;
  const { bank, branch } = ocrBranch(fields);

  return {
    values: filled<NplValues>({
      loanCtrtNo: context.editing ? undefined : ocrText(loan, 'LOAN_CTRT_NO')?.slice(0, 200),
      creditTerm,
      loanCtrtDt: ocrDate(loan, 'LOAN_CTRT_DMY'),
      balanceDt: ocrDate(fields, 'BLNC_CRTR_DMY'),
      currency,
      outstanding: amount(loan, 'PRN_BLNC'),
      onBookPrin: amount(loan, 'PRN_BLNC_ON'),
      offBookPrin: amount(loan, 'PRN_BLNC_OFF'),
      provision: amount(loan, 'UNSD_BDDBT_APAMT'),
      duesTotal: amount(loan, 'TINT_PNLT_OTSPY_FEE'),
      proposedPrice: amount(fields, 'PRP_DSPSL_PRC'),
    }),
    creditor: !context.editing && bank && branch ? { bank, branch } : undefined,
    loans: loans.length,
    undecided: term && !creditTerm ? ['creditTerm'] : [],
  };
}
