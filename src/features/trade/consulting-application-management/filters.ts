import type { TradeApplicationSearch } from '@/api/trade/trade-api';
import type { StatusBadgeColor } from '@/components/common/badge/StatusBadge';

export const allApplications: TradeApplicationSearch = { displayStatuses: ['ALL'] };
export const steps = [
  ['Application Receipt', 'Application', 'Application Form'],
  ['Document Check', 'Required Documents Check', 'Required Documents'],
  ['Acceptance Approval', 'Acceptance Approval', 'Acceptance Approval'],
  ['Accepted', 'Contract Created', 'Contract Created'],
];
export const consultingTypes = { SALE: 'Sale', PUR: 'Purchase' };
export const channels = { WEB: 'Online', MANL: 'Offline' };
export const labels = {
  RECEIVED: ['Received', 'gray'],
  ADDITIONAL_INFO_REQUIRED: ['Additional Information Required', 'orange'],
  DOCUMENTS_COMPLETE: ['Documents Complete', 'blue'],
  PENDING_APPROVAL: ['Pending Approval', 'green'],
  ACCEPTED: ['Accepted', 'navy'],
  DISCONTINUED: ['Discontinued', 'red'],
} as const satisfies Record<string, readonly [string, StatusBadgeColor]>;
