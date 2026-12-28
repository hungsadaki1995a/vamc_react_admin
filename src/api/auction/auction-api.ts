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
/** What the signed-in employee may do with the notice approval. */
export type AuctionApprovalAction = 'REQUEST' | 'APPROVE' | 'REJECT';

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
  /** Shown on the user site. */
  expsrYn?: YesNo;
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
  /** YYYY-MM-DD. */
  pbancEndDate?: string;
  /** Application deadline; empty = none. YYYY-MM-DDTHH:mm:ss, Vietnam time. */
  aplyEndDt?: string;
  auctnBgngDt?: string;
  auctnEndDt?: string;
  /** Actual start / end of the live session. */
  actlBgngDt?: string;
  actlEndDt?: string;
  infoRlsUrlAddr?: string;
  /** Detail only. */
  infoRlsCn?: string;
  /** Reason of the suspension. */
  itrpRsn?: string;
  /** Approval session of the notice; empty before the first request. */
  atrzHstryId?: string;
  approverEmpNo?: string;
  bidderCount?: number;
  /** Detail only. */
  editable?: boolean;
  deletable?: boolean;
  approvalActions?: AuctionApprovalAction[];
  crtDt?: string;
  crtByNm?: string;
  mdfcnDt?: string;
  mdfcnByNm?: string;
}

export type AuctionSearchType = 'AUCTN_NM' | 'AUCTN_NO' | 'NTC_NO';

export interface AuctionSearch {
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
  expsrYn?: YesNo;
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
  /** YYYY-MM-DD. */
  pbancBgngDate?: string;
  pbancEndDate?: string;
  /** YYYY-MM-DDTHH:mm:ss, not after the auction start; left out = no deadline. */
  aplyEndDt?: string;
  /** YYYY-MM-DDTHH:mm:ss. */
  auctnBgngDt: string;
  auctnEndDt: string;
  /** http(s) URL, ≤ 2000. */
  infoRlsUrlAddr?: string;
  /** ≤ 20000. */
  infoRlsCn?: string;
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
} as const;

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

/** All or nothing: only ready auctions without bidders whose approval is not requested / rejected. */
export const deleteAuctions = (auctnNos: string[]) => apiDelete<number>(AUCTIONS, { auctnNos });

/** Same conditions as the list, up to 10,000 rows. */
export const downloadAuctionsExcel = (search: AuctionSearch) =>
  apiDownload(`${AUCTIONS}/excel`, 'auctions.xlsx', search);

export const getAuctionCollaterals = (bndCd: string) =>
  apiGet<AuctionCollateral[]>(`${AUCTIONS}/lookups/collaterals`, { bndCd }, []);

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
/** GRAMT_PRCS_SE_CD: UN unpaid, PA paid, RF refunded, FF forfeited. */
export type BidderDepositStatus = 'UN' | 'PA' | 'RF' | 'FF';
/** QLFC_STTS_CD: AP applied, AV approved, DQ disqualified, WD withdrawn. */
export type BidderQualification = 'AP' | 'AV' | 'DQ' | 'WD';
/** PTCP_RSLT_CD: AB absent, FR forced removal, BW bid withdrawn, AD award declined. */
export type BidderParticipationResult = 'AB' | 'FR' | 'BW' | 'AD';
export type BidderAction =
  | 'IDENTITY_CONFIRM'
  | 'IDENTITY_CANCEL'
  | 'FEE_CONFIRM'
  | 'FEE_CANCEL'
  | 'WITHDRAW'
  | 'RECEIPT_CONFIRM'
  | 'RECEIPT_CANCEL'
  | 'DEPOSIT_CONFIRM'
  | 'DEPOSIT_FORFEIT'
  | 'DEPOSIT_REFUND'
  | 'APPROVE'
  | 'DISQUALIFY'
  | 'DELETE';
/** Actions of the live session, run through LiveAuctionController. */
export type LiveBidderAction = 'REMOVE' | 'RE_ENTER';

