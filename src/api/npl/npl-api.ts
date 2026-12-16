import { apiDelete, apiDownload, apiGet, apiPatch, apiPost, apiPut } from '@/api/common/api-utils';
import type { PageQuery, PageResponse } from '@/api/common/api-utils';
import type { TradeFile } from '@/api/trade/trade-api';

// ── NPL Management (A04020000) ───────────────────────────────────────────────
export interface NplItem {
  bndCd: string;
  bndNm: string;
  bndEngNm?: string;
  expsrYn?: 'Y' | 'N';
  mscrnPstgYn?: 'Y' | 'N';
  rcmdtnYn?: 'Y' | 'N';
  bndSttsCd?: string;
  nplAstSeCd?: string;
  lotYn?: 'Y' | 'N';
  bndLotId?: string;
  bndLotNo?: string;
  rprsDbtrCd?: string;
  dbtrCnt?: number;
  cltrAstCnt?: number;
  loanExcnDmy?: string;
  loanMtryDmy?: string;
  crncCd?: string;
  bndEvlAmt?: number;
  /** On- / off-balance principal. */
  prnBlncOn?: number;
  prnBlncOff?: number;
  /** Published once (Y/N). */
  pblntYn?: 'Y' | 'N';
  mdfcnDt?: string;
  mdfcnByNm?: string;
  crtDt?: string;
  crtByNm?: string;
}

export interface NplCreditor {
  crdtrCd?: string;
  fnstNm?: string;
  crdtrBrnchCd?: string;
  fnstBrnchNm?: string;
}

export interface NplDebtor {
  dbtrCd?: string;
  /** P = individual. */
  dbtrTypeCd?: string;
}

export interface NplCollateral {
  cltrAstCd?: string;
  cltrAstNm?: string;
  cltrAstTypeCd?: string;
  crncCd?: string;
  rcntCltrWrthAmt?: number;
}

/** GET /npls/{bndCd}; `*Dmy` dates are ddMMyyyy. */
export interface NplDetail extends NplItem {
  loanCtrtNo?: string;
  argBgngDmy?: string;
  unsdBddbtApamt?: number;
  pblntEndDmy?: string;
  evaluation?: { bndClsfGrdCd?: string; evlFileUnqId?: string } | null;
  /** Null for a single NPL. */
  lot?: { bndLotId?: string; bndLotNo?: string; bndLotNm?: string; bndCds?: string[] } | null;
  files?: TradeFile[];
  collaterals?: NplCollateral[];
  creditors?: NplCreditor[];
  debtors?: NplDebtor[];
}

export interface NplSearch {
  /** V = VAMC asset, P = brokerage, D = DATC. */
  nplAstSeCds?: string[];
  loanFromDt?: string;
  loanToDt?: string;
  expsrYn?: 'Y' | 'N';
  lotYn?: 'Y' | 'N';
  bndSttsCds?: string[];
  bndCd?: string;
  bndNm?: string;
  dbtrCd?: string;
}

export const getNpls = (search: NplSearch, page: number, size: number) =>
  apiGet<PageResponse<NplItem>>('/api/v1/npls', { ...search, page, size });
/** Same list with sorting (NPL Management). */
export const searchNpls = (search: NplSearch, query: PageQuery) =>
  apiGet<PageResponse<NplItem>>('/api/v1/npls', { ...search, ...query });
export const getNpl = (bndCd: string) => apiGet<NplDetail>(`/api/v1/npls/${encodeURIComponent(bndCd)}`);
export const downloadNplsExcel = (search: NplSearch) => apiDownload('/api/v1/npls/excel', 'npls.xlsx', search);
/** Shows / hides the NPL and its collaterals on the platform. */
export const updateNplDisclosure = (bndCd: string, req: { expsrYn: 'Y' | 'N'; reason: string }) =>
  apiPatch<unknown>(`/api/v1/npls/${encodeURIComponent(bndCd)}/disclosure`, req);

// ── Collateral Asset Management (A04030000) ──────────────────────────────────
export interface CollateralAssetItem {
  cltrAstCd: string;
  cltrAstNm: string;
  cltrAstEngNm?: string;
  expsrYn?: 'Y' | 'N';
  rprsBndCd?: string;
  nplAstSeCd?: string;
  bndCnt?: number;
  cltrAstTypeCd?: string;
  cltrAstTypeNm?: string;
  cltrAstLclsfCd?: string;
  cltrAstLclsfNm?: string;
  /** Disclosure Status of the linked NPLs (BF / ON / SP / SC), null without a linked NPL. */
  expsrSttsCd?: string | null;
  mctpvNm?: string;
  /** Total Collateral Value, always VND. */
  totCltAmt?: number;
  /** Collateral Value for Customer Loan, in `crncCd`. */
  cltrScpAmt?: number;
  crncCd?: string;
  /** ddMMyyyy. */
  aprDmy?: string;
  cltrAstLglSttsCd?: string;
  cltrAstLglSttsNm?: string;
  itrstCnt?: number;
  mdfcnDt?: string;
  /** Masked by the server; empty when mdfcnSrcCd = APLY. */
  mdfcnByNm?: string;
  mdfcnSrcCd?: string;
}

