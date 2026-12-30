import i18n from '@/lib/i18n';
import { apiClient } from '@/lib/api/client';
import { apiDelete, apiDownload, apiGet, apiPost, apiPut } from '@/api/common/api-utils';
import type { PageQuery, PageResponse } from '@/api/common/api-utils';
import { openAttachment } from '@/api/common/attachment-api';

// Online Auction Management API — AuctionController (/api/v1/auctions), BidderController (/api/v1/bidders),
// LiveAuctionController (/api/v1/live-auctions); screens VPA06050101 (Auction Registration), VPA06050201
// (Bidder Management), VPA06050301 (Live Auction Management) and their popups.

type YesNo = 'Y' | 'N';

/** AUCTN_STTS_CD: RD ready, AN announced, IP in progress, PS paused, CL closed, AW awarded, WP awaiting payment,
 * ST settled, DF defaulted, FL failed, PR pending re-auction, CN cancelled. */
export type AuctionStatus =
  | 'RD'
  | 'AN'
  | 'IP'
  | 'PS'
  | 'CL'
  | 'AW'
  | 'WP'
  | 'ST'
  | 'DF'
  | 'FL'
  | 'PR'
  | 'CN';
/** AUCTN_PBANC_STTS_CD (notice approval): DR not requested, RQ in approval, AP approved, RJ rejected. */
export type AuctionApprovalStatus = 'DR' | 'RQ' | 'AP' | 'RJ';
/** AUCTN_TYPE: EN English, SL sealed bid, DT Dutch, RE re-auction. */
export type AuctionType = 'EN' | 'SL' | 'DT' | 'RE';
/** GNB general, PXB proxy. */
export type AuctionBidType = 'GNB' | 'PXB';
/** Notice status: OPEN = displayed and the notice start is reached, CLOSED = the auction ended. */
export type NoticeStatus = 'DRAFT' | 'OPEN' | 'CLOSED';
/** What the signed-in employee may do with the notice approval. */
export type AuctionApprovalAction = 'REQUEST' | 'APPROVE' | 'REJECT';

// ── Files of the auction popups (AuctionFileController) ──────────────────────

/** A stored file of an auction or a bidder. */
export interface AuctionFile {
  fileUnqId: string;
  fileSeq: number;
  /** `<uuid>_<original>`. */
  fileNm: string;
  fileSz?: number;
  downloadUrl?: string;
  previewUrl?: string;
}

export type AuctionFileKind = 'THUMBNAIL' | 'DOCUMENT' | 'BIDDER';

/** File changes sent with the save of a popup; left out = the files stay. */
export interface FileChangeRequest {
  /** Group answered by `uploadAuctionFiles`. */
  addedFileUnqId?: string;
  removedFileSeqs?: number[];
}

/** Uploads files into a new draft group, used once a save sends its id. */
export async function uploadAuctionFiles(kind: AuctionFileKind, files: File[]): Promise<string> {
  const body = new FormData();
  files.forEach((file) => body.append('files', file));
  const { data } = await apiClient.post<{ data?: { fileUnqId: string } }>(
    '/api/v1/auction-files',
    body,
    { params: { kind } },
  );
  if (!data.data) throw new Error(i18n.t('messages.api.uploadNoFileGroup'));
  return data.data.fileUnqId;
}

/** The original part of a stored name. */
export function auctionFileName(file: Pick<AuctionFile, 'fileNm'>): string {
  return file.fileNm.replace(/^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}_/i, '');
}

export const downloadAuctionFile = (file: AuctionFile) =>
  apiDownload(
    `/api/v1/attachments/${file.fileUnqId}/${file.fileSeq}/download`,
    auctionFileName(file),
  );

// ── Auction Registration (AuctionController) ─────────────────────────────────

