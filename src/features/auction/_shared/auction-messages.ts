import i18n from '@/lib/i18n';

// Messages of the auction screens (`messages.auction.*`); getters follow the active language.

export const AUCTION_MESSAGES = {
  get selectAtLeastOne() {
    return i18n.t('messages.auction.selectAtLeastOne');
  },
  confirmDelete: (count: number) => i18n.t('messages.auction.confirmDelete', { count }),
  confirmDeleteOne: (auctnNo: string) => i18n.t('messages.auction.confirmDeleteOne', { auctnNo }),
  confirmStartLive: (auctnNo: string) => i18n.t('messages.auction.confirmStartLive', { auctnNo }),
  confirmCloseLive: (auctnNo: string) => i18n.t('messages.auction.confirmCloseLive', { auctnNo }),
  get loadFailed() {
    return i18n.t('messages.auction.loadFailed');
  },
  get approverRequired() {
    return i18n.t('messages.auction.approverRequired');
  },
  get approvalRequested() {
    return i18n.t('messages.auction.approvalRequested');
  },
  get started() {
    return i18n.t('messages.auction.started');
  },
  get closed() {
    return i18n.t('messages.auction.closed');
  },
  get reposted() {
    return i18n.t('messages.auction.reposted');
  },
  get reasonRequired() {
    return i18n.t('messages.auction.reasonRequired');
  },
  maxLength: (max: number) => i18n.t('messages.auction.maxLength', { max }),
  get nplCodeInvalid() {
    return i18n.t('messages.auction.nplCodeInvalid');
  },
  get positiveAmount() {
    return i18n.t('messages.auction.positiveAmount');
  },
  get nonNegativeAmount() {
    return i18n.t('messages.auction.nonNegativeAmount');
  },
  get amountTooLarge() {
    return i18n.t('messages.auction.amountTooLarge');
  },
  get depositRateRange() {
    return i18n.t('messages.auction.depositRateRange');
  },
  get currencyInvalid() {
    return i18n.t('messages.auction.currencyInvalid');
  },
  get urlInvalid() {
    return i18n.t('messages.auction.urlInvalid');
  },
  get noticePeriodInvalid() {
    return i18n.t('messages.auction.noticePeriodInvalid');
  },
  get auctionPeriodInvalid() {
    return i18n.t('messages.auction.auctionPeriodInvalid');
  },
  get noticeAfterAuction() {
    return i18n.t('messages.auction.noticeAfterAuction');
  },
  get repostScheduleBoth() {
    return i18n.t('messages.auction.repostScheduleBoth');
  },
  confirmReceipt: (bdrNo: string) => i18n.t('messages.auction.confirmReceipt', { bdrNo }),
  confirmCancelReceipt: (bdrNo: string) =>
    i18n.t('messages.auction.confirmCancelReceipt', { bdrNo }),
  confirmApproveBidder: (bdrNo: string) =>
    i18n.t('messages.auction.confirmApproveBidder', { bdrNo }),
  confirmDeleteBidder: (bdrNo: string) => i18n.t('messages.auction.confirmDeleteBidder', { bdrNo }),
};