export interface CollateralSearch {
  expsrYn?: 'Y' | 'N';
  notarYn?: 'Y' | 'N';
  cltrAstLclsfCd?: string;
  cltrAstTypeCd?: string;
  cltrAstLglSttsCd?: string;
  linkedYn?: 'Y' | 'N';
  cltrAstCd?: string;
  cltrAstNm?: string;
  /** Linked NPL code. */
  bndCd?: string;
}

/** Category > Type > Sub-type > Detail Type. */
export interface CollateralTypeNode {
  groupCd?: string;
  cd: string;
  nm: string;
  children?: CollateralTypeNode[] | null;
}

/** Location, vehicle and machinery items; a collateral asset has one in practice. */
export interface CollateralCharacteristic {
  landUsePrpsCd?: string;
  mctpvCd?: string;
  mctpvNm?: string;
  distCd?: string;
  distNm?: string;
  daddr?: string;
  lat?: string;
  lng?: string;
  ladr?: string;
  trnsMnsClsfCd?: string;
  loadWght?: string;
  wgtUntCd?: string;
  mnftrYr?: string;
  mnftrNtnNm?: string;
  mkrNm?: string;
  vhcUseDsc?: string;
  mchnEqpmClsfCd?: string;
  eqpmMdlNm?: string;
  mchUseDsc?: string;
}

export interface CollateralLinkedNpl {
  bndCd: string;
  bndNm?: string;
  bndSttsCd?: string;
  expsrSttsCd?: string;
  crncCd?: string;
  prnBlnc?: number;
}

/** GET /collateral-assets/{cltrAstCd}; `*Dmy` dates are ddMMyyyy. */
export interface CollateralAssetDetail {
  cltrAstCd: string;
  cltrAstNm?: string;
  cltrAstEngNm?: string;
  fnstCd?: number;
  fnstNm?: string;
  fnstBrnchCd?: number;
  fnstBrnchNm?: string;
  crdCltCd?: string;
  lonCtrNum?: string;
  cltrAstSttsCd?: string;
  cltTypCd?: string;
  cltrAstLclsfCd?: string;
  cltrAstLclsfNm?: string;
  cltrAstTypeCd?: string;
  cltrAstTypeNm?: string;
  cltrAstClsfCd?: string;
  cltrAstDtlClsfCd?: string;
  usePrpDsc?: string;
  curStsDsc?: string;
  crncCd?: string;
  totCltAmt?: number;
  cltrScpAmt?: number;
  rcntCltrWrthAmt?: number;
  loanTtmEvlAmt?: number;
  expcDspslAmt?: number;
  aprAgcNam?: string;
  aprDmy?: string;
  acinspYn?: string;
  acinspDmy?: string;
  ownNam?: string;
  ownTypCd?: string;
  cltrAstLglSttsCd?: string;
  cltrAstLglSttsNm?: string;
  cltrAstLglSttsEtcCn?: string;
  notarYn?: string;
  cltrRghtStngRegYn?: string;
  jntBrnCd?: number;
  jntBrnNm?: string;
  jntCusNum?: string;
  jntCusNam?: string;
  /** Y: owner and joint customer are masked for this viewer. */
  ownerPiiMaskedYn?: string;
  cltrAstBscCn?: string;
  cltrAstBscEngCn?: string;
  cltrAstDtlCn?: string;
  cltrAstDtlEngCn?: string;
  evlFileUnqId?: string;
  rprsImgFileUnqId?: string;
  cltrAstImgMltFile?: string;
  lglDcmntFileUnqId?: string;
  evlFiles?: TradeFile[];
  legalFiles?: TradeFile[];
  /** Main photo first, then the photo / video group. */
  imageFiles?: TradeFile[];
  characteristics?: CollateralCharacteristic[];
  linkedNpls?: CollateralLinkedNpl[];
  delYn?: string;
  /** Set while a deletion request waits for approval. */
  deletionRequest?: { atrzHstryId?: string; approverNm?: string; requestedAt?: string } | null;
  crtDt?: string;
  crtByNm?: string;
  crtSrcCd?: string;
  mdfcnDt?: string;
  mdfcnByNm?: string;
  mdfcnSrcCd?: string;
}

