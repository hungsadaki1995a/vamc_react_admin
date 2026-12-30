import type {
  AuctionFollowUp,
  AuctionFollowUpRequest,
  ContractSigning,
  SignedCopyStatus,
} from '@/api/auction/auction-api';
import { formatSysDateTime } from '@/utils/system-utils';
import { AUCTION_MESSAGES } from '../_shared/auction-messages';

// Pure helpers of the Auction Follow-up step (VPA060503P01 step 4).

/** Rejection reasons and memo. */
export const FOLLOW_UP_TEXT_MAX = 2000;

export interface FollowUpForm {
  /** No default: null until selected. */
  signedCopy: SignedCopyStatus | null;
  signedCopyReason: string;
  contract: ContractSigning | null;
  contractReason: string;
  memo: string;
}

export type FollowUpErrors = Partial<Record<keyof FollowUpForm, string>>;

export function toFollowUpForm(followUp: AuctionFollowUp): FollowUpForm {
  return {
    signedCopy: followUp.sgndCpySttsCd ?? null,
    signedCopyReason: followUp.sgndCpyRjctRsn ?? '',
    contract: followUp.ctrtSgnSttsCd ?? null,
    contractReason: followUp.ctrtSgnRjctRsn ?? '',
    memo: followUp.cmptnMemoCn ?? '',
  };
}

/** Only what the selection uses: no contract without a received copy, no reason without a rejection. */
export function toFollowUpRequest(form: FollowUpForm, won: boolean): AuctionFollowUpRequest {
  const cmptnMemoCn = form.memo.trim() || undefined;
  if (!won) return { cmptnMemoCn };
  const contract = form.signedCopy === 'RC' ? form.contract : null;
  return {
    sgndCpySttsCd: form.signedCopy ?? undefined,
    sgndCpyRjctRsn: form.signedCopy === 'RJ' ? form.signedCopyReason.trim() : undefined,
    ctrtSgnSttsCd: contract ?? undefined,
    ctrtSgnRjctRsn: contract === 'RJ' ? form.contractReason.trim() : undefined,
    cmptnMemoCn,
  };
}

export function validateFollowUp(form: FollowUpForm, won: boolean): FollowUpErrors {
  const errors: FollowUpErrors = {};
  if (!won) return errors;
  const reasonRequired = AUCTION_MESSAGES.fieldRequired('Rejection Reason');
  if (!form.signedCopy) errors.signedCopy = AUCTION_MESSAGES.fieldRequired('Signed Copy');
  if (form.signedCopy === 'RJ' && !form.signedCopyReason.trim()) {
    errors.signedCopyReason = reasonRequired;
  }
  if (form.signedCopy === 'RC' && form.contract === 'RJ' && !form.contractReason.trim()) {
    errors.contractReason = reasonRequired;
  }
  return errors;
}

/** [Complete Auction] is active: both results selected, a rejected copy, or nobody won. */
export function canComplete(form: FollowUpForm, won: boolean): boolean {
  return !won || form.signedCopy === 'RJ' || (form.signedCopy === 'RC' && form.contract !== null);
}

const isRejected = (signedCopy?: string | null, contract?: string | null) =>
  signedCopy === 'RJ' || contract === 'RJ';

/** Deposit counts; in edit mode a new rejection already shows the winner's deposit as forfeited. */
export function depositCountsText(followUp: AuctionFollowUp, form?: FollowUpForm | null): string {
  const forfeits =
    form &&
    isRejected(form.signedCopy, form.contract) &&
    !isRejected(followUp.sgndCpySttsCd, followUp.ctrtSgnSttsCd) &&
    followUp.conversionCount > 0
      ? 1
      : 0;
  return [
    `Refund Pending ${followUp.refundPendingCount}`,
    `Refund Completed ${followUp.refundCompletedCount}`,
    `Contract Deposit Conversion ${followUp.conversionCount - forfeits}`,
    `Forfeited ${followUp.forfeitedCount + forfeits}`,
  ].join(' / ');
}

export function signedCopyText(followUp: AuctionFollowUp): string {
  if (followUp.sgndCpySttsCd === 'RJ') return 'Rejected';
  if (followUp.sgndCpySttsCd !== 'RC') return 'Not Started';
  return `Received (${formatSysDateTime(followUp.sgndCpyDt, { dateOnly: true })})`;
}

export function contractText(followUp: AuctionFollowUp): string {
  if (followUp.ctrtSgnSttsCd === 'SG') return 'Signed';
  if (followUp.ctrtSgnSttsCd === 'RJ') return 'Rejected';
  return followUp.sgndCpySttsCd === 'RC'
    ? 'Not Started'
    : 'Not Started — After the Signed Copy is received';
}
