import { apiDownload, apiGet, apiPost, apiPut } from '@/api/common/api-utils';
import type { PageQuery, PageResponse } from '@/api/common/api-utils';
import type { TradeFile, TradeNpl, YesNo } from '@/api/trade/trade-api';

// Debt Purchase / Sale Brokerage contracts (/api/v1/{purchase|sale}-brokerage-contracts), Figma v0.8:
// VPA05020101 / VPA05020201 (list), …P01 (Edit), …P02 (Details). Consulting contracts are served by
// `trade-api` / `trade-contract-api`.

export type BrokerageKind = 'purchase' | 'sale';

export type ProgressCode =
  | 'DRAFTING'
  | 'IN_PROGRESS'
  | 'SALE_COMPLETED'
  | 'BROKERAGE_COMPLETED'
  | 'DISCONTINUED';

export type DocumentCode =
  | 'DRAFT_CONTRACT'
  | 'FINAL_CONTRACT'
  | 'EXTENSION_ANNEX'
  | 'SALE_RESULT'
  | 'FEE'
  | 'TERMINATION';

export type DayType = 'BIZ' | 'CAL';
export type BalanceTiming = 'SALE' | 'EXEC';

/** Row of the contract list; names are masked by the server, dates are `ddMMyyyy`. */
export interface BrokerageContractRow {
  srvcCtrtCd: string;
  srvcCtrtNo?: string;
  /** CTRT_DSPSL_MDT, CTRT_DBAS_ANX (master agreement annex), CTRT_PUR_MDT. */
  ctrtSeCd?: string;
  mbrNo?: string;
  mbrNm?: string;
  companyNm?: string;
  bndCd?: string;
  bndLotId?: string;
  bndLotCd?: string;
  crncCd?: string;
  prpPrc?: number;
  finalPrc?: number | null;
  ctrtEndDmy?: string;
  remainingDays?: number | null;
  progressLabelCd?: ProgressCode;
  documentCd?: DocumentCode | null;
  documentStatusCd?: string | null;
  /** Only for the Staff in Charge. */
  actionCd?: string | null;
  executedCopyYn?: YesNo;
  /** Extension annex being prepared: with `documentCd` EXTENSION_ANNEX the action applies to it. */
  openAnnexCd?: string | null;
  tkcgEmpNm?: string;
}

export interface BrokerageContractSearch {
  progressCds?: ProgressCode[];
  documentCd?: DocumentCode;
  mbrNo?: string;
  tkcgEmpNm?: string;
  keyword?: string;
  /** yyyy-MM-dd, by contract creation (acceptance) date. */
  ctrtFromDt?: string;
  ctrtToDt?: string;
}

export interface FeeTerms {
  feeYn?: YesNo;
  feeExmptRsn?: string;
  feeAmt?: number | null;
  crncCd?: string;
  vatInclYn?: YesNo;
  /** Amount not fixed: the fee is `feeRt` % of the final sale price. */
  feeUnfxYn?: YesNo;
  feeRt?: number | null;
  prAmtYn?: YesNo;
  prAmtAmt?: number | null;
  prAmtRt?: number | null;
  prAmtPayDayCnt?: number | null;
  prAmtDaySeCd?: DayType;
  balncPayTmCd?: BalanceTiming;
  balncPayDayCnt?: number | null;
  balncDaySeCd?: DayType;
  payTermNote?: string;
  feeMngId?: string;
  estimatedFee?: number | null;
  minFeeAmt?: number | null;
}

export interface ContractFeeInstallment {
  feeId: string;
  feeSeq?: number;
  /** PRAMT advance, BALNC balance or single payment. */
  feeSeCd?: string;
  crncCd?: string;
  fee?: number;
  feePayTermDmy?: string;
  feeRcptYn?: YesNo;
  feeRcptIdntyDmy?: string;
  /** [Paid] can be pressed. */
  enabled?: boolean;
}

export interface SaleResult {
  rltrPrc?: number | null;
  trdCnclsDt?: string;
  dlvrCmptnDt?: string;
  buyerNm?: string;
  tradeContractFile?: TradeFile | null;
  registered?: boolean;
}

export interface ContractTermination {
  terminationDocNo?: string;
  endRsnCd?: string;
  docStatusCd?: string;
  atrzEmpNo?: string;
  atrzEmpNm?: string;
  sgntrEmpNm?: string;
  sgnAprvDt?: string;
  executedCopy?: TradeFile | null;
  endDmy?: string;
}