/** Register / edit body; dates are yyyy-MM-dd. The whole record is overwritten. */
export interface SaveCollateralAssetRequest
  extends Omit<CollateralCharacteristic, 'mctpvNm' | 'distNm'>,
    Pick<
      CollateralAssetDetail,
      | 'lonCtrNum'
      | 'cltrAstNm'
      | 'cltrAstEngNm'
      | 'cltTypCd'
      | 'cltrAstLclsfCd'
      | 'cltrAstTypeCd'
      | 'cltrAstClsfCd'
      | 'cltrAstDtlClsfCd'
      | 'usePrpDsc'
      | 'curStsDsc'
      | 'cltrAstLglSttsCd'
      | 'cltrAstLglSttsEtcCn'
      | 'ownNam'
      | 'ownTypCd'
      | 'jntBrnCd'
      | 'jntCusNum'
      | 'jntCusNam'
      | 'notarYn'
      | 'cltrRghtStngRegYn'
      | 'acinspYn'
      | 'crncCd'
      | 'totCltAmt'
      | 'aprAgcNam'
      | 'loanTtmEvlAmt'
      | 'rcntCltrWrthAmt'
      | 'expcDspslAmt'
      | 'cltrScpAmt'
      | 'cltrAstBscCn'
      | 'cltrAstBscEngCn'
      | 'cltrAstDtlCn'
      | 'cltrAstDtlEngCn'
      | 'evlFileUnqId'
      | 'rprsImgFileUnqId'
      | 'cltrAstImgMltFile'
      | 'lglDcmntFileUnqId'
    > {
  crdCltCd: string;
  fnstCd: number;
  fnstBrnchCd: number;
  aprDt?: string;
  acinspDt?: string;
}

export interface CollateralSaveResult {
  cltrAstCd: string;
  cltrAstNm?: string;
  /** N = an existing collateral asset with the same key was overwritten. */
  createdYn?: string;
  linkedBndCds?: string[];
}

/** CLT009 = request waiting, NPL002 = linked NPL in a LOT (E04), NPL003 = linked NPL under brokerage (E05). */
export interface CollateralDeletionCheck {
  deletableYn?: string;
  blockingCodes?: string[];
}

export const getCollateralAssets = (search: CollateralSearch, page: number, size: number) =>
  apiGet<PageResponse<CollateralAssetItem>>('/api/v1/collateral-assets', { ...search, page, size });
/** Same list with sorting (Collateral Asset Management, Collateral Asset Search popup). */
export const searchCollateralAssets = (search: CollateralSearch, query: PageQuery) =>
  apiGet<PageResponse<CollateralAssetItem>>('/api/v1/collateral-assets', { ...search, ...query });
export const getCollateralAsset = (cltrAstCd: string) =>
  apiGet<CollateralAssetDetail>(`/api/v1/collateral-assets/${encodeURIComponent(cltrAstCd)}`);
export const getCollateralTypeTree = () =>
  apiGet<CollateralTypeNode[]>('/api/v1/collateral-assets/type-tree', undefined, []);
/** The key (branch + Credit Collateral Code) of an existing collateral asset overwrites it. */
export const createCollateralAsset = (req: SaveCollateralAssetRequest) =>
  apiPost<CollateralSaveResult>('/api/v1/collateral-assets', req);
export const updateCollateralAsset = (cltrAstCd: string, req: SaveCollateralAssetRequest) =>
  apiPut<CollateralSaveResult>(`/api/v1/collateral-assets/${encodeURIComponent(cltrAstCd)}`, req);
export const checkCollateralDeletion = (cltrAstCd: string) =>
  apiGet<CollateralDeletionCheck>(`/api/v1/collateral-assets/${encodeURIComponent(cltrAstCd)}/deletion-check`);
/** Opens the approval with the chosen approver. */
export const requestCollateralDeletion = (cltrAstCd: string, req: { reason: string; approverEmpNo: string }) =>
  apiPost<unknown>(`/api/v1/collateral-assets/${encodeURIComponent(cltrAstCd)}/deletion-requests`, req);
export const downloadCollateralAssetsExcel = (search: CollateralSearch) =>
  apiDownload('/api/v1/collateral-assets/excel', 'collateral-assets.xlsx', search);

// ── Debtor Management (A04040000) ────────────────────────────────────────────
export interface CurrencyAmount {
  crncCd?: string;
  amount?: number;
}

/** List row: name, ID number and address are masked by the server. */
export interface DebtorItem {
  dbtrCd: string;
  /** P individual, O corporate. */
  dbtrTypeCd?: string;
  dbtrNm?: string;
  cicCd?: string;
  linkedNplCnt?: number;
  /** Linked NPLs, one entry per currency. */
  totPrnBlncs?: CurrencyAmount[];
  cltrCnt?: number;
  mdfcnByNm?: string;
  mdfcnSrcCd?: string;
  mdfcnDt?: string;
}