/** Latest cycle of one auction. Empty fields are omitted by the server. */
export interface AuctionItem {
  /** AUC-YY-SSSS-NN, issued at the approval; holds the notice number until then. */
  auctnNo: string;
  /** NTC-YY-SSSS, issued on the first save. Empty for auctions of the old numbering. */
  ntcNo?: string;
  /** NN of the auction number: 1 for a new notice, +1 for each re-notice. */
  auctnCycl?: number;
  /** Re-notice: the auction it repeats. */
  prntAuctnNo?: string;
  auctnNm: string;
  auctnType?: AuctionType;
  auctnBidType?: AuctionBidType;
  auctnSttsCd?: AuctionStatus;
  pbancSttsCd?: AuctionApprovalStatus;
  picNm?: string;
  noticeSttsCd?: NoticeStatus;
  /** Shown on the user site from the notice start. */
  expsrYn?: YesNo;
  /** Pre-display check: posted on the National Asset Auction Portal. */
  prtlPstgCnfmYn?: YesNo;
  /** Pre-display check: the Auction Rules and Notice are attached. */
  auctnDcmntCnfmYn?: YesNo;
  /** Posted on the user main page. */
  mainPstgYn?: YesNo;
  bndCd?: string;
  bndNm?: string;
  cltrAstCd?: string;
  cltrAstNm?: string;
  /** Appraised value. */
  apprc?: number;
  /** Starting price (= minimum bid price when registered). */
  bgngPrc?: number;
  lowstBidPrc?: number;
  /** Bid increment. */
  lowstBidUntprc?: number;
  /** Deposit rate, percent of the minimum bid price. */
  granteAmtRt?: number;
  /** Participation fee, 0 = none. */
  ptcpFeeAmt?: number;
  crncCd?: string;
  /** YYYY-MM-DD. */
  pbancBgngDate?: string;
  /** Notice start, YYYY-MM-DDTHH:mm:ss. */
  pbancBgngDt?: string;
  /** YYYY-MM-DD. */
  pbancEndDate?: string;
  /** Application deadline; empty = none. YYYY-MM-DDTHH:mm:ss, Vietnam time. */
  aplyEndDt?: string;
  auctnBgngDt?: string;
  auctnEndDt?: string;
  /** Actual start / end of the live session. */
  actlBgngDt?: string;
  actlEndDt?: string;
  /** Image address of the auctions registered before the thumbnail file. */
  infoRlsUrlAddr?: string;
  /** Detail only. */
  thumbnailFiles?: AuctionFile[];
  /** Auction Rules and Notice; detail only. */
  documentFiles?: AuctionFile[];
  /** Detail only. */
  infoRlsCn?: string;
  /** Auction Completed at; `auctnSttsCd` keeps the result (won, failed, suspended). */
  cmptnDt?: string;
  /** Reason of the suspension. */
  itrpRsn?: string;
  /** Approval session of the notice; empty before the first request. */
  atrzHstryId?: string;
  approverEmpNo?: string;
  /** Members who applied / with Participation Confirmed. */
  bidderCount?: number;
  confirmedCount?: number;
  /** Detail only. */
  editable?: boolean;
  /** Approved and not ended: Additional Information and Notice Posting can be edited. */
  postingEditable?: boolean;
  deletable?: boolean;
  approvalActions?: AuctionApprovalAction[];
  crtDt?: string;
  crtByNm?: string;
  mdfcnDt?: string;
  mdfcnByNm?: string;
}

export type AuctionSearchType = 'AUCTN_NM' | 'AUCTN_NO' | 'NTC_NO';

/** Notice filters shared by the three lists. */
export interface NoticeSearch {
  noticeSttsCd?: string;
  /** Notice start on or after / auction end on or before, YYYY-MM-DD. */
  noticeFromDate?: string;
  noticeToDate?: string;
}

export interface AuctionSearch extends NoticeSearch {
  /** Auction start from / to (inclusive), YYYY-MM-DD. */
  auctnFromDate?: string;
  auctnToDate?: string;
  auctnSttsCds?: string[];
  pbancSttsCd?: string;
  auctnType?: string;
  /** Field matched by `keyword`. */
  searchType?: AuctionSearchType;
  /** Partial match (≤ 100). */
  keyword?: string;
  /** Admin Home My Pending Tasks filter code (`GET /api/v1/dashboard/tasks` `listParams.taskCd`). */
  taskCd?: string;
}

