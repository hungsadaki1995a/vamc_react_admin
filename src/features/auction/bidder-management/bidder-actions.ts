import type { BidderAction, BidderItem } from '@/api/auction/auction-api';
import { AUCTION_MESSAGES } from '../_shared/auction-messages';

// What each bidder action needs from the staff before it is sent (BidderController). The server decides which
// actions a bidder allows (`availableActions`); this file only describes how the popup asks for them.

/**
 * `confirm` = yes/no dialog, `reason` = mandatory reason, `optionalReason`, `amount` = deposit amount (optional),
 * `withdrawal` = request date and mandatory reason.
 */
export type BidderActionInput = 'confirm' | 'reason' | 'optionalReason' | 'amount' | 'withdrawal';

export interface BidderActionSpec {
  label: string;
  input: BidderActionInput;
  danger?: boolean;
  /** Confirmation text of a `confirm` action. */
  confirmText?: (bdrNo: string) => string;
}

export const BIDDER_REASON_MAX = 1000;

export const BIDDER_ACTION_SPECS: Record<BidderAction, BidderActionSpec> = {
  IDENTITY_CONFIRM: {
    label: 'Confirm Identity',
    input: 'confirm',
    confirmText: AUCTION_MESSAGES.confirmIdentity,
  },
  IDENTITY_CANCEL: {
    label: 'Cancel Identity Check',
    input: 'confirm',
    confirmText: AUCTION_MESSAGES.confirmCancelIdentity,
  },
  FEE_CONFIRM: {
    label: 'Confirm Participation Fee',
    input: 'confirm',
    confirmText: AUCTION_MESSAGES.confirmFee,
  },
  FEE_CANCEL: {
    label: 'Cancel Participation Fee',
    input: 'confirm',
    confirmText: AUCTION_MESSAGES.confirmCancelFee,
  },
  WITHDRAW: { label: 'Withdraw Participation', input: 'withdrawal', danger: true },
  RECEIPT_CONFIRM: {
    label: 'Confirm Documents',
    input: 'confirm',
    confirmText: AUCTION_MESSAGES.confirmReceipt,
  },
  RECEIPT_CANCEL: {
    label: 'Cancel Documents',
    input: 'confirm',
    confirmText: AUCTION_MESSAGES.confirmCancelReceipt,
  },
  DEPOSIT_CONFIRM: { label: 'Confirm Deposit', input: 'amount' },
  DEPOSIT_FORFEIT: { label: 'Forfeit Deposit', input: 'reason', danger: true },
  DEPOSIT_REFUND: { label: 'Refund Completed', input: 'optionalReason' },
  APPROVE: {
    label: 'Approve',
    input: 'confirm',
    confirmText: AUCTION_MESSAGES.confirmApproveBidder,
  },
  DISQUALIFY: { label: 'Reject', input: 'reason', danger: true },
  DELETE: {
    label: 'Delete',
    input: 'confirm',
    danger: true,
    confirmText: AUCTION_MESSAGES.confirmDeleteBidder,
  },
};

/** True when the server offers the action and the menu allows writing. */
export function canRunBidderAction(
  bidder: Pick<BidderItem, 'availableActions'> | undefined,
  action: BidderAction,
  canWrite: boolean,
): boolean {
  return canWrite && Boolean(bidder?.availableActions?.includes(action));
}

/** Message of an invalid reason / amount entry, or undefined when the action can be sent. */
export function validateBidderActionInput(
  input: BidderActionInput,
  reason: string,
  amount: number | null,
): string | undefined {
  const text = reason.trim();
  if ((input === 'reason' || input === 'withdrawal') && !text) {
    return AUCTION_MESSAGES.reasonRequired;
  }
  if (input !== 'confirm' && input !== 'amount' && text.length > BIDDER_REASON_MAX) {
    return AUCTION_MESSAGES.maxLength(BIDDER_REASON_MAX);
  }
  if (input === 'amount' && amount !== null && amount < 0)
    return AUCTION_MESSAGES.nonNegativeAmount;
  return undefined;
}
