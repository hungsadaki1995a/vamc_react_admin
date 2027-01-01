import {
  apiDownload,
  apiGet,
  apiPatch,
  apiPost,
  apiPut,
  downloadListExcel,
} from '@/api/common/api-utils';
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
  /** Disclosure Status (EXPSR_STTS_CD: BF, ON, SP, SC). */
  expsrSttsCd?: string;
  nplAstSeCd?: string;
  lotYn?: 'Y' | 'N';
  bndLotId?: string;
  bndLotNo?: string;
  rprsDbtrCd?: string;
  dbtrCnt?: number;
  cltrAstCnt?: number;
  /** First creditor institution. */
  crdtrNm?: string;
  bndMtrySeCd?: string;
  /** Balance Reference Date, ddMMyyyy. */
  blncCrtrDmy?: string;
  /** Internal debt classification of the latest evaluation. */
  bndClsfGrdCd?: string;
  /** Members who watchlisted the NPL. */
  itrstCnt?: number;
  loanExcnDmy?: string;
  loanMtryDmy?: string;
  crncCd?: string;
  bndEvlAmt?: number;
  /** Total Outstanding Principal. */
  prnBlnc?: number;
  /** On- / off-balance principal. */
  prnBlncOn?: number;
  prnBlncOff?: number;
  /** Published once (Y/N). */
  pblntYn?: 'Y' | 'N';
  mdfcnDt?: string;
  /** Masked by the server; empty when mdfcnSrcCd = APLY. */
  mdfcnByNm?: string;
  mdfcnSrcCd?: string;
  crtDt?: string;
  /** Detail: empty when crtSrcCd = APLY. */
  crtByNm?: string;
  crtSrcCd?: string;
  /** Deleted NPLs only; the name is masked by the server. */
  delDt?: string;
  delByNm?: string;
}

/** Latest deletion approval of an NPL or a collateral asset. */
export interface DeletionApproval {
  atrzHstryId?: string;
  atrzTrgtSeCd?: 'NPL_DEL' | 'CLTR_DEL';
  atrzNo?: string;
  atrzSttsCd?: 'INPROGRESS' | 'COMPLETED' | 'REJECTED';
  /** Masked by the server. */
  approverNm?: string;
  requestedAt?: string;
  /** Approval or rejection time; null while in approval. */
  decidedAt?: string | null;
  rejectReason?: string | null;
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
  /** Number of NPLs linked to this debtor. */
  lnkdBndCnt?: number;
}

export interface NplCollateral {
  cltrAstCd?: string;
  cltrAstNm?: string;
  cltrAstTypeCd?: string;
  crncCd?: string;
  rcntCltrWrthAmt?: number;
  /** Total Collateral Value, always VND. */
  totCltAmt?: number;
  /** Number of NPLs linked to this collateral asset. */
  lnkdBndCnt?: number;
}