/** Body of register / edit (AuctionRequest). */
export interface AuctionRequest {
  /** Re-notice only: the failed, suspended or defaulted auction it repeats (same NPL and collateral). */
  prntAuctnNo?: string;
  /** ≤ 500. */
  auctnNm: string;
  auctnType: AuctionType;
  auctnBidType?: AuctionBidType;
  /** ≤ 100. */
  picNm?: string;
  mainPstgYn?: YesNo;
  /** KN + 8 digits. */
  bndCd: string;
  /** Must be linked to the NPL. */
  cltrAstCd?: string;
  apprc?: number;
  /** > 0; also the starting price. */
  lowstBidPrc: number;
  /** > 0. */
  lowstBidUntprc?: number;
  /** 0–100, two decimals. */
  granteAmtRt?: number;
  /** Participation fee, 0 = none; left out = the stored fee stays. */
  ptcpFeeAmt?: number;
  /** ISO 4217, default VND. */
  crncCd?: string;
  /** YYYY-MM-DDTHH:mm:ss. */
  pbancBgngDt: string;
  pbancEndDate?: string;
  /** YYYY-MM-DDTHH:mm:ss, after the notice start, at least 3 business days before the auction start date. */
  aplyEndDt: string;
  /** YYYY-MM-DDTHH:mm:ss. */
  auctnBgngDt: string;
  /** At least 15 minutes after the start. */
  auctnEndDt: string;
  /** ≤ 20000. */
  infoRlsCn?: string;
  thumbnail?: FileChangeRequest;
  documents?: FileChangeRequest;
}

/** Edit of an approved auction: Additional Information and Notice Posting. */
export interface AuctionPostingRequest {
  prtlPstgCnfmYn: YesNo;
  /** Y needs an attached document. */
  auctnDcmntCnfmYn: YesNo;
  /** Y needs both checks. */
  expsrYn: YesNo;
  /** Left out = cleared. */
  infoRlsCn?: string;
  thumbnail?: FileChangeRequest;
  documents?: FileChangeRequest;
}

export type CollateralSearchType = 'CLTR_AST_CD' | 'CLTR_AST_NM';

/** Row of the Collateral Search popup (GET /auctions/lookups/collateral-search). */
export interface CollateralSearchItem {
  cltrAstCd: string;
  cltrAstNm?: string;
  cltrAstEngNm?: string;
  /** Linked NPLs; one of them is registered with the auction. */
  bndCds?: string[];
  selectable: boolean;
  /** Why it cannot be selected. */
  blockRsnCd?: 'LOCKED' | 'NO_NPL';
}

export interface CollateralSearch {
  searchType?: CollateralSearchType;
  /** Partial match. */
  keyword?: string;
}

/** Collateral linked to an NPL (GET /auctions/lookups/collaterals). */
export interface AuctionCollateral {
  cltrAstCd: string;
  cltrAstNm?: string;
  cltrAstEngNm?: string;
}

/** Error codes the register / edit form shows under a field. */
export const AUCTION_ERRORS = {
  unknownNpl: 'AUC004',
  collateralNotLinked: 'AUC005',
  nplHasOpenAuction: 'AUC006',
  renoticeNotAllowed: 'AUC012',
  collateralLocked: 'AUC016',
} as const;

/** Schedule errors (E02, E03, E04), shown in a dialog. */
export const AUCTION_SCHEDULE_ERRORS = {
  deadlineBeforeNotice: 'AUC013',
  deadlineTooLate: 'AUC014',
  auctionTooShort: 'AUC015',
} as const;

/** Display Y after the application deadline (E05), shown in a dialog. */
export const AUCTION_DISPLAY_LATE_ERROR = 'AUC021';

/** Approval process of the auction notice; the approver holds step 2. */
export const AUCTION_APPROVAL_PROCESS = 'PROC_AUCTN_PBANC';

const AUCTIONS = '/api/v1/auctions';
const auction = (auctnNo: string) => `${AUCTIONS}/${encodeURIComponent(auctnNo)}`;

