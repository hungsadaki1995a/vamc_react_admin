import { apiGet, apiPost, apiPut, downloadListExcel } from '@/api/common/api-utils';
import type { PageQuery, PageResponse } from '@/api/common/api-utils';
import type { TradeFile, TradeNpl, YesNo } from '@/api/trade/trade-api';
import { SYS_PAGE_SIZE } from '@/config/sys-constants';

// Debt Purchase / Sale Brokerage contracts (/api/v1/{purchase|sale}-brokerage-contracts), Figma v0.8:
// VPA05020101 / VPA05020201 (list), …P01 (Edit), …P02 (Details). The calls on one contract that every service
// shares also take 'consulting' (its own list and types are in `consulting-contract-api`).

export type BrokerageKind = 'purchase' | 'sale';
export type ContractKind = BrokerageKind | 'consulting';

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
/** After the sale contract (brokerage), after the report approval (consulting) or after the execution. */
export type BalanceTiming = 'SALE' | 'EXEC' | 'RPT';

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
  ctrtSttsCd?: string;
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

/** Sale result registered on the purchase brokerage contract of the same NPL. */
export interface PurchaseResult {
  srvcCtrtCd?: string;
  srvcCtrtNo?: string;
  crncCd?: string;
  /** Left out when one contract is on a LOT and the other on a single NPL of it. */
  rltrPrc?: number | null;
  trdCnclsDt?: string;
}

export interface SaleResult {
  rltrPrc?: number | null;
  trdCnclsDt?: string;
  dlvrCmptnDt?: string;
  buyerNm?: string;
  tradeContractFile?: TradeFile | null;
  registered?: boolean;
  registeredAt?: string;
  /** The values can still be changed: in progress and, once registered, the fee not collected in full. */
  editable?: boolean;
  /**
   * Sale brokerage only: the NPL was bought through this purchase contract. It prefills the sale result, and the
   * contract can then only be closed as Completed.
   */
  purchaseResult?: PurchaseResult | null;
}

export interface ContractTermination {
  terminationDocNo?: string;
  /** CMPL fulfilled, CNCL early termination, EXPR expired. */
  endRsnCd?: string;
  docStatusCd?: string;
  /** The draft can be started or changed (once the contract has its document number). */
  editable?: boolean;
  atrzEmpNo?: string;
  atrzEmpNm?: string;
  sgnRqstDt?: string;
  sgntrEmpNo?: string;
  sgntrEmpNm?: string;
  sgnAprvDt?: string;
  /** Sent to the member for signing. */
  draftDocument?: TradeFile | null;
  executedCopy?: TradeFile | null;
  /** End Date typed on the draft of a sale contract. */
  endDmy?: string;
  /** False when discontinued before the final contract: the draft approval closes the contract. */
  finalBlockShown?: boolean;
  fulfilledAllowed?: boolean;
}

/** Annex listed on its contract; the rest is read from the annex itself (it is a contract of its own). */
export interface ContractAnnexRow {
  srvcCtrtCd: string;
  anxPrpsCd?: string;
  ctrtSttsCd?: string;
  extensionNo?: number | null;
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
  /** Sent to the member for signing. */
  draftDocument?: TradeFile | null;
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
    total?: { feeAmt?: number | null } | null;
  } | null;
  saleResult?: SaleResult | null;
  termination?: ContractTermination | null;
  discontinuation?: { reason?: string; discontinuedDt?: string; discontinuedByNm?: string } | null;
  /** Sale brokerage: [Extension Annex] can be created now; why not, and from when. */
  extensionAvailable?: boolean;
  extensionBlockedCd?: string | null;
  extensionOpenDt?: string | null;
  /** An extension annex: which one it is, and the terms before it. */
  extensionNo?: number | null;
  anxPrpsCd?: string;
  bfrPrpPrc?: number | null;
  bfrCtrtEndDmy?: string;
  annexes?: ContractAnnexRow[];
  openAtrzHstryId?: string;
  availableActions?: string[];
}

export interface BrokerageMember {
  mbrNo?: string;
  mbrNm?: string;
  mbrTypeCd?: string;
  telno?: string;
  emlAddr?: string;
  orgnzNm?: string;
  /** Business registration number of an organization. */
  orgnzBrno?: string;
  rprsvNm?: string;
  identity?: {
    uiiSeNm?: string;
    uiiNo?: string;
    uiiIssuInstNm?: string;
    uiiIssuDt?: string;
  } | null;
  currentAddress?: MemberAddress | null;
  permanentAddress?: MemberAddress | null;
  corporate?: { orgnzBrno?: string; headOfficeAddress?: MemberAddress | null } | null;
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
  /** Changed sale price of an extension annex. */
  prpPrc?: number;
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
  /** Consulting: contract date (yyyy-MM-dd), consultant and the account the fee is paid to. */
  ctrtBgngDt?: string;
  cnsltEmpNo?: string;
  feeBnkNam?: string;
  feeAccNum?: string;
}

export interface ExecutedCopyRequest {
  fileUnqId: string;
  sgntrEmpNo: string;
  /** yyyy-MM-dd */
  sgnAprvDt: string;
}