/** GET /npls/{bndCd}; `*Dmy` dates are ddMMyyyy. */
export interface NplDetail extends NplItem {
  loanCtrtNo?: string;
  /** Debt Assumption Agreement No. */
  daaNum?: string;
  loanCtrtTypeCd?: string;
  lndMthCd?: string;
  /** Interest Rate (% per year). */
  lonInrRat?: number;
  /** Platform term, 2 levels (BND_MTRY_SE_CD). */
  bndMtrySeCd?: string;
  /** Credit Term (CIC_CRDT_TRM_CD); empty on an NPL saved with the platform term only. */
  crdTrmCd?: string;
  lonCtrDmy?: string;
  prpIndCd?: string;
  prpSctCd?: string;
  prpDsc?: string;
  blncCrtrDmy?: string;
  ovdPrnAmt?: number;
  argBgngDmy?: string;
  ovdIntAmt?: number;
  intOvdDmy?: string;
  rstCnt?: number;
  rstPrnAmt?: number;
  rstIntAmt?: number;
  unsdBddbtApamt?: number;
  /** Penalty, Unpaid Fees, Unpaid Interest. */
  pnlt?: number;
  otspyFee?: number;
  otspyIntAmt?: number;
  /** Interest, penalty and unpaid fees as one sum (Form 04): entered, not calculated from the three above. */
  tintPnltOtspyFee?: number;
  cicClsCd?: string;
  bndPrcsMsrsCd?: string;
  bndPrcsMsrsCn?: string;
  prpDspslPrc?: number;
  dspslCmptnDmy?: string;
  lastDspslPrc?: number;
  /** Registering member (name masked by the server); empty when staff registered the NPL. */
  mbrNo?: string;
  mbrNm?: string;
  /** Debtor customer number at the creditor / debtor CIC code: link the debtor. */
  cusNum?: string;
  dbtCicCd?: string;
  /** Related Files group. */
  fileUnqId?: string;
  /** Deletion request waiting for approval: [Edit] and [Request Deletion] are locked while it is set. */
  deletionRequest?: {
    atrzHstryId?: string;
    requestedAt?: string;
    approverNm?: string;
    reason?: string;
  } | null;
  /** Null when the deletion was never requested. */
  deletionApproval?: DeletionApproval | null;
  /** Y while an auction locks the NPL: an edit answers 409 NPL014. */
  inAuctnYn?: 'Y' | 'N';
  /** Y once that auction is awarded: only a save with the Sale Information passes. */
  auctnAwrdYn?: 'Y' | 'N';
  delYn?: 'Y' | 'N';
  /** Deletion reason, once deleted. */
  delRsn?: string;
  pblntEndDmy?: string;
  /** First time In Disclosure. */
  expsrBgngDmy?: string;
  /** Contracts on the NPL or its LOT, latest first. */
  relatedContracts?: { srvcCtrtNo?: string }[];
  /** Latest evaluation with its own files; they are not part of `files`. */
  evaluation?: { bndClsfGrdCd?: string; evlFileUnqId?: string; files?: TradeFile[] } | null;
  /** Null for a single NPL. */
  lot?: { bndLotId?: string; bndLotNo?: string; bndLotNm?: string; bndCds?: string[] } | null;
  /** Related Files. */
  files?: TradeFile[];
  collaterals?: NplCollateral[];
  creditors?: NplCreditor[];
  debtors?: NplDebtor[];
}