export const getAuctions = (search: AuctionSearch, query: PageQuery) =>
  apiGet<PageResponse<AuctionItem>>(AUCTIONS, { ...search, ...query });

export const getAuction = (auctnNo: string) => apiGet<AuctionItem>(auction(auctnNo));

export const createAuction = (request: AuctionRequest) => apiPost<AuctionItem>(AUCTIONS, request);

export const updateAuction = (auctnNo: string, request: AuctionRequest) =>
  apiPut<AuctionItem>(auction(auctnNo), request);

export const updateAuctionPosting = (auctnNo: string, request: AuctionPostingRequest) =>
  apiPut<AuctionItem>(`${auction(auctnNo)}/notice-posting`, request);

/** All or nothing: only ready auctions without bidders whose approval is not requested / rejected. */
export const deleteAuctions = (auctnNos: string[]) => apiDelete<number>(AUCTIONS, { auctnNos });

/** Same conditions as the list, up to 10,000 rows. */
export const downloadAuctionsExcel = (search: AuctionSearch) =>
  apiDownload(`${AUCTIONS}/excel`, 'auctions.xlsx', search);

export const getAuctionCollaterals = (bndCd: string) =>
  apiGet<AuctionCollateral[]>(`${AUCTIONS}/lookups/collaterals`, { bndCd }, []);

/** Every collateral by code; `selectable` is false for the locked ones. */
export const searchAuctionCollaterals = (search: CollateralSearch, query: PageQuery) =>
  apiGet<PageResponse<CollateralSearchItem>>(`${AUCTIONS}/lookups/collateral-search`, {
    ...search,
    ...query,
  });

export type RenoticeSearch = Pick<AuctionSearch, 'searchType' | 'keyword'>;

/** Auctions a re-notice may repeat: ended without a sale and not repeated yet. */
export const getRenoticeCandidates = (search: RenoticeSearch, query: PageQuery) =>
  apiGet<PageResponse<AuctionItem>>(`${AUCTIONS}/lookups/renotice`, { ...search, ...query });

/** Sends the notice to the approver (ready auction, approval not requested / rejected). */
export const requestAuctionApproval = (auctnNo: string, approverEmpNo: string) =>
  apiPost<AuctionItem>(`${auction(auctnNo)}/approval`, { approverEmpNo });

// ── Bidder Management (BidderController) ─────────────────────────────────────

/** DCMNT_RCPT_STTS_CD: NR not received, RC received. */
export type BidderDocumentStatus = 'NR' | 'RC';
/** Deposit processing: RP refund pending, RF refund completed, FF forfeited, CV contract deposit conversion. */
export type DepositProcessing = 'RP' | 'RF' | 'FF' | 'CV';
/** GRAMT_PRCS_SE_CD: UN unpaid, PA paid, then the processing. */
export type BidderDepositStatus = 'UN' | 'PA' | DepositProcessing;
/** QLFC_STTS_CD: AP applied, AV approved, DQ not approved, WD withdrawn. */
export type BidderQualification = 'AP' | 'AV' | 'DQ' | 'WD';
/** PTCP_RSLT_CD: AB absent, FR forced removal, BW bid withdrawn, AD award declined. */
export type BidderParticipationResult = 'AB' | 'FR' | 'BW' | 'AD';
/** EDIT_APPROVAL: steps 1 and 2; CHANGE_PROCESSING: step 3. The server also lists its single-step actions. */
export type BidderAction = 'EDIT_APPROVAL' | 'WITHDRAW' | 'CHANGE_PROCESSING' | 'DEPOSIT_REFUND';
/** Actions of the live session, run through LiveAuctionController. */
export type LiveBidderAction = 'REMOVE' | 'RE_ENTER';