const base = (kind: ContractKind) =>
  kind === 'consulting' ? '/api/v1/consulting-contracts' : `/api/v1/${kind}-brokerage-contracts`;
const contract = (kind: ContractKind, id: string) => `${base(kind)}/${encodeURIComponent(id)}`;

export const getBrokerageContracts = (
  kind: BrokerageKind,
  search: BrokerageContractSearch,
  page: PageQuery,
) => apiGet<PageResponse<BrokerageContractRow>>(base(kind), { ...search, ...page });

export const downloadBrokerageContractsExcel = (
  kind: BrokerageKind,
  params: BrokerageContractSearch & Partial<PageQuery>,
) =>
  downloadListExcel(
    `${base(kind)}/excel`,
    kind === 'purchase'
      ? 'Purchase Brokerage Contract Management'
      : 'Sale Brokerage Contract Management',
    params,
  );

export const getBrokerageContract = (kind: BrokerageKind, id: string) =>
  apiGet<BrokerageContract>(contract(kind, id));

export const getBrokerageContractMember = (kind: ContractKind, id: string) =>
  apiGet<BrokerageMember>(`${contract(kind, id)}/member`);

export const getBrokerageContractChanges = (kind: ContractKind, id: string, page: number) =>
  apiGet<PageResponse<ContractChange>>(`${contract(kind, id)}/change-histories`, {
    page,
    size: SYS_PAGE_SIZE,
  });

export const saveBrokerageContractDraft = (
  kind: ContractKind,
  id: string,
  body: SaveContractDraftRequest,
) => apiPut<BrokerageContract>(contract(kind, id), body);

/** Sends the draft (or the termination confirmation) to the approver stored with it; no body. */
export const requestBrokerageApproval = (
  kind: ContractKind,
  id: string,
  target: 'draft' | 'termination',
) =>
  apiPost<unknown>(
    `${contract(kind, id)}/${target === 'draft' ? 'approval' : 'termination/approval'}`,
  );

export const uploadExecutedCopy = (kind: ContractKind, id: string, body: ExecutedCopyRequest) =>
  apiPost<unknown>(`${contract(kind, id)}/executed-copy`, body);

/** Document the member downloads to sign, while the contract (or annex) awaits the signature. */
export const uploadSignDocument = (kind: ContractKind, id: string, fileUnqId: string) =>
  apiPost<unknown>(`${contract(kind, id)}/draft-document`, { fileUnqId });

export const discontinueBrokerageContract = (kind: ContractKind, id: string, reason: string) =>
  apiPost<unknown>(`${contract(kind, id)}/discontinuation`, { reason });

// ── Sale result (purchase and sale brokerage) ─────────────────────────────────

export interface SaleResultRequest {
  rltrPrc?: number;
  /** yyyy-MM-dd */
  trdCnclsDt?: string;
  /** Handover date, yyyy-MM-dd; purchase only. */
  dlvrCmptnDt?: string;
  /** Sale only. */
  buyerNm?: string;
  /** File group of the sale contract; [Save] removes the stored file when left out. */
  trdCtrtFileUnqId?: string;
}

/** [Save] of the sale result: stores the values, changes no status. */
export const saveSaleResult = (kind: BrokerageKind, id: string, body: SaleResultRequest) =>
  apiPut<BrokerageContract>(`${contract(kind, id)}/sale-result`, body);

/** [Register Sale Result]: Sale Completed and the fee request mailed (sale: NPLs sold too). */
export const registerSaleResult = (kind: BrokerageKind, id: string, body: SaleResultRequest) =>
  apiPost<BrokerageContract>(`${contract(kind, id)}/sale-result/registration`, body);

// ── Extension annex (sale brokerage only) ─────────────────────────────────────

/** [Extension Annex]: the annex is then edited like a contract, under its own code. */
export const createExtensionAnnex = (id: string) =>
  apiPost<{ srvcCtrtCd: string }>(`${contract('sale', id)}/annexes`, {});

// ── Termination confirmation ──────────────────────────────────────────────────

export interface TerminationRequest {
  endRsnCd?: string;
  atrzEmpNo?: string;
  /** yyyy-MM-dd; sale only. */
  endDt?: string;
}

export const saveTermination = (kind: ContractKind, id: string, body: TerminationRequest) =>
  apiPut<BrokerageContract>(`${contract(kind, id)}/termination`, body);

export const uploadTerminationCopy = (kind: ContractKind, id: string, body: ExecutedCopyRequest) =>
  apiPost<unknown>(`${contract(kind, id)}/termination/executed-copy`, body);

/** Termination record the member downloads to sign, while it awaits the signature. */
export const uploadTerminationSignDocument = (kind: ContractKind, id: string, fileUnqId: string) =>
  apiPost<unknown>(`${contract(kind, id)}/termination/draft-document`, { fileUnqId });

/** [Paid]; the payment date (yyyy-MM-dd) is today when left out. */
export const confirmBrokerageFee = (
  kind: ContractKind,
  id: string,
  feeId: string,
  paidDt?: string,
) =>
  apiPost<unknown>(
    `${contract(kind, id)}/fees/${encodeURIComponent(feeId)}/receipt`,
    paidDt ? { paidDt } : {},
  );