export interface NplSearch {
  /** Asset categories (NPL_AST_SE_CD). */
  nplAstSeCds?: string[];
  /** Disclosure statuses (EXPSR_STTS_CD: BF, ON, SP, SC). */
  expsrSttsCds?: string[];
  /** NPL terms (BND_MTRY_SE_CD). */
  bndMtrySeCds?: string[];
  /** Internal debt classifications of the latest evaluation (BND_CLSF_GRD_CD). */
  bndClsfGrdCds?: string[];
  /** Creditor (institution or branch) name keyword. */
  crdtrNm?: string;
  /** Y = deleted NPLs only; otherwise deleted NPLs are hidden. */
  delYn?: 'Y';
  /** Loan contract number keyword. */
  loanCtrtNo?: string;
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
export const getNpl = (bndCd: string) =>
  apiGet<NplDetail>(`/api/v1/npls/${encodeURIComponent(bndCd)}`);
export const downloadNplsExcel = (search: NplSearch) =>
  downloadListExcel('/api/v1/npls/excel', 'NPL Management', search);
/**
 * Register / edit body; dates are yyyy-MM-dd. Edit overwrites the NPL, except the creditor, branch, Loan Contract No.
 * and Debt Assumption Agreement No. (kept as registered) and the Sale Information (kept when left empty).
 */
export interface SaveNplRequest {
  nplAstSeCd: string;
  bndNm?: string;
  bndEngNm?: string;
  crdtrCd: string;
  crdtrBrnchCd: number;
  mbrNo?: string;
  loanCtrtNo: string;
  daaNum?: string;
  loanCtrtTypeCd?: string;
  lndMthCd?: string;
  lonInrRat?: number;
  /** Platform term (BND_MTRY_SE_CD); the server derives it from `crdTrmCd`. */
  bndMtrySeCd?: string;
  /** Credit Term (CIC_CRDT_TRM_CD); not sent = kept. */
  crdTrmCd?: string;
  lonCtrDt?: string;
  loanExcnDt?: string;
  loanMtryDt?: string;
  prpIndCd?: string;
  prpSctCd?: string;
  prpDsc?: string;
  blncCrtrDt?: string;
  crncCd?: string;
  /** Total Outstanding Principal: on-book + off-book when one of them is set. */
  prnBlnc?: number;
  /**
   * Sent together, null when empty: on Edit the server keeps the stored five only when all of them are left out.
   */
  prnBlncOn: number | null;
  prnBlncOff: number | null;
  pnlt: number | null;
  otspyFee: number | null;
  otspyIntAmt: number | null;
  /** Each on its own: left out = unchanged on Edit, null = cleared. */
  tintPnltOtspyFee: number | null;
  bndEvlAmt: number | null;
  ovdPrnAmt?: number;
  argBgngDt?: string;
  ovdIntAmt?: number;
  intOvdDt?: string;
  rstCnt?: number;
  rstPrnAmt?: number;
  rstIntAmt?: number;
  unsdBddbtApamt?: number;
  cicClsCd?: string;
  /** A new grade adds an evaluation record; empty keeps the current one. */
  bndClsfGrdCd?: string;
  bndPrcsMsrsCd?: string;
  bndPrcsMsrsCn?: string;
  prpDspslPrc?: number;
  cusNum?: string;
  dbtCicCd?: string;
  fileUnqId?: string;
  /** A group other than the latest evaluation's adds an evaluation record. */
  evlFileUnqId?: string;
  /** Sale Completion Date and Final Sale Price go together; both set = the NPL is sold. */
  dspslCmptnDt?: string;
  lastDspslPrc?: number;
}

export interface NplSaveResult {
  bndCd?: string;
  bndNm?: string;
  bndSttsCd?: string;
  /** Debtor linked by customer number or CIC code; null when none matched. */
  dbtrCd?: string | null;
}

export const createNpl = (req: SaveNplRequest) => apiPost<NplSaveResult>('/api/v1/npls', req);
export const updateNpl = (bndCd: string, req: SaveNplRequest) =>
  apiPut<NplSaveResult>(`/api/v1/npls/${encodeURIComponent(bndCd)}`, req);
/** Blocking codes in display order: NPL005 = request waiting, NPL002 = in a LOT (E04), NPL003 = in transaction (E05). */
export interface NplDeletionCheck {
  bndCd?: string;
  deletableYn?: 'Y' | 'N';
  inLotYn?: 'Y' | 'N';
  brokerageInProgressYn?: 'Y' | 'N';
  blockingCodes?: string[];
}

/** Asked before the Request Deletion popup opens. 404 NPL001 when the NPL does not exist. */
export const checkNplDeletion = (bndCd: string) =>
  apiGet<NplDeletionCheck>(`/api/v1/npls/${encodeURIComponent(bndCd)}/deletion-check`);
/** Approval process of an NPL deletion request: its approver candidates come from /approvals/candidates. */
export const NPL_DELETION_PROCESS = 'PROC_NPL_DEL';
/** Opens the approval (NPL_DELETION_PROCESS) with the chosen approver. 409 NPL005 when a request is already waiting. */
export const requestNplDeletion = (bndCd: string, req: { reason: string; approverEmpNo: string }) =>
  apiPost<unknown>(`/api/v1/npls/${encodeURIComponent(bndCd)}/deletion-requests`, req);
/** Target Disclosure Status: SP suspends (from ON). An NPL in a LOT changes with its whole LOT. */
export const updateNplDisclosure = (bndCd: string, req: { expsrSttsCd: 'SP' }) =>
  apiPatch<unknown>(`/api/v1/npls/${encodeURIComponent(bndCd)}/disclosure`, req);

// ── Creditor Search (common popup) ───────────────────────────────────────────
/** One active branch of an active financial institution. */
export interface NplCreditor {
  fnstBrnchId: number;
  fnstCd: number;
  fnstNm?: string;
  fnstAbbrNm?: string;
  fnstBrnchCd: number;
  fnstBrnchNm?: string;
}

export interface NplCreditorSearch {
  /** Full or abbreviated institution name (partial). */
  fnstNm?: string;
  /** Branch name (partial). */
  fnstBrnchNm?: string;
}

/** Ordered by institution and branch code unless `sortBy` is set. */
export const searchNplCreditors = (search: NplCreditorSearch, query: PageQuery) =>
  apiGet<PageResponse<NplCreditor>>('/api/v1/npl-creditors', { ...search, ...query });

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
  /** Latest Appraised Value, in `crncCd`. */
  rcntCltrWrthAmt?: number;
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
  loanCtrtNo?: string;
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
  /** Collateral Contract No. and Date (ddMMyyyy). */
  cltrCtrtNo?: string;
  ctrtDmy?: string;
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
  /** Scope of the secured obligation as written in the collateral contract. */
  cltrAplcnScpCn?: string;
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
  /** Deletion reason, once deleted. */
  delRsn?: string;
  /** Set while a deletion request waits for approval. */
  deletionRequest?: {
    atrzHstryId?: string;
    approverNm?: string;
    requestedAt?: string;
    reason?: string;
  } | null;
  /** Null when the deletion was never requested. */
  deletionApproval?: DeletionApproval | null;
  crtDt?: string;
  crtByNm?: string;
  crtSrcCd?: string;
  mdfcnDt?: string;
  mdfcnByNm?: string;
  mdfcnSrcCd?: string;
}