/** One participation application. */
export interface BidderItem {
  bdrNo: string;
  auctnNo: string;
  mbrNo?: string;
  lgnId?: string;
  aplcntNm?: string;
  /** Detail only: P individual, O institution / organization, F foreigner. */
  mbrTypeCd?: string;
  /** Detail only: T temporary, G general, F full member. */
  mbrGrdCd?: string;
  aplcntTelno?: string;
  aplcntEmlAddr?: string;
  dcmntAplyDt?: string;
  dcmntRcptSttsCd?: BidderDocumentStatus;
  dcmntRcptDt?: string;
  gramtPrcsSeCd?: BidderDepositStatus;
  /** Empty = the deposit is only held or not paid. */
  dpstPrcsCd?: DepositProcessing;
  grnteAmt?: number;
  grntePayDt?: string;
  grntePrcsDt?: string;
  grntePrcsRsn?: string;
  /** The deposit waits for [Refund Completed]. */
  refundPending?: boolean;
  /** Identity checked at; empty = not checked. */
  idntyCnfmDt?: string;
  /** Participation fee to pay; empty or 0 = none. */
  ptcpFeeAmt?: number;
  /** Participation fee confirmed at; empty = not paid. */
  ptcpFeePayDt?: string;
  /** YYYY-MM-DD. */
  wthdrRqstDt?: string;
  wthdrRsn?: string;
  /** Last day to refund a deposit that became Refund Pending, YYYY-MM-DD. */
  grnteRfndDueDt?: string;
  /** Empty = none of them. */
  ptcpRsltCd?: BidderParticipationResult;
  ptcpRsltDt?: string;
  qlfcSttsCd?: BidderQualification;
  aprvDt?: string;
  dqRsn?: string;
  dqDt?: string;
  bidCount?: number;
  /** Entered the Bidding Room at least once. */
  entered?: boolean;
  /** Detail only: Submitted Documents, highest valid bid, won the auction. */
  documentFiles?: AuctionFile[];
  highestBid?: number;
  winner?: boolean;
  auctnSttsCd?: AuctionStatus;
  availableActions?: (BidderAction | LiveBidderAction)[];
}

export type BidderSearchType = 'APLCNT_NM' | 'BDR_NO' | 'LGN_ID';

export interface BidderSearch {
  qlfcSttsCd?: string;
  /** Field matched by `keyword`. */
  searchType?: BidderSearchType;
  /** Partial match. */
  keyword?: string;
}

/** Bidder Status Summary of one auction. */
export interface BidderStatusSummary {
  appliedCount: number;
  pendingCount: number;
  confirmedCount: number;
  notApprovedCount: number;
  withdrawnCount: number;
}

/** Auction board shared by Bidder Management and Live Auction Management. */
export interface AuctionBoardSearch extends NoticeSearch {
  /** Default on the server: every status after the notice is posted. */
  auctnSttsCds?: string[];
  /** Field matched by `keyword`. */
  searchType?: AuctionSearchType;
  /** Partial match (≤ 100). */
  keyword?: string;
  /** Admin Home My Pending Tasks filter code (`GET /api/v1/dashboard/tasks` `listParams.taskCd`). */
  taskCd?: string;
}

const BIDDERS = '/api/v1/bidders';
const bidder = (bdrNo: string) => `${BIDDERS}/${encodeURIComponent(bdrNo)}`;

export const getBidderAuctions = (search: AuctionBoardSearch, query: PageQuery) =>
  apiGet<PageResponse<AuctionItem>>(`${BIDDERS}/auctions`, { ...search, ...query });

export const getBiddersByAuction = (auctnNo: string, search: BidderSearch, query: PageQuery) =>
  apiGet<PageResponse<BidderItem>>(`${BIDDERS}/auctions/${encodeURIComponent(auctnNo)}/bidders`, {
    ...search,
    ...query,
  });

export const getBidderSummary = (auctnNo: string) =>
  apiGet<BidderStatusSummary>(`${BIDDERS}/auctions/${encodeURIComponent(auctnNo)}/summary`);

/** Identity document or business registration of an applicant. */
export interface BidderDocument {
  number?: string;
  issuingAuthority?: string;
  /** dd/MM/yyyy. */
  issueDate?: string;
}

