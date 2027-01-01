import type { TFunction } from 'i18next';
import type { OcrDocType, OcrFields } from '@/api/common/ocr-api';
import type { OcrDocument } from '../_shared/ocr-box';
import { filled, ocrCode, ocrDate, ocrNumber, ocrSystem, ocrText } from '../_shared/ocr-result';
import { DEBTOR_FIELDS } from './debtor-fields';
import type { DebtorField, DebtorFieldKey } from './debtor-fields';
import { CORPORATE, INDIVIDUAL, PERSONAL_ID_TYPES } from './debtor-utils';
import type { DebtorValues } from './debtor-utils';

// Debtor Register/Edit (VPA040400P01): values read from a business registration certificate, the ID document of
// an individual debtor or the ID document of a company's legal representative → popup items.

export const DEBTOR_OCR_SCREEN = 'VPA040400P01';
const DOCUMENTS = ['ID_CARD', 'BUSINESS_REGISTRATION', 'LGL_RPRSV_ID_CARD'] as const;
export const debtorOcrDocuments = (t: TFunction): OcrDocument[] =>
  DOCUMENTS.map((docType) => ({ docType, label: t(`npl.debtor.ocrDocuments.${docType}`) }));

/** Popup item of each recognized value; a value without an item here has no place on this popup. */
const ITEMS: Record<string, DebtorFieldKey> = {
  DBTR_NM: 'dbtrNm',
  DBTR_ENG_NM: 'dbtrEngNm',
  UII_SE_CD: 'uiiSeCd',
  UII_NO: 'uiiNo',
  UII_ISSU_DMY: 'uiiIssuDt',
  UII_ISSU_INST_NM: 'uiiIssuInstNm',
  DBTR_TELNO: 'telNum',
  MCTPV_CD: 'mctpvCd',
  DIST_CD: 'distCd',
  DBTR_DADDR: 'daddr',
  ENT_SHP_CD: 'entShpCd',
  BRNO: 'brno',
  FNDN_DMY: 'fndDmy',
  CPTL: 'cptl',
  LGL_RPRSV_NM: 'rprNam',
  LGL_RPRSV_UII_NO: 'rprIdn',
  LGL_RPRSV_UII_ISSU_DMY: 'rprIssDmy',
  LGL_RPRSV_UII_ISSU_INST_NM: 'rprIssNam',
};

export const debtorOcrLabels = (t: TFunction): Record<string, string> =>
  Object.fromEntries(
    Object.entries(ITEMS).map(([name, key]) => [name, t(`npl.debtor.fields.${key}`)]),
  );

/** Customer type a document belongs to: its items are only on the popup of that type. */
const TYPE_OF: Partial<Record<OcrDocType, string>> = {
  ID_CARD: INDIVIDUAL,
  BUSINESS_REGISTRATION: CORPORATE,
  LGL_RPRSV_ID_CARD: CORPORATE,
};

interface DebtorOcrContext {
  docType: OcrDocType;
  /** Customer Type of the popup before reading. */
  type?: string;
  /** Province of the popup before reading. */
  province?: string;
  /** Codes the Enterprise Type select offers. */
  enterpriseTypes: readonly string[];
}

export interface DebtorOcrResult {
  /** Items to merge into the popup values. */
  values: DebtorValues;
  /** Items that were read but need the user's choice. */
  undecided: DebtorFieldKey[];
}

export function debtorOcrValues(
  fields: OcrFields | undefined,
  context: DebtorOcrContext,
): DebtorOcrResult {
  const text = (name: string) => {
    const { max }: DebtorField = DEBTOR_FIELDS[ITEMS[name]];
    return ocrText(fields, name)?.slice(0, max);
  };
  const province = ocrSystem(fields, 'MCTPV_CD');
  const values = filled<DebtorValues>({
    dbtrNm: text('DBTR_NM'),
    dbtrEngNm: text('DBTR_ENG_NM'),
    uiiSeCd: ocrCode(fields, 'UII_SE_CD', PERSONAL_ID_TYPES),
    uiiNo: text('UII_NO'),
    uiiIssuDt: ocrDate(fields, 'UII_ISSU_DMY'),
    uiiIssuInstNm: text('UII_ISSU_INST_NM'),
    telNum: ocrSystem(fields, 'DBTR_TELNO'),
    mctpvCd: province,
    // A ward belongs to its province
    distCd: province ? ocrSystem(fields, 'DIST_CD') : undefined,
    daddr: text('DBTR_DADDR'),
    entShpCd: ocrCode(fields, 'ENT_SHP_CD', context.enterpriseTypes),
    brno: text('BRNO'),
    fndDmy: ocrDate(fields, 'FNDN_DMY'),
    // VND amounts have no decimals
    cptl: ocrNumber(fields, 'CPTL')?.split('.')[0],
    rprNam: text('LGL_RPRSV_NM'),
    rprIdn: text('LGL_RPRSV_UII_NO'),
    rprIssDmy: ocrDate(fields, 'LGL_RPRSV_UII_ISSU_DMY'),
    rprIssNam: text('LGL_RPRSV_UII_ISSU_INST_NM'),
  });
  const undecided: DebtorFieldKey[] = [];
  if (Object.keys(values).length > 0) {
    const type = TYPE_OF[context.docType];
    // The document tells the customer type when none is chosen; another chosen type hides the items just filled
    if (type && !context.type) values.dbtrTypeCd = type;
    else if (type && context.type !== type) undecided.push('dbtrTypeCd');
  }
  if (province && province !== context.province && !values.distCd) values.distCd = undefined;
  return { values, undecided };
}
