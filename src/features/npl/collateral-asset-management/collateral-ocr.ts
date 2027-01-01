import type { TFunction } from 'i18next';
import type { OcrFields } from '@/api/common/ocr-api';
import type { OcrDocument } from '../_shared/ocr-box';
import {
  filled,
  ocrBranch,
  ocrCode,
  ocrDate,
  ocrNumber,
  ocrPrinted,
  ocrRows,
  ocrSystem,
  ocrText,
} from '../_shared/ocr-result';
import { COLLATERAL_FIELDS, collateralLabelKey } from './collateral-fields';
import type { CollateralField, CollateralFieldKey } from './collateral-fields';
import { LEGAL_ETC } from './collateral-utils';
import type { CollateralValues } from './collateral-utils';

// Collateral Asset Register/Edit (VPA040300P01): values read from the application form (Form 04), a collateral
// contract or an appraisal report → popup items.

export const COLLATERAL_OCR_SCREEN = 'VPA040300P01';
export const collateralOcrDocuments = (t: TFunction): OcrDocument[] =>
  (['FORM_04', 'COLLATERAL_CONTRACT', 'APPRAISAL_REPORT'] as const).map((docType) => ({
    docType,
    label: t(`npl.collateral.ocrDocuments.${docType}`),
  }));

/** Name of the list the collateral assets of a document come in. */
export const COLLATERAL_OCR_LIST = 'collaterals';

/** Popup item of each value of one collateral asset; free text is cut to the server limit of its item. */
const TEXT_ITEMS: Record<string, CollateralFieldKey> = {
  PRST_CN: 'curStsDsc',
  CLTR_AST_LGL_STTS_ETC_CN: 'cltrAstLglSttsEtcCn',
  CLTR_AST_BSC_CN: 'cltrAstBscCn',
  CLTR_APLCN_SCP_CN: 'cltrAplcnScpCn',
  AST_OWNR_NM: 'ownNam',
  CLTR_DADDR: 'daddr',
  LAND_USE_PRPS: 'usePrpDsc',
  EVL_INST_NM: 'aprAgcNam',
  VHCL_USE_PRPS: 'vhcUseDsc',
  VHCL_MKR_NM: 'mkrNm',
  VHCL_MNFTR_NTN_NM: 'mnftrNtnNm',
  MCHN_USE_PRPS: 'mchUseDsc',
  MCHN_MNFTR_NTN_NM: 'mnftrNtnNm',
};

/** The other values of one collateral asset, and the two of the whole document. */
const OTHER_ITEMS: Record<string, CollateralFieldKey> = {
  CLTR_AST_LCLSF_CD: 'cltrAstLclsfCd',
  RCNT_CLTR_WRTH_AMT: 'rcntCltrWrthAmt',
  LOAN_TTM_EVL_AMT: 'loanTtmEvlAmt',
  CLTR_CTRT_NO: 'cltrCtrtNo',
  CTRT_DMY: 'ctrtDt',
  AST_OWNR_SE: 'ownTypCd',
  NOTAR_YN: 'notarYn',
  CLTR_MCTPV: 'mctpvCd',
  CLTR_WARD: 'distCd',
  LDAR: 'ladr',
  EVL_DMY: 'aprDt',
  VHCL_LOAD_WGHT: 'loadWght',
  VHCL_LOAD_WGHT_UNIT: 'wgtUntCd',
  VHCL_MNFTR_YR: 'mnftrYr',
  MCHN_MNFTR_YR: 'mnftrYr',
  LOAN_CTRT_NO: 'lonCtrNum',
  FNST_BRNCH_NM: 'branchNm',
};

/** Label of each recognized value that has an item on the popup; the others have no place here. */
export const collateralOcrLabels = (t: TFunction): Record<string, string> =>
  Object.fromEntries(
    Object.entries({ ...TEXT_ITEMS, ...OTHER_ITEMS }).map(([name, key]) => [
      name,
      t(collateralLabelKey(key)),
    ]),
  );

interface CollateralOcrContext {
  /** The creditor branch is part of the key of a stored asset: not changed then. */
  branchLocked: boolean;
  /** Codes the selects offer. */
  categories: readonly string[];
  weightUnits: readonly string[];
  /** Values of the popup before reading. */
  current: CollateralValues;
}