/** Application form (08-BĐG) as the bidder agreed to it. */
export interface BidderApplication {
  bdrNo: string;
  pldgAgreDt?: string;
  /** false = older application: only the name, phone and e-mail are as submitted, the rest is the current profile. */
  asSubmitted?: boolean;
  applicant?: {
    /** P individual, O institution / organization, F foreigner. */
    memberType?: string;
    name?: string;
    address?: string;
    phone?: string;
    email?: string;
    representativeName?: string;
    /** Of the member, or of the legal representative. */
    identity?: BidderDocument;
    businessRegistration?: BidderDocument;
  };
  auctnNo?: string;
  auctnNm?: string;
  bndCd?: string;
  bndNm?: string;
  /** Creditor the NPL was purchased from. */
  crdtrNm?: string;
  lowstBidPrc?: number;
  crncCd?: string;
}

export const getBidderApplication = (bdrNo: string) =>
  apiGet<BidderApplication>(`${bidder(bdrNo)}/application`);

/** Changes of one bidder, newest first. */
export const getBidderHistory = (bdrNo: string) =>
  apiGet<AuctionChange[]>(`${bidder(bdrNo)}/history`);

/** All or nothing: every bidder must be Refund Pending. Answers the number refunded. */
export const refundBidderDeposits = (auctnNo: string, bdrNos: string[]) =>
  apiPost<number>(`${BIDDERS}/auctions/${encodeURIComponent(auctnNo)}/deposits/refund`, { bdrNos });

export const getBidder = (bdrNo: string) => apiGet<BidderItem>(bidder(bdrNo));

/** Input of the Bidder Detail popup, saved at once; a field left out is unchanged. */
export type DepositChangeReasonType = 'FM' | 'AE';

export interface BidderSaveRequest {
  identityChecked?: boolean;
  /** true needs a file in Submitted Documents. */
  documentSubmitted?: boolean;
  depositPaid?: boolean;
  feePaid?: boolean;
  documents?: FileChangeRequest;
  /** Until the application deadline; reason ≤ 1000. */
  withdrawal?: { wthdrRqstDt?: string; reason: string };
  /** Once the auction has ended, to another type; reason ≤ 1000. */
  /** `chgRsnTyCd`: FM force majeure, AE administrator error; the server puts its name in front of the reason. */
  depositChange?: {
    dpstPrcsCd: DepositProcessing;
    reason: string;
    chgRsnTyCd?: DepositChangeReasonType;
  };
}

/** The status follows the items: all completed = Participation Confirmed. */
export const saveBidder = (bdrNo: string, request: BidderSaveRequest) =>
  apiPut<BidderItem>(bidder(bdrNo), request);

/** Deposit refunded (Refund Pending → Refund Completed) on `rfndCmptnDate`, YYYY-MM-DD. */
export const refundBidderDeposit = (bdrNo: string, rfndCmptnDate: string) =>
  apiPost<BidderItem>(`${bidder(bdrNo)}/deposit/refund`, { rfndCmptnDate });

// ── Live Auction Management (LiveAuctionController) ──────────────────────────

/** AUCTN_PHS_CD while in progress: RG bidding, AR award response (2 min), RB resumed bidding (3 min). */
export type AuctionPhase = 'RG' | 'AR' | 'RB';
export type LiveAuctionAction =
  | 'START'
  | 'CLOSE'
  | 'EXTEND'
  | 'SUSPEND'
  | 'RESEND_ROOM_PASSWORD'
  | 'CERTIFICATE'
  | 'RECORD';

/** One valid bid. */
export interface AuctionBid {
  seq?: number;
  bidNo: number;
  bidDt?: string;
  bdrNo?: string;
  bidderNm?: string;
  bidAmt?: number;
  bidType?: string;
  cnclYn?: YesNo;
  /** Why the bid was cancelled: BW withdrawn, FR forced removal, AD award declined. */
  cnclSeCd?: string;
}