/** One participation application. Name, phone and e-mail are masked by the server. */
export interface BidderItem {
  bdrNo: string;
  auctnNo: string;
  mbrNo?: string;
  aplcntNm?: string;
  aplcntTelno?: string;
  aplcntEmlAddr?: string;
  dcmntAplyDt?: string;
  dcmntRcptSttsCd?: BidderDocumentStatus;
  dcmntRcptDt?: string;
  gramtPrcsSeCd?: BidderDepositStatus;
  grnteAmt?: number;
  grntePayDt?: string;
  grntePrcsDt?: string;
  grntePrcsRsn?: string;
  /** Identity checked at; empty = not checked. */
  idntyCnfmDt?: string;
  /** Participation fee to pay; empty or 0 = none. */
  ptcpFeeAmt?: number;
  /** Participation fee confirmed at; empty = not paid. */
  ptcpFeePayDt?: string;
  /** YYYY-MM-DD. */
  wthdrRqstDt?: string;
  wthdrRsn?: string;
  /** Last day to refund the deposit of a withdrawn bidder, YYYY-MM-DD. */
  grnteRfndDueDt?: string;
  /** Empty = none of them. */
  ptcpRsltCd?: BidderParticipationResult;
  ptcpRsltDt?: string;
  qlfcSttsCd?: BidderQualification;
  aprvDt?: string;
  dqRsn?: string;
  dqDt?: string;
  bidCount?: number;
  availableActions?: (BidderAction | LiveBidderAction)[];
}

/** Auction board shared by Bidder Management and Live Auction Management. */
export interface AuctionBoardSearch {
  /** Default on the server: every status after the notice is posted. */
  auctnSttsCds?: string[];
  /** Field matched by `keyword`. */
  searchType?: AuctionSearchType;
  /** Partial match (≤ 100). */
  keyword?: string;
}

const BIDDERS = '/api/v1/bidders';
const bidder = (bdrNo: string) => `${BIDDERS}/${encodeURIComponent(bdrNo)}`;

export const getBidderAuctions = (search: AuctionBoardSearch, query: PageQuery) =>
  apiGet<PageResponse<AuctionItem>>(`${BIDDERS}/auctions`, { ...search, ...query });

export const getBiddersByAuction = (
  auctnNo: string,
  search: { qlfcSttsCd?: string },
  query: PageQuery,
) =>
  apiGet<PageResponse<BidderItem>>(`${BIDDERS}/auctions/${encodeURIComponent(auctnNo)}/bidders`, {
    ...search,
    ...query,
  });

export const getBidder = (bdrNo: string) => apiGet<BidderItem>(bidder(bdrNo));

/** Documents received (NR → RC) while the notice is open. */
export const confirmBidderDocuments = (bdrNo: string) =>
  apiPost<BidderItem>(`${bidder(bdrNo)}/document-receipt/confirm`, {});

export const cancelBidderDocuments = (bdrNo: string) =>
  apiPost<BidderItem>(`${bidder(bdrNo)}/document-receipt/cancel`, {});

/** The staff checked the identity outside the system. */
export const confirmBidderIdentity = (bdrNo: string) =>
  apiPost<BidderItem>(`${bidder(bdrNo)}/identity-check/confirm`, {});

export const cancelBidderIdentity = (bdrNo: string) =>
  apiPost<BidderItem>(`${bidder(bdrNo)}/identity-check/cancel`, {});

/** Participation fee paid; only for an auction with a fee. */
export const confirmBidderFee = (bdrNo: string) =>
  apiPost<BidderItem>(`${bidder(bdrNo)}/participation-fee/confirm`, {});

export const cancelBidderFee = (bdrNo: string) =>
  apiPost<BidderItem>(`${bidder(bdrNo)}/participation-fee/cancel`, {});

/** AP / AV → WD until the application deadline; the reason is mandatory (≤ 1000). */
export const withdrawBidder = (bdrNo: string, reason: string, wthdrRqstDt?: string) =>
  apiPost<BidderItem>(`${bidder(bdrNo)}/withdraw`, { wthdrRqstDt, reason });

