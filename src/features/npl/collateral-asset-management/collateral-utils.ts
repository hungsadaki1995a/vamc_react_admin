import dayjs from 'dayjs';
import customParseFormat from 'dayjs/plugin/customParseFormat';
import { ALL, SYS_DATE_FORMAT } from '@/config/sys-constants';
import i18n from '@/lib/i18n';
import type {
  CollateralAssetDetail,
  CollateralAssetItem,
  CollateralSearch,
  CollateralTypeNode,
  SaveCollateralAssetRequest,
} from '@/api/npl/npl-api';
import type { CodeSelectOption } from '@/hooks/use-common-codes';
import { formatDmyDash, formatMoney } from '../npl-management/npl-utils';
import type { CollateralFieldKey } from './collateral-fields';

dayjs.extend(customParseFormat);

export const COLLATERAL_TITLE = 'Collateral Asset Management';

// ── Codes ────────────────────────────────────────────────────────────────────

/** CLTR_AST_LCLSF_CD "Other": has no types below it. */
export const OTHER_CATEGORY = 'TSBDK';
/** CLTR_AST_TYPE_CD. */
export const VEHICLES = 'PTVT';
export const MACHINERY = 'MMTB';
/** CLTR_AST_LGL_STTS_CD "etc.". */
export const LEGAL_ETC = 'E';

export const yesNoOptions = (): CodeSelectOption[] => [
  { value: 'Y', label: i18n.t('npl.common.yes') },
  { value: 'N', label: i18n.t('npl.common.no') },
];
export const ownedByOptions = (): CodeSelectOption[] => [
  { value: 'B', label: i18n.t('npl.collateral.options.ownedByBorrower') },
  { value: 'T', label: i18n.t('npl.collateral.options.ownedByThirdParty') },
];
export const notarizedOptions = (): CodeSelectOption[] => [
  { value: 'N', label: i18n.t('npl.collateral.options.notNotarized') },
  { value: 'Y', label: i18n.t('npl.collateral.options.notarized') },
];
export const registeredOptions = (): CodeSelectOption[] => [
  { value: 'N', label: i18n.t('npl.collateral.options.notRegistered') },
  { value: 'Y', label: i18n.t('npl.collateral.options.registered') },
];

/** Label of a code; the code itself when the list does not have it. */
export const codeLabel = (options: CodeSelectOption[], code?: string | null) =>
  code ? (options.find((option) => option.value === code)?.label ?? code) : undefined;

// ── Classification tree ──────────────────────────────────────────────────────

export const toOptions = (nodes?: CollateralTypeNode[] | null): CodeSelectOption[] =>
  (nodes ?? []).map((node) => ({ value: node.cd, label: node.nm }));

/** Nodes selectable under the chosen path, e.g. `childrenOf(tree, category, type)` = sub-types. */
export function childrenOf(
  tree: CollateralTypeNode[],
  ...path: (string | undefined)[]
): CollateralTypeNode[] {
  let nodes = tree;
  for (const code of path) {
    nodes = nodes.find((node) => node.cd === code)?.children ?? [];
  }
  return nodes;
}

// ── Search ───────────────────────────────────────────────────────────────────

export interface CollateralFilter {
  category: string;
  type: string;
  legalStatus: string;
  linkedYn: '' | 'Y' | 'N';
  searchBy: 'cltrAstCd' | 'cltrAstNm' | 'bndCd';
  keyword: string;
}

export const INITIAL_FILTER: CollateralFilter = {
  category: ALL,
  type: ALL,
  legalStatus: ALL,
  linkedYn: ALL,
  searchBy: 'cltrAstCd',
  keyword: '',
};

export function toCollateralSearch(filter: CollateralFilter): CollateralSearch {
  const keyword = filter.keyword.trim();
  return {
    ...(filter.category ? { cltrAstLclsfCd: filter.category } : {}),
    ...(filter.type ? { cltrAstTypeCd: filter.type } : {}),
    ...(filter.legalStatus ? { cltrAstLglSttsCd: filter.legalStatus } : {}),
    ...(filter.linkedYn ? { linkedYn: filter.linkedYn } : {}),
    ...(keyword ? { [filter.searchBy]: keyword } : {}),
  };
}

// ── Display ──────────────────────────────────────────────────────────────────

/** List amounts are in VND mil. (37.350.000 VND → 37,35); preserve precision for small non-zero values. */
export function formatListAmount(value?: number | null, currency = 'VND'): string {
  if (value == null) return '-';
  if (currency !== 'VND') return `${formatMoney(value, currency)} ${currency}`;
  const inMillions = value / 1_000_000;
  const maxDigits = Math.abs(value) > 0 && Math.abs(value) < 10_000 ? 6 : 2;
  return inMillions.toLocaleString('vi-VN', { maximumFractionDigits: maxDigits });
}