export interface CollateralOcrResult {
  /** Items to merge into the popup values (lower levels of a changed category or province are cleared). */
  values: CollateralValues;
  /** Bank and branch code of the creditor, to be looked up. */
  branch?: { bank: string; branch: string };
  /** Number of collateral assets the document holds; the values come from the first one. */
  assets: number;
  /** Items whose value was read but could not be placed as it is. */
  undecided: CollateralFieldKey[];
}

export function collateralOcrValues(
  fields: OcrFields | undefined,
  context: CollateralOcrContext,
): CollateralOcrResult {
  const assets = ocrRows(fields, COLLATERAL_OCR_LIST);
  const asset = assets[0];
  const undecided: CollateralFieldKey[] = [];
  const limit = (key: CollateralFieldKey) => (COLLATERAL_FIELDS[key] as CollateralField).max;

  const texts: CollateralValues = {};
  for (const [name, key] of Object.entries(TEXT_ITEMS)) {
    // `LAND_USE_PRPS` carries a code for an item this popup does not have: its printed text is the Purpose of Use
    const text = name === 'LAND_USE_PRPS' ? ocrPrinted(asset, name) : ocrText(asset, name);
    if (text && !texts[key]) texts[key] = text.slice(0, limit(key));
  }

  /** A number or code longer than its item allows is not cut: it is entered by hand. */
  const exact = (text: string | undefined, key: CollateralFieldKey) => {
    const max = limit(key);
    if (text && max && text.length > max) {
      undecided.push(key);
      return undefined;
    }
    return text;
  };
  // VND amounts have no decimals
  const amount = (name: string) => ocrNumber(asset, name)?.split('.')[0];
  const year = (name: string) => {
    const text = ocrText(asset, name);
    return text && /^\d{4}$/.test(text) ? text : undefined;
  };
  const province = ocrSystem(asset, 'CLTR_MCTPV');
  const category = ocrCode(asset, 'CLTR_AST_LCLSF_CD', context.categories);
  const legalDetails = texts.cltrAstLglSttsEtcCn;
  const { bank, branch } = ocrBranch(fields);

  const values: CollateralValues = filled<CollateralValues>({
    ...texts,
    lonCtrNum: exact(ocrText(fields, 'LOAN_CTRT_NO'), 'lonCtrNum'),
    cltrCtrtNo: exact(ocrText(asset, 'CLTR_CTRT_NO'), 'cltrCtrtNo'),
    ctrtDt: ocrDate(asset, 'CTRT_DMY'),
    cltrAstLclsfCd: category,
    rcntCltrWrthAmt: amount('RCNT_CLTR_WRTH_AMT'),
    loanTtmEvlAmt: amount('LOAN_TTM_EVL_AMT'),
    aprDt: ocrDate(asset, 'EVL_DMY'),
    ownTypCd: ocrCode(asset, 'AST_OWNR_SE', ['B', 'T']),
    notarYn: ocrCode(asset, 'NOTAR_YN', ['Y', 'N']),
    mctpvCd: province,
    // A ward belongs to its province
    distCd: province ? ocrSystem(asset, 'CLTR_WARD') : undefined,
    ladr: ocrNumber(asset, 'LDAR'),
    loadWght: exact(ocrText(asset, 'VHCL_LOAD_WGHT'), 'loadWght'),
    wgtUntCd: ocrCode(asset, 'VHCL_LOAD_WGHT_UNIT', context.weightUnits),
    mnftrYr: year('VHCL_MNFTR_YR') ?? year('MCHN_MNFTR_YR'),
  });

  // The popup keeps legal details only under Legal Status "etc.": chosen when no status is set yet, and to be
  // checked; under another status the details are not shown until the user changes it.
  if (legalDetails && context.current.cltrAstLglSttsCd !== LEGAL_ETC) {
    if (!context.current.cltrAstLglSttsCd) values.cltrAstLglSttsCd = LEGAL_ETC;
    undecided.push('cltrAstLglSttsCd');
  }
  // Lower levels belong to the upper one
  if (category && category !== context.current.cltrAstLclsfCd) {
    values.cltrAstTypeCd = undefined;
    values.cltrAstClsfCd = undefined;
    values.cltrAstDtlClsfCd = undefined;
  }
  if (province && province !== context.current.mctpvCd && !values.distCd) values.distCd = undefined;

  return {
    values,
    branch: !context.branchLocked && bank && branch ? { bank, branch } : undefined,
    assets: assets.length,
    undecided,
  };
}

/** Number of popup items a reading filled (cleared lower levels do not count). */
export const filledCount = (values: CollateralValues) =>
  Object.values(values).filter((value) => value !== undefined).length;