/** Live state of one auction (cards of the monitor). */
export interface LiveAuctionSummary {
  auctnNo: string;
  ntcNo?: string;
  auctnCycl?: number;
  auctnNm?: string;
  auctnSttsCd?: AuctionStatus;
  currentHighestBid?: number;
  totalBids?: number;
  lowstBidPrc?: number;
  /** Bidders who entered the Bidding Room, whatever happened to them later. */
  presentCount?: number;
  /** Bidders who placed at least one bid / approved bidders. */
  participatingCount?: number;
  registeredCount?: number;
  auctnBgngDt?: string;
  auctnEndDt?: string;
  actlBgngDt?: string;
  actlEndDt?: string;
  /** Auction Completed at; `auctnSttsCd` keeps the result. */
  cmptnDt?: string;
  auctnPhsCd?: AuctionPhase;
  /** End of the phase, for the countdown. */
  phsEndDt?: string;
  /** Answer of the highest bidder: CF confirmed, NR no answer in time (awarded), DC declined. */
  awrdRspnCd?: string;
  awrdRspnDt?: string;
  /** Resumed bidding: highest price left after the declined one. */
  nextHighestPrice?: number;
  /** HB highest bid, DR draw. */
  awrdMthCd?: string;
  /** Winning price. */
  scsbdAmt?: number;
  winnerBdrNo?: string;
  winnerNm?: string;
  availableActions?: LiveAuctionAction[];
  /** Server clock, for the countdown. */
  serverTime?: string;
  /** Snapshot only: valid bids after `lastBidNo`, oldest first (≤ 100). */
  newBids?: AuctionBid[];
}

/** Data of the auction record and the winning bid certificate. */
export interface AuctionResult {
  auction?: AuctionItem;
  /** AW awarded, FL failed. */
  auctnSttsCd?: string;
  participantCount?: number;
  totalBidCount?: number;
  winnerBdrNo?: string;
  winnerMbrNo?: string;
  /** Full name on the certificate. */
  winnerNm?: string;
  scsbdAmt?: number;
  grnteAmt?: number;
  /** Balance to pay = winning price − deposit. */
  balPayAmt?: number;
  lastBidDt?: string;
  scsbdDt?: string;
  /** Record only, oldest first. */
  bids?: AuctionBid[];
}

/** RC received, RJ rejected. */
export type SignedCopyStatus = 'RC' | 'RJ';
/** SG signed, RJ rejected. */
export type ContractSigning = 'SG' | 'RJ';

/** Auction Follow-up: signed copy of the minutes, sale and purchase contract, completion. */
export interface AuctionFollowUp {
  auctnNo: string;
  /** Awarded: the signed copy and the contract apply. */
  won: boolean;
  /** Ended and not completed. */
  editable: boolean;
  sgndCpySttsCd?: SignedCopyStatus;
  sgndCpyDt?: string;
  sgndCpyRjctRsn?: string;
  ctrtSgnSttsCd?: ContractSigning;
  ctrtSgnDt?: string;
  ctrtSgnRjctRsn?: string;
  refundPendingCount: number;
  refundCompletedCount: number;
  conversionCount: number;
  forfeitedCount: number;
  cmptnMemoCn?: string;
  cmptnDt?: string;
}

export interface AuctionFollowUpRequest {
  sgndCpySttsCd?: SignedCopyStatus;
  /** Required with a rejection, ≤ 2,000 characters; also the contract's. */
  sgndCpyRjctRsn?: string;
  ctrtSgnSttsCd?: ContractSigning;
  ctrtSgnRjctRsn?: string;
  cmptnMemoCn?: string;
}

/** One row of [View History]. */
export interface AuctionChange {
  /**
   * Auction: RMVL forced removal, REENT re-entry, EXTN extension. Bidder: also IDNTY, DCMNT, DPST, FEE, WTHDR and
   * DPRCS (`BIDDER_CHANGES`).
   */
  chgItemCd: string;
  bdrNo?: string;
  /** End time before / after an extension; status code of a bidder change. */
  bfrVal?: string;
  aftVal?: string;
  chgRsn?: string;
  chgDt?: string;
  /** Empty for a change of the system. */
  chgByNm?: string;
}

const LIVE = '/api/v1/live-auctions';
const live = (auctnNo: string) => `${LIVE}/${encodeURIComponent(auctnNo)}`;

export const getLiveAuctions = (search: AuctionBoardSearch, query: PageQuery) =>
  apiGet<PageResponse<AuctionItem>>(LIVE, { ...search, ...query });