/** Register / edit body; dates are yyyy-MM-dd. The whole record is overwritten. */
export interface SaveCollateralAssetRequest
  extends
    Omit<CollateralCharacteristic, 'mctpvNm' | 'distNm'>,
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
      | 'cltrAplcnScpCn'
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
  /** '' clears it; left out = kept. */
  cltrCtrtNo: string;
  ctrtDt?: string;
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
  apiGet<CollateralDeletionCheck>(
    `/api/v1/collateral-assets/${encodeURIComponent(cltrAstCd)}/deletion-check`,
  );
/** Approval process of a collateral asset deletion; its approvers are the candidates of this process. */
export const COLLATERAL_DELETION_PROCESS = 'PROC_CLTR_DEL';
/** Opens the approval (COLLATERAL_DELETION_PROCESS) with the chosen approver. */
export const requestCollateralDeletion = (
  cltrAstCd: string,
  req: { reason: string; approverEmpNo: string },
) =>
  apiPost<unknown>(
    `/api/v1/collateral-assets/${encodeURIComponent(cltrAstCd)}/deletion-requests`,
    req,
  );
export const downloadCollateralAssetsExcel = (search: CollateralSearch) =>
  downloadListExcel('/api/v1/collateral-assets/excel', 'Collateral Asset Management', search);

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
  /** Masked (null) when piiMaskedYn is Y. */
  telNum?: string;
  /** Establishment Date, ddMMyyyy. */
  fndDmy?: string;
  empCnt?: number;
  rprNam?: string;
  rprIdn?: string;
  /** ddMMyyyy. */
  rprIssDmy?: string;
  rprIssNam?: string;
  atchFileUnqId?: string;
  files?: TradeFile[];
  linkedNpls?: CollateralLinkedNpl[];
  crtDt?: string;
  crtByNm?: string;
  /** Y: personal data is masked. */
  piiMaskedYn?: string;
}

export interface DebtorSearch {
  /** DBTR_TYPE_CD. */
  dbtrTypeCd?: string;
  dbtrCd?: string;
  dbtrNm?: string;
  cicCd?: string;
  linkYn?: 'Y' | 'N';
  fnstNm?: string;
}

