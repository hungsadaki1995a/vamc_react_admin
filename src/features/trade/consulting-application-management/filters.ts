import dayjs from 'dayjs';
import type { Dayjs } from 'dayjs';
import type { PageQuery } from '@/api/common/api-utils';
import type { TradeApplicationSearch } from '@/api/trade/trade-api';
import type { StatusBadgeColor } from '@/components/common/badge/StatusBadge';

// Search conditions of the Consulting Application list (VPA05010301).

export type ConsultingType = 'SALE' | 'PUR';
export type Channel = 'WEB' | 'MANL';

export const CONSULTING_TYPES: ConsultingType[] = ['SALE', 'PUR'];
export const CHANNELS: Channel[] = ['WEB', 'MANL'];

/** Application Status of the design (`displayStatus`): label key and colour. */
export const STATUSES = {
  RECEIVED: ['received', 'gray'],
  ADDITIONAL_INFO_REQUIRED: ['additionalInfoRequired', 'orange'],
  DOCUMENTS_COMPLETE: ['documentsComplete', 'blue'],
  PENDING_APPROVAL: ['pendingApproval', 'green'],
  ACCEPTED: ['accepted', 'navy'],
  DISCONTINUED: ['discontinued', 'red'],
} as const satisfies Record<string, readonly [string, StatusBadgeColor]>;

export type DisplayStatus = keyof typeof STATUSES;
/** '' = all except Discontinued (what the server does without a status). */
export type StatusFilter = '' | 'ALL' | DisplayStatus;

export interface ConsultingFilter {
  period: [Dayjs | null, Dayjs | null] | null;
  status: StatusFilter;
  type: ConsultingType | '';
  channel: Channel | '';
  member: string;
  receiver: string;
  keyword: string;
}

export const DEFAULT_SORT = { sortBy: 'srvcAplyDmy', sortDirection: 'DESC' } as const;

export function createInitialFilter(now: Dayjs = dayjs()): ConsultingFilter {
  const today = now.startOf('day');
  return {
    period: [today.subtract(1, 'month'), today],
    status: '',
    type: '',
    channel: '',
    member: '',
    receiver: '',
    keyword: '',
  };
}

export const isInvalidPeriod = (period: ConsultingFilter['period']) =>
  !!period?.[0] && !!period[1] && period[0].isAfter(period[1], 'day');

export const toConsultingSearch = (filter: ConsultingFilter): TradeApplicationSearch => ({
  aplyFromDt: filter.period?.[0]?.format('YYYY-MM-DD'),
  aplyToDt: filter.period?.[1]?.format('YYYY-MM-DD'),
  displayStatuses: filter.status ? [filter.status] : undefined,
  cnsltTyCds: filter.type ? [filter.type] : undefined,
  aplyPathCd: filter.channel || undefined,
  mbrNo: filter.member.trim() || undefined,
  rcptEmpNm: filter.receiver.trim() || undefined,
  keyword: filter.keyword.trim() || undefined,
});

/** Columns the server cannot sort by: their value follows from the application status. */
const SORTED_BY_STATUS = new Set(['document', 'documentStatus', 'action']);

export const toServerSort = (sort?: Pick<PageQuery, 'sortBy' | 'sortDirection'>) =>
  sort?.sortBy && SORTED_BY_STATUS.has(sort.sortBy) ? { ...sort, sortBy: 'displayStatus' } : sort;
