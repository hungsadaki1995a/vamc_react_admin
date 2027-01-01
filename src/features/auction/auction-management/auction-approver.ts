import type { EmployeeSearchSource } from '@/features/approval/_shared/EmployeeSearchPopup';
import { AUCTION_APPROVAL_PROCESS } from '@/api/auction/auction-api';
import { approverStepOf } from '@/api/common/approval-api';

/** Staff who can approve an auction notice, for the register popup and the approval request. */
export const AUCTION_APPROVER_SOURCE: EmployeeSearchSource = {
  type: 'candidates',
  atrzProcCd: AUCTION_APPROVAL_PROCESS,
  stpNo: approverStepOf(AUCTION_APPROVAL_PROCESS),
};