/**
 * The server overwrites the whole record, except telNum … rprIssNam: left out = kept, '' = cleared.
 */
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
  /**
   * TODO(api): SaveDebtorRequest matches OpenAPI for dates (fndDt / rprIssDt in yyyy-MM-dd).
   */
  telNum?: string;
  fndDt?: string;
  empCnt?: number | '';
  rprNam?: string;
  rprIdn?: string;
  rprIssDt?: string;
  rprIssNam?: string;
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
export const getDebtor = (dbtrCd: string) =>
  apiGet<DebtorDetail>(`/api/v1/debtors/${encodeURIComponent(dbtrCd)}`);
export const createDebtor = (req: SaveDebtorRequest) =>
  apiPost<DebtorSaveResult>('/api/v1/debtors', req);
export const updateDebtor = (dbtrCd: string, req: SaveDebtorRequest) =>
  apiPut<DebtorSaveResult>(`/api/v1/debtors/${encodeURIComponent(dbtrCd)}`, req);
export const downloadDebtorsExcel = (
  search: DebtorSearch & Pick<PageQuery, 'sortBy' | 'sortDirection'>,
) => downloadListExcel('/api/v1/debtors/excel', 'Debtor Management', search);

// ── NPL LOT Change Management (A04050000) ────────────────────────────────────
export interface NplLotItem {
  bndLotId: string;
  /** LOT Code, generated by the server (LO_yyyyMMdd_<8 hex>); empty on some old LOTs. */
  bndLotNo?: string;
  bndLotNm: string;
  nplCnt?: number;
  /** Total outstanding principal, in `crncCd`. */
  prnBlncSum?: number;
  /** Currency of its NPLs; empty while the LOT has none. */
  crncCd?: string;
  prpDspslPrc?: number;
  crtDt?: string;
  crtByNm?: string;
  mdfcnDt?: string;
  mdfcnByNm?: string;
}

export interface NplLotDetail extends NplLotItem {
  bndLotExpln?: string;
  /** Y = NPLs can be neither added nor excluded (E01). */
  compositionLockedYn?: string;
}

export interface NplLotSearch {
  bndLotNo?: string;
  bndLotNm?: string;
}

/** On edit, null clears a value. */
export interface SaveNplLotRequest {
  bndLotNm: string;
  bndLotExpln: string | null;
  prpDspslPrc: number | null;
}

/** NPL of a LOT, or a candidate for it. */
export interface NplLotNpl {
  bndCd: string;
  bndNm?: string;
  rprsDbtrCd?: string;
  crncCd?: string;
  prnBlnc?: number;
  cltrAstCnt?: number;
  prpDspslPrc?: number;
  /** Disclosure status: BF / ON / SP / SC. */
  expsrSttsCd?: string;
}

export interface NplLotCandidateSearch {
  bndCd?: string;
  bndNm?: string;
}

export interface NplLotUploadError {
  row: number;
  /** Item name. */
  header?: string;
  value?: string;
  message?: string;
}

export interface NplLotUploadResult {
  totalRows: number;
  lotCnt: number;
  nplCnt: number;
  errorCnt: number;
  errors?: NplLotUploadError[];
}

type SortQuery = Pick<PageQuery, 'sortBy' | 'sortDirection'>;

const LOTS = '/api/v1/npl-lots';

export const getNplLots = (search: NplLotSearch, page: number, size: number, sort?: SortQuery) =>
  apiGet<PageResponse<NplLotItem>>(LOTS, { ...search, page, size, ...sort });
export const getNplLot = (bndLotId: string) => apiGet<NplLotDetail>(`${LOTS}/${bndLotId}`);
/** 409 LOT009 = LOT Name already used. */
export const createNplLot = (req: SaveNplLotRequest) => apiPost<NplLotDetail>(LOTS, req);
export const updateNplLot = (bndLotId: string, req: SaveNplLotRequest) =>
  apiPut<NplLotDetail>(`${LOTS}/${bndLotId}`, req);