export interface DebtorDetail extends DebtorItem {
  dbtrEngNm?: string;
  /** S active, D deleted. */
  dbtrSttsCd?: string;
  crdtrDbtrCd?: string;
  fnstCd?: string;
  fnstNm?: string;
  fnstBrnchCd?: number;
  fnstBrnchNm?: string;
  uiiSeCd?: string;
  uiiNo?: string;
  uiiIssuDmy?: string;
  uiiIssuInstNm?: string;
  mctpvCd?: string;
  mctpvNm?: string;
  distCd?: string;
  distNm?: string;
  daddr?: string;
  dbtrCrdntAttGrdNo?: string;
  entSalsSttsYn?: string;
  actTknCd?: string;
  entShpCd?: string;
  brno?: string;
  cptl?: number;
  crncCd?: string;
  atchFileUnqId?: string;
  files?: TradeFile[];
  linkedNpls?: CollateralLinkedNpl[];
  crtDt?: string;
  crtByNm?: string;
  /** Y: personal data is masked. */
  piiMaskedYn?: string;
}

export interface DebtorSearch {
  dbtrTypeCd?: 'P' | 'O';
  dbtrCd?: string;
  dbtrNm?: string;
  cicCd?: string;
  linkYn?: 'Y' | 'N';
  fnstNm?: string;
}

/** The server overwrites the whole record. */
export interface SaveDebtorRequest {
  dbtrTypeCd: string;
  dbtrNm: string;
  dbtrEngNm?: string;
  fnstCd?: number;
  fnstBrnchCd?: number;
  crdtrDbtrCd?: string;
  cicCd?: string;
  uiiSeCd?: string;
  uiiNo?: string;
  uiiIssuDt?: string;
  uiiIssuInstNm?: string;
  mctpvCd?: string;
  distCd?: string;
  daddr?: string;
  dbtrCrdntAttGrdNo?: string;
  entSalsSttsYn?: string;
  actTknCd?: string;
  entShpCd?: string;
  brno?: string;
  cptl?: number;
  crncCd?: string;
  /** Related Files group. */
  atchFile?: string;
}

export interface DebtorSaveResult {
  dbtrCd: string;
  /** NPLs linked by this save (same customer number or CIC code). */
  linkedBndCds?: string[];
}

export const searchDebtors = (search: DebtorSearch, query: PageQuery) =>
  apiGet<PageResponse<DebtorItem>>('/api/v1/debtors', { ...search, ...query });
export const getDebtor = (dbtrCd: string) => apiGet<DebtorDetail>(`/api/v1/debtors/${encodeURIComponent(dbtrCd)}`);
export const createDebtor = (req: SaveDebtorRequest) => apiPost<DebtorSaveResult>('/api/v1/debtors', req);
export const updateDebtor = (dbtrCd: string, req: SaveDebtorRequest) =>
  apiPut<DebtorSaveResult>(`/api/v1/debtors/${encodeURIComponent(dbtrCd)}`, req);
export const downloadDebtorsExcel = (search: DebtorSearch & Pick<PageQuery, 'sortBy' | 'sortDirection'>) =>
  apiDownload('/api/v1/debtors/excel', 'debtors.xlsx', search);

// ── NPL LOT Change Management (A04050000) ────────────────────────────────────
export interface NplLotItem {
  bndLotId: string;
  bndLotNo: string;
  bndLotNm: string;
  nplCnt?: number;
  bndLotExpln?: string;
  crtDt?: string;
  crtByNm?: string;
  mdfcnDt?: string;
  mdfcnByNm?: string;
}

export interface NplLotSearch {
  bndLotNo?: string;
  bndLotNm?: string;
}

export const getNplLots = (search: NplLotSearch, page: number, size: number) =>
  apiGet<PageResponse<NplLotItem>>('/api/v1/npl-lots', { ...search, page, size });
export const getNplLot = (bndLotId: string) => apiGet<NplLotItem>(`/api/v1/npl-lots/${bndLotId}`);
export const createNplLot = (req: { bndLotNo?: string; bndLotNm: string; bndLotExpln?: string }) =>
  apiPost<NplLotItem>('/api/v1/npl-lots', req);
export const updateNplLot = (bndLotId: string, req: { bndLotNm: string; bndLotExpln?: string }) =>
  apiPut<NplLotItem>(`/api/v1/npl-lots/${bndLotId}`, req);
export const deleteNplLot = (bndLotId: string) => apiDelete<void>(`/api/v1/npl-lots/${bndLotId}`);
export const downloadNplLotsExcel = (search: Record<string, unknown>) =>
  apiDownload('/api/v1/npl-lots/excel', 'npl-lots.xlsx', search);
