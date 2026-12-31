import i18n from '@/lib/i18n';

// Messages of the auction screens (`messages.auction.*`); getters follow the active language.

export const AUCTION_MESSAGES = {
  get confirmDeleteOne() {
    return i18n.t('messages.auction.confirmDeleteOne');
  },
  confirmStartLive: (auctnNo: string) => i18n.t('messages.auction.confirmStartLive', { auctnNo }),
  confirmCloseLive: (auctnNo: string) => i18n.t('messages.auction.confirmCloseLive', { auctnNo }),
  get confirmSuspend() {
    return i18n.t('messages.auction.confirmSuspend');
  },
  confirmExtend: (minutes: number) => i18n.t('messages.auction.confirmExtend', { minutes }),
  extendEndTime: (before: string, after: string) =>
    i18n.t('messages.auction.extendEndTime', { before, after }),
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
  get suspended() {
    return i18n.t('messages.auction.suspended');
  },
  get confirmComplete() {
    return i18n.t('messages.auction.confirmComplete');
  },
  get completeBlocked() {
    return i18n.t('messages.auction.completeBlocked');
  },
  get monitorBefore() {
    return i18n.t('messages.auction.monitorBefore');
  },
  get monitorLive() {
    return i18n.t('messages.auction.monitorLive');
  },
  get monitorEnded() {
    return i18n.t('messages.auction.monitorEnded');
  },
  get followUpSaved() {
    return i18n.t('messages.auction.followUpSaved');
  },
  get completed() {
    return i18n.t('messages.auction.completed');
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
  get confirmWithdraw() {
    return i18n.t('messages.auction.confirmWithdraw');
  },
  confirmReenter: (bdrNo: string) => i18n.t('messages.auction.confirmReenter', { bdrNo }),
  confirmResendPassword: (count: number) =>
    i18n.t('messages.auction.confirmResendPassword', { count }),
  get selectResendTargets() {
    return i18n.t('messages.auction.selectResendTargets');
  },
  get passwordSent() {
    return i18n.t('messages.auction.passwordSent');
  },
  get removalReasonRequired() {
    return i18n.t('messages.auction.removalReasonRequired');
  },
  get awardResponseStarted() {
    return i18n.t('messages.auction.awardResponseStarted');
  },
  fieldRequired: (field: string) => i18n.t('messages.auction.fieldRequired', { field }),
  get deadlineBeforeNotice() {
    return i18n.t('messages.auction.deadlineBeforeNotice');
  },
  get deadlineTooLate() {
    return i18n.t('messages.auction.deadlineTooLate');
  },
  get auctionTooShort() {
    return i18n.t('messages.auction.auctionTooShort');
  },
  get timeStep() {
    return i18n.t('messages.auction.timeStep');
  },
  get confirmRefund() {
    return i18n.t('messages.auction.confirmRefund');
  },
  confirmRefundSelected: (count: number) =>
    i18n.t('messages.auction.confirmRefundSelected', { count }),
  get displayAfterDeadline() {
    return i18n.t('messages.auction.displayAfterDeadline');
  },
  get displayNotChecked() {
    return i18n.t('messages.auction.displayNotChecked');
  },
  get postedOnPortal() {
    return i18n.t('messages.auction.postedOnPortal');
  },
  get documentsAttached() {
    return i18n.t('messages.auction.documentsAttached');
  },
  get documentsMissing() {
    return i18n.t('messages.auction.documentsMissing');
  },
  get bidderDocumentsMissing() {
    return i18n.t('messages.auction.bidderDocumentsMissing');
  },
  get confirmChangeProcessing() {
    return i18n.t('messages.auction.confirmChangeProcessing');
  },
  get applicationFromProfile() {
    return i18n.t('messages.auction.applicationFromProfile');
  },
  get thumbnailHint() {
    return i18n.t('messages.auction.thumbnailHint');
  },
  invalidFiles: (extensions: string) => i18n.t('messages.auction.invalidFiles', { extensions }),
  maxFiles: (max: number) => i18n.t('messages.auction.maxFiles', { max }),
};