/** `KN26083844 and 1 more`. */
export const linkedNplText = ({ rprsBndCd, bndCnt = 0 }: CollateralAssetItem) =>
  bndCnt > 1 && rprsBndCd
    ? i18n.t('npl.collateral.andMore', { code: rprsBndCd, count: bndCnt - 1 })
    : rprsBndCd;

/** Employee (masked by the server) or the user application. */
export const changedBy = (name?: string | null, source?: string | null) =>
  source === 'APLY' ? i18n.t('npl.collateral.userApplication') : name || '-';

/** 260 → 260,00; text that is not a plain number is shown as stored. */
export function formatArea(value?: string | null): string | undefined {
  if (!value) return undefined;
  const area = Number(value);
  return Number.isNaN(area)
    ? value
    : area.toLocaleString('vi-VN', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}

// ── Form values ──────────────────────────────────────────────────────────────

/** Dates are DD-MM-YYYY, amounts plain numbers ("1234.5"). Branches and the joint customer are kept apart. */
export type CollateralValues = Partial<Record<CollateralFieldKey, string>>;

export interface BranchValue {
  fnstCd?: number;
  fnstNm?: string;
  fnstBrnchCd: number;
  fnstBrnchNm?: string;
}

export interface JointCustomer {
  number: string;
  name: string;
}

const text = (value?: number | null) => (value == null ? undefined : String(value));

export function toValues(asset?: CollateralAssetDetail): CollateralValues {
  if (!asset) return { crncCd: 'VND' };
  const place = asset.characteristics?.[0] ?? {};
  return {
    cltrAstCd: asset.cltrAstCd,
    crdCltCd: asset.crdCltCd,
    lonCtrNum: asset.lonCtrNum,
    cltrAstNm: asset.cltrAstNm,
    cltrAstEngNm: asset.cltrAstEngNm,
    cltTypCd: asset.cltTypCd,
    cltrAstLclsfCd: asset.cltrAstLclsfCd,
    cltrAstTypeCd: asset.cltrAstTypeCd,
    cltrAstClsfCd: asset.cltrAstClsfCd,
    cltrAstDtlClsfCd: asset.cltrAstDtlClsfCd,
    usePrpDsc: asset.usePrpDsc,
    curStsDsc: asset.curStsDsc,
    crncCd: asset.crncCd ?? 'VND',
    totCltAmt: text(asset.totCltAmt),
    cltrScpAmt: text(asset.cltrScpAmt),
    rcntCltrWrthAmt: text(asset.rcntCltrWrthAmt),
    aprAgcNam: asset.aprAgcNam,
    aprDt: formatDmyDash(asset.aprDmy),
    loanTtmEvlAmt: text(asset.loanTtmEvlAmt),
    expcDspslAmt: text(asset.expcDspslAmt),
    acinspYn: asset.acinspYn,
    acinspDt: formatDmyDash(asset.acinspDmy),
    ownNam: asset.ownNam,
    ownTypCd: asset.ownTypCd,
    cltrAstLglSttsCd: asset.cltrAstLglSttsCd,
    cltrAstLglSttsEtcCn: asset.cltrAstLglSttsEtcCn,
    notarYn: asset.notarYn,
    cltrRghtStngRegYn: asset.cltrRghtStngRegYn,
    mctpvCd: place.mctpvCd,
    distCd: place.distCd,
    ladr: place.ladr,
    daddr: place.daddr,
    lat: place.lat,
    lng: place.lng,
    vhcUseDsc: place.vhcUseDsc,
    mkrNm: place.mkrNm,
    loadWght: place.loadWght,
    wgtUntCd: place.wgtUntCd,
    mchUseDsc: place.mchUseDsc,
    mnftrYr: place.mnftrYr,
    mnftrNtnNm: place.mnftrNtnNm,
    cltrAstBscCn: asset.cltrAstBscCn,
    cltrAstBscEngCn: asset.cltrAstBscEngCn,
    cltrAstDtlCn: asset.cltrAstDtlCn,
    cltrAstDtlEngCn: asset.cltrAstDtlEngCn,
  };
}

const toIsoDate = (value?: string) => {
  const date = dayjs(value, SYS_DATE_FORMAT, true);
  return date.isValid() ? date.format('YYYY-MM-DD') : undefined;
};

interface SaveInput {
  values: CollateralValues;
  branch: BranchValue & { fnstCd: number };
  jointBranch: BranchValue | null;
  jointCustomer: JointCustomer;
  /** Edit mode: the stored asset. */
  asset?: CollateralAssetDetail;
}

/** Register / edit body without the file groups. The server overwrites the whole record. */
export function toSaveRequest({
  values,
  branch,
  jointBranch,
  jointCustomer,
  asset,
}: SaveInput): SaveCollateralAssetRequest {
  const str = (key: CollateralFieldKey) => values[key]?.trim() || undefined;
  const amount = (key: CollateralFieldKey) => (values[key] ? Number(values[key]) : undefined);
  const place = asset?.characteristics?.[0] ?? {};
  const type = values.cltrAstTypeCd;
  const typeKept = Boolean(asset) && asset?.cltrAstTypeCd === type;
  // Vehicle / machinery items are only shown for their type: those of another type are dropped, stored ones stay
  // while the type stays.
  const vehicle = type === VEHICLES || typeKept;
  const machinery = type === MACHINERY || typeKept;

  return {
    crdCltCd: str('crdCltCd') ?? '',
    fnstCd: branch.fnstCd,
    fnstBrnchCd: branch.fnstBrnchCd,
    lonCtrNum: str('lonCtrNum'),
    cltrAstNm: str('cltrAstNm'),
    cltrAstEngNm: str('cltrAstEngNm'),
    cltTypCd: str('cltTypCd'),
    cltrAstLclsfCd: values.cltrAstLclsfCd,
    cltrAstTypeCd: type,
    cltrAstClsfCd: values.cltrAstClsfCd,
    cltrAstDtlClsfCd: values.cltrAstDtlClsfCd,
    usePrpDsc: str('usePrpDsc'),
    curStsDsc: str('curStsDsc'),
    crncCd: values.crncCd || asset?.crncCd || 'VND',
    totCltAmt: amount('totCltAmt'),
    cltrScpAmt: amount('cltrScpAmt'),
    rcntCltrWrthAmt: amount('rcntCltrWrthAmt'),
    aprAgcNam: str('aprAgcNam'),
    aprDt: toIsoDate(values.aprDt),
    loanTtmEvlAmt: amount('loanTtmEvlAmt'),
    expcDspslAmt: amount('expcDspslAmt'),
    acinspYn: values.acinspYn,
    acinspDt: toIsoDate(values.acinspDt),
    ownNam: str('ownNam'),
    ownTypCd: values.ownTypCd,
    cltrAstLglSttsCd: values.cltrAstLglSttsCd,
    cltrAstLglSttsEtcCn:
      values.cltrAstLglSttsCd === LEGAL_ETC ? str('cltrAstLglSttsEtcCn') : undefined,
    notarYn: values.notarYn,
    cltrRghtStngRegYn: values.cltrRghtStngRegYn,
    jntBrnCd: jointBranch?.fnstBrnchCd,
    jntCusNum: jointCustomer.number.trim() || undefined,
    jntCusNam: jointCustomer.name.trim() || undefined,
    mctpvCd: values.mctpvCd,
    distCd: values.distCd,
    ladr: str('ladr'),
    daddr: str('daddr'),
    lat: values.lat,
    lng: values.lng,
    vhcUseDsc: vehicle ? str('vhcUseDsc') : undefined,
    mkrNm: vehicle ? str('mkrNm') : undefined,
    loadWght: vehicle ? str('loadWght') : undefined,
    wgtUntCd: vehicle ? values.wgtUntCd : undefined,
    mchUseDsc: machinery ? str('mchUseDsc') : undefined,
    mnftrYr: vehicle || machinery ? str('mnftrYr') : undefined,
    mnftrNtnNm: vehicle || machinery ? str('mnftrNtnNm') : undefined,
    // Not on the screen: kept as stored. The vehicle / machinery class is the sub-type itself (same code group).
    landUsePrpsCd: place.landUsePrpsCd,
    eqpmMdlNm: machinery ? place.eqpmMdlNm : undefined,
    trnsMnsClsfCd:
      (type === VEHICLES && values.cltrAstClsfCd) || (typeKept ? place.trnsMnsClsfCd : undefined),
    mchnEqpmClsfCd:
      (type === MACHINERY && values.cltrAstClsfCd) || (typeKept ? place.mchnEqpmClsfCd : undefined),
    cltrAstBscCn: str('cltrAstBscCn'),
    cltrAstBscEngCn: str('cltrAstBscEngCn'),
    cltrAstDtlCn: str('cltrAstDtlCn'),
    cltrAstDtlEngCn: str('cltrAstDtlEngCn'),
  };
}