export interface BrokerageContract {
  srvcCtrtCd: string;
  srvcCtrtNo?: string;
  ctrtSeCd?: string;
  baseCtrtNo?: string;
  ctrtSttsCd?: string;
  mbrNo?: string;
  mbrNm?: string;
  companyNm?: string;
  tkcgEmpNo?: string;
  tkcgEmpNm?: string;
  /** Approver of the draft, stored with the contract. */
  atrzEmpNo?: string;
  atrzEmpNm?: string;
  sgntrEmpNo?: string;
  sgntrEmpNm?: string;
  sgnAprvDt?: string;
  sgnRqstDt?: string;
  executedCopy?: TradeFile | null;
  ctrtCnclsDmy?: string;
  ctrtBgngDmy?: string;
  ctrtEndDmy?: string;
  remainingDays?: number | null;
  extensionCount?: number;
  crncCd?: string;
  prpPrc?: number;
  rltrPrc?: number;
  purchasePrice?: number | null;
  purchasePriceLabelCd?: 'FINAL' | 'DESIRED';
  ctrDocNum?: string;
  progressLabelCd?: ProgressCode;
  documentCd?: DocumentCode | null;
  documentStatusCd?: string | null;
  currentStep?: number;
  npls?: TradeNpl[];
  feeTerms?: FeeTerms | null;
  feePayments?: {
    skipped?: boolean;
    allPaid?: boolean;
    items?: ContractFeeInstallment[];
  } | null;
  saleResult?: SaleResult | null;
  termination?: ContractTermination | null;
  discontinuation?: { reason?: string; discontinuedDt?: string } | null;
  openAtrzHstryId?: string;
  availableActions?: string[];
}

export interface BrokerageMember {
  mbrNo?: string;
  mbrNm?: string;
  mbrTypeCd?: string;
  telno?: string;
  orgnzNm?: string;
  rprsvNm?: string;
  identity?: { uiiSeNm?: string; uiiNo?: string } | null;
  currentAddress?: MemberAddress | null;
  permanentAddress?: MemberAddress | null;
  corporate?: { headOfficeAddress?: MemberAddress | null } | null;
  legalRepresentative?: { fullNm?: string } | null;
}

interface MemberAddress {
  daddr?: string;
  distNm?: string;
  mctpvNm?: string;
}

export interface ContractChange {
  no: number;
  chgDt?: string;
  chgItemCd?: string;
  chgItemNm?: string;
  bfrVal?: string;
  aftVal?: string;
  bfrNm?: string;
  aftNm?: string;
  chgByNm?: string;
}

/** Body of [Save]; `feeYn` sent replaces the whole fee block. */
export interface SaveContractDraftRequest {
  ctrDocNum?: string;
  atrzEmpNo?: string;
  feeYn?: YesNo;
  feeExmptRsn?: string;
  feeMngId?: string;
  feeAmt?: number;
  vatInclYn?: YesNo;
  feeUnfxYn?: YesNo;
  feeRt?: number;
  prAmtYn?: YesNo;
  prAmtAmt?: number;
  prAmtRt?: number;
  prAmtPayDayCnt?: number;
  prAmtDaySeCd?: DayType;
  balncPayTmCd?: BalanceTiming;
  balncPayDayCnt?: number;
  balncDaySeCd?: DayType;
  payTermNote?: string;
}

export interface ExecutedCopyRequest {
  fileUnqId: string;
  sgntrEmpNo: string;
  /** yyyy-MM-dd */
  sgnAprvDt: string;
}

const base = (kind: BrokerageKind) => `/api/v1/${kind}-brokerage-contracts`;
const contract = (kind: BrokerageKind, id: string) => `${base(kind)}/${encodeURIComponent(id)}`;

export const getBrokerageContracts = (
  kind: BrokerageKind,
  search: BrokerageContractSearch,
  page: PageQuery,
) => apiGet<PageResponse<BrokerageContractRow>>(base(kind), { ...search, ...page });

export const downloadBrokerageContractsExcel = (
  kind: BrokerageKind,
  params: BrokerageContractSearch & Partial<PageQuery>,
) => apiDownload(`${base(kind)}/excel`, `${kind}-brokerage-contracts.xlsx`, params);

export const getBrokerageContract = (kind: BrokerageKind, id: string) =>
  apiGet<BrokerageContract>(contract(kind, id));

export const getBrokerageContractMember = (kind: BrokerageKind, id: string) =>
  apiGet<BrokerageMember>(`${contract(kind, id)}/member`);

export const getBrokerageContractChanges = (kind: BrokerageKind, id: string, page: number) =>
  apiGet<PageResponse<ContractChange>>(`${contract(kind, id)}/change-histories`, {
    page,
    size: 10,
  });

export const saveBrokerageContractDraft = (
  kind: BrokerageKind,
  id: string,
  body: SaveContractDraftRequest,
) => apiPut<BrokerageContract>(contract(kind, id), body);

/** Sends the draft (or the termination confirmation) to the approver stored with it; no body. */
export const requestBrokerageApproval = (
  kind: BrokerageKind,
  id: string,
  target: 'draft' | 'termination',
) =>
  apiPost<unknown>(
    `${contract(kind, id)}/${target === 'draft' ? 'approval' : 'termination/approval'}`,
  );

export const uploadExecutedCopy = (kind: BrokerageKind, id: string, body: ExecutedCopyRequest) =>
  apiPost<unknown>(`${contract(kind, id)}/executed-copy`, body);

export const discontinueBrokerageContract = (kind: BrokerageKind, id: string, reason: string) =>
  apiPost<unknown>(`${contract(kind, id)}/discontinuation`, { reason });

/** [Paid]; the payment date is today when left out. */
export const confirmBrokerageFee = (kind: BrokerageKind, id: string, feeId: string) =>
  apiPost<unknown>(`${contract(kind, id)}/fees/${encodeURIComponent(feeId)}/receipt`, {});