export const getNplLotNpls = (bndLotId: string) =>
  apiGet<NplLotNpl[]>(`${LOTS}/${bndLotId}/npls`, undefined, []);
/** Full list of the LOT; 409 LOT005 in another LOT, LOT006 / LOT010 locked, LOT008 other currency. */
export const saveNplLotNpls = (bndLotId: string, bndCds: string[]) =>
  apiPut<unknown>(`${LOTS}/${bndLotId}/npls`, { bndCds });
export const getNplLotCandidates = (
  bndLotId: string,
  search: NplLotCandidateSearch,
  query: PageQuery,
) => apiGet<PageResponse<NplLotNpl>>(`${LOTS}/${bndLotId}/candidates`, { ...search, ...query });

const lotFile = (file: File) => {
  const form = new FormData();
  form.append('file', file);
  return form;
};
/** Checks the file without saving; 400 LOT012 other template, LOT013 over 500 rows, EXC001 / EXC002 empty or not .xlsx. */
export const validateNplLotUpload = (file: File) =>
  apiPost<NplLotUploadResult>(`${LOTS}/upload/validate`, lotFile(file));
/** 400 LOT011 = the file has row errors, nothing is saved. */
export const uploadNplLots = (file: File) =>
  apiPost<NplLotUploadResult>(`${LOTS}/upload`, lotFile(file));
export const downloadNplLotTemplate = () => apiDownload(`${LOTS}/template`, 'LOT_Template.xlsx');
export const downloadNplLotsExcel = (search: NplLotSearch & SortQuery) =>
  downloadListExcel(`${LOTS}/excel`, 'NPL LOT Change Management', search);

// ── NPL-Collateral Mapping (A04060000) ───────────────────────────────────────
/** Link Change: ALLOWED, LOT = in a LOT (E02), BROKERAGE = brokerage started (E03). */
export type LinkChange = 'ALLOWED' | 'LOT' | 'BROKERAGE';

export interface NplMappingItem {
  bndCd: string;
  loanCtrtNo?: string;
  dbtrCd?: string;
  bndLotNo?: string;
  cltrAstCnt?: number;
  chgPsblCd?: LinkChange;
}

export interface NplMappingSearch {
  searchType: 'LOAN_CTRT_NO' | 'BND_CD' | 'DBTR_NM' | 'CUS_NUM';
  keyword?: string;
  linkedYn?: string;
}

export interface NplMappingCollateral {
  cltrAstCd: string;
  /** Credit Collateral Code at the creditor. */
  crdCltCd?: string;
  /** Credit Contract No. */
  lonCtrNum?: string;
  cltrAstTypeCd?: string;
  cltrAstTypeNm?: string;
  /** Collateral Category. */
  cltrAstLclsfNm?: string;
  /** Latest Appraised Value, in `crncCd`. */
  rcntCltrWrthAmt?: number;
  crncCd?: string;
  linkedBndCnt?: number;
}

export interface NplMappingDetail {
  bndCd: string;
  loanCtrtNo?: string;
  dbtrCd?: string;
  bndLotNo?: string;
  chgPsblCd?: LinkChange;
  collaterals?: NplMappingCollateral[];
}

const MAPPINGS = '/api/v1/npl-collateral-mappings';

export const searchNplMappings = (search: NplMappingSearch, query: PageQuery) =>
  apiGet<PageResponse<NplMappingItem>>(MAPPINGS, { ...search, ...query });
export const getNplMapping = (bndCd: string) =>
  apiGet<NplMappingDetail>(`${MAPPINGS}/${encodeURIComponent(bndCd)}`);
/**
 * Full list of linked collaterals; 409 MAP001 in a LOT, MAP002 brokerage started, NPL005 / CLT009 deletion waiting,
 * 400 MAP003 unknown collateral.
 */
export const saveNplMapping = (bndCd: string, cltrAstCds: string[]) =>
  apiPut<NplMappingDetail>(`${MAPPINGS}/${encodeURIComponent(bndCd)}`, { cltrAstCds });
