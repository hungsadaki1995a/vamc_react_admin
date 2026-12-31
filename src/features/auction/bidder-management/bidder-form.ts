import dayjs from 'dayjs';
import type { Dayjs } from 'dayjs';
import i18n from '@/lib/i18n';
import type {
  BidderItem,
  BidderSaveRequest,
  DepositChangeReasonType,
  DepositProcessing,
} from '@/api/auction/auction-api';
import { AUCTION_MESSAGES } from '../_shared/auction-messages';
import { EMPTY_FILE_DRAFT, fileCount } from '../_shared/file-draft';
import type { FileDraft } from '../_shared/file-draft';

// Input of the Bidder Detail popup (VPA060502P03) in edit mode, saved with one [Save].

export const BIDDER_REASON_MAX = 1000;
const API_DATE = 'YYYY-MM-DD';

export interface BidderForm {
  identityChecked: boolean;
  documentSubmitted: boolean;
  depositPaid: boolean;
  feePaid: boolean;
  documents: FileDraft;
  /** [Withdraw Participation]; null = collapsed. */
  withdrawal: { date: Dayjs; reason: string } | null;
  /** [Change Processing]; null = collapsed. */
  change: {
    type: DepositProcessing | null;
    reasonType?: DepositChangeReasonType;
    reason: string;
  } | null;
  refundDate: Dayjs;
}

export type BidderFormErrors = Partial<
  Record<
    'documents' | 'withdrawalReason' | 'changeType' | 'changeReasonType' | 'changeReason',
    string
  >
>;

type Items = Pick<BidderForm, 'identityChecked' | 'documentSubmitted' | 'depositPaid' | 'feePaid'>;

function savedItems(bidder: BidderItem): Items {
  return {
    identityChecked: Boolean(bidder.idntyCnfmDt),
    documentSubmitted: bidder.dcmntRcptSttsCd === 'RC',
    depositPaid: Boolean(bidder.gramtPrcsSeCd) && bidder.gramtPrcsSeCd !== 'UN',
    feePaid: Boolean(bidder.ptcpFeePayDt),
  };
}

export function toBidderForm(bidder: BidderItem): BidderForm {
  return {
    ...savedItems(bidder),
    documents: EMPTY_FILE_DRAFT,
    withdrawal: null,
    change: null,
    refundDate: dayjs(),
  };
}

/** Names the server writes; always English, whatever the language of the screen. */
const STORED_REASON_TYPES: Record<DepositChangeReasonType, string> = {
  FM: 'Force Majeure',
  AE: 'Administrator Error',
};

/** The server stores "<reason type>: " in front of the reason, within the same 1,000 characters. */
function changeReasonMax(type?: DepositChangeReasonType): number {
  return type ? BIDDER_REASON_MAX - `${STORED_REASON_TYPES[type]}: `.length : BIDDER_REASON_MAX;
}

export function validateBidderForm(bidder: BidderItem, form: BidderForm): BidderFormErrors {
  const errors: BidderFormErrors = {};
  const filesChanged = form.documents.added.length + form.documents.removed.length > 0;
  // Documents received before the files were kept stay valid until the files are touched.
  if (
    form.documentSubmitted &&
    fileCount(bidder.documentFiles, form.documents) === 0 &&
    (filesChanged || bidder.dcmntRcptSttsCd !== 'RC')
  ) {
    errors.documents = AUCTION_MESSAGES.bidderDocumentsMissing;
  }
  if (form.withdrawal && !form.withdrawal.reason.trim()) {
    errors.withdrawalReason = AUCTION_MESSAGES.fieldRequired(
      i18n.t('auction.fields.withdrawalReason'),
    );
  }
  if (form.change && !form.change.type) {
    errors.changeType = AUCTION_MESSAGES.fieldRequired(i18n.t('auction.fields.changeType'));
  }
  if (form.change && !form.change.reasonType) {
    errors.changeReasonType = AUCTION_MESSAGES.fieldRequired(i18n.t('auction.fields.reasonType'));
  }
  if (form.change) {
    const reason = form.change.reason.trim();
    const max = changeReasonMax(form.change.reasonType);
    if (!reason) {
      errors.changeReason = AUCTION_MESSAGES.fieldRequired(i18n.t('auction.fields.changeReason'));
    } else if (reason.length > max) {
      errors.changeReason = AUCTION_MESSAGES.maxLength(max);
    }
  }
  return errors;
}

/** Only what changed: an item left out keeps what another employee saved meanwhile. */
export function toBidderRequest(bidder: BidderItem, form: BidderForm): BidderSaveRequest {
  const saved = savedItems(bidder);
  const changed = (key: keyof Items) => (form[key] === saved[key] ? undefined : form[key]);
  return {
    identityChecked: changed('identityChecked'),
    documentSubmitted: changed('documentSubmitted'),
    depositPaid: changed('depositPaid'),
    feePaid: changed('feePaid'),
    withdrawal: form.withdrawal
      ? {
          wthdrRqstDt: form.withdrawal.date.format(API_DATE),
          reason: form.withdrawal.reason.trim(),
        }
      : undefined,
    depositChange: form.change?.type
      ? {
          dpstPrcsCd: form.change.type,
          chgRsnTyCd: form.change.reasonType,
          reason: form.change.reason.trim(),
        }
      : undefined,
  };
}