export const getLiveAuction = (auctnNo: string) => apiGet<LiveAuctionSummary>(live(auctnNo));

/** Valid bids, newest first. */
export const getLiveAuctionBids = (auctnNo: string, query: PageQuery) =>
  apiGet<PageResponse<AuctionBid>>(`${live(auctnNo)}/bids`, query);

/** Summary + bids after `lastBidNo`; polled while the monitor is open (reads never block the UI). */
export const getLiveAuctionSnapshot = (auctnNo: string, lastBidNo: number) =>
  apiGet<LiveAuctionSummary>(`${live(auctnNo)}/snapshot`, { lastBidNo }, undefined, {
    blockUi: false,
  });

/** AN → IP once the scheduled start is reached and a bidder is approved. */
export const startLiveAuction = (auctnNo: string) =>
  apiPost<LiveAuctionSummary>(`${live(auctnNo)}/start`, {});

/** Ends the bidding once the scheduled end is reached: award response, draw or failed. */
export const closeLiveAuction = (auctnNo: string) =>
  apiPost<LiveAuctionSummary>(`${live(auctnNo)}/close`, {});

/** Bidding only (not during the award response); the deposit is forfeited and the bids are cancelled. */
export const removeLiveBidder = (auctnNo: string, bdrNo: string, reason: string) =>
  apiPost<LiveAuctionSummary>(`${live(auctnNo)}/bidders/${encodeURIComponent(bdrNo)}/remove`, {
    reason,
  });

/** Lets a removed bidder in again; the deposit is held again, the bids stay cancelled. */
export const reenterLiveBidder = (auctnNo: string, bdrNo: string) =>
  apiPost<LiveAuctionSummary>(`${live(auctnNo)}/bidders/${encodeURIComponent(bdrNo)}/re-enter`, {});

/** Emails a new Bidding Room password to each bidder (1–500), all or nothing; the previous one stops working. */
export const resendRoomPassword = (auctnNo: string, bdrNos: string[]) =>
  apiPost<null>(`${live(auctnNo)}/room-password/resend`, { bdrNos });

/** Opens the auction minutes (15-ĐDG, PDF) in a new tab; awarded auctions only. */
export const openAuctionMinutes = (auctnNo: string) => openAttachment(`${live(auctnNo)}/minutes`);

/** Regular bidding only: moves the end by 15 minutes. `auctnEndDt` is the end shown; 409 when it has changed. */
export const extendAuction = (auctnNo: string, auctnEndDt: string) =>
  apiPost<LiveAuctionSummary>(`${live(auctnNo)}/extend`, { auctnEndDt });

/** AN / IP / PS → CN: ends the auction and cancels its bids; it is held again through a re-notice. */
export const suspendAuction = (auctnNo: string) =>
  apiPost<LiveAuctionSummary>(`${live(auctnNo)}/suspend`, {});

export const getAuctionFollowUp = (auctnNo: string) =>
  apiGet<AuctionFollowUp>(`${live(auctnNo)}/follow-up`);

/** Interim save. A rejection takes effect at once: deposit forfeited, NPLs released. */
export const saveAuctionFollowUp = (auctnNo: string, request: AuctionFollowUpRequest) =>
  apiPut<AuctionFollowUp>(`${live(auctnNo)}/follow-up`, request);

/** Saves the input and closes the auction for good; with a signed contract its NPL becomes sold. */
export const completeAuction = (auctnNo: string, request: AuctionFollowUpRequest) =>
  apiPost<AuctionFollowUp>(`${live(auctnNo)}/follow-up/complete`, request);

/** Forced removals, re-entries and extensions, newest first. */
export const getAuctionHistory = (auctnNo: string) =>
  apiGet<AuctionChange[]>(`${live(auctnNo)}/history`);

/** Awarded auctions only. */
export const getWinningBidCertificate = (auctnNo: string) =>
  apiGet<AuctionResult>(`${live(auctnNo)}/winning-bid-certificate`);

export const getAuctionRecord = (auctnNo: string) =>
  apiGet<AuctionResult>(`${live(auctnNo)}/auction-record`);