/** Deposit paid (UN → PA); without an amount the server uses minimum bid price × deposit rate. */
export const confirmBidderDeposit = (bdrNo: string, grnteAmt?: number) =>
  apiPost<BidderItem>(`${bidder(bdrNo)}/deposit/confirm`, { grnteAmt });

/** Deposit forfeited (PA → FF); the reason is mandatory (≤ 1000). */
export const forfeitBidderDeposit = (bdrNo: string, reason: string) =>
  apiPost<BidderItem>(`${bidder(bdrNo)}/deposit/forfeit`, { reason });

/** Deposit refunded (PA → RF). */
export const refundBidderDeposit = (bdrNo: string, reason?: string) =>
  apiPost<BidderItem>(`${bidder(bdrNo)}/deposit/refund`, { reason });

/** Participation approved (AP → AV); needs identity, documents, deposit and participation fee. */
export const approveBidder = (bdrNo: string) => apiPost<BidderItem>(`${bidder(bdrNo)}/approve`, {});

/** Participation refused (AP / AV → DQ); the reason is mandatory (≤ 1000). */
export const rejectBidder = (bdrNo: string, reason: string) =>
  apiPost<BidderItem>(`${bidder(bdrNo)}/reject`, { reason });

/** Removes an application that holds no deposit and placed no bid. */
export const deleteBidder = (bdrNo: string) => apiDelete<void>(bidder(bdrNo));

// ── Live Auction Management (LiveAuctionController) ──────────────────────────

/** AUCTN_PHS_CD while in progress: RG bidding, AR award response (2 min), RB resumed bidding (3 min). */
export type AuctionPhase = 'RG' | 'AR' | 'RB';
export type LiveAuctionAction = 'START' | 'CLOSE' | 'SUSPEND' | 'CERTIFICATE' | 'RECORD';

/** One valid bid. The bidder name is masked. */
export interface AuctionBid {
  seq?: number;
  bidNo: number;
  bidDt?: string;
  bdrNo?: string;
  bidderNm?: string;
  bidAmt?: number;
  bidType?: string;
  cnclYn?: YesNo;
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
  /** Bidders who placed at least one bid / approved bidders. */
  participatingCount?: number;
  registeredCount?: number;
  auctnBgngDt?: string;
  auctnEndDt?: string;
  actlBgngDt?: string;
  actlEndDt?: string;
  auctnPhsCd?: AuctionPhase;
  /** End of the phase, for the countdown. */
  phsEndDt?: string;
  /** Auctioneer, certificate number and auction rules printed in the auction minutes. */
  auctnrNm?: string;
  auctnrLcnsNo?: string;
  auctnRuleNo?: string;
  /** HB highest bid, DR draw. */
  awrdMthCd?: string;
  /** Winning price. */
  scsbdAmt?: number;
  winnerBdrNo?: string;
  /** Masked. */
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

/** Body of PUT /minutes-info; each value ≤ 100, empty = cleared. */
export interface AuctionMinutesInfo {
  auctnrNm?: string;
  auctnrLcnsNo?: string;
  auctnRuleNo?: string;
}

/** Until the auction ends: the minutes are made once, at the award. */
export const updateAuctionMinutesInfo = (auctnNo: string, info: AuctionMinutesInfo) =>
  apiPut<LiveAuctionSummary>(`${live(auctnNo)}/minutes-info`, info);

/** Opens the auction minutes (15-ĐDG, PDF) in a new tab; awarded auctions only. */
export const openAuctionMinutes = (auctnNo: string) => openAttachment(`${live(auctnNo)}/minutes`);

/** AN / IP / PS → CN: ends the auction and cancels its bids; it is held again through a re-notice. */
export const suspendAuction = (auctnNo: string) =>
  apiPost<LiveAuctionSummary>(`${live(auctnNo)}/suspend`, {});

/** Awarded auctions only. */
export const getWinningBidCertificate = (auctnNo: string) =>
  apiGet<AuctionResult>(`${live(auctnNo)}/winning-bid-certificate`);

export const getAuctionRecord = (auctnNo: string) =>
  apiGet<AuctionResult>(`${live(auctnNo)}/auction-record`);
