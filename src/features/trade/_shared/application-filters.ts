import dayjs from 'dayjs';
import type { Dayjs } from 'dayjs';
import type { PageQuery } from '@/api/common/api-utils';
import type { TradeApplicationSearch } from '@/api/trade/trade-api';
import type { StatusBadgeColor } from '@/components/common/badge/StatusBadge';

// Search conditions every application list has (VPA05010101, VPA05010301).

export type Channel = 'WEB' | 'MANL';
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

export interface ApplicationFilter {
  period: [Dayjs | null, Dayjs | null] | null;
  status: StatusFilter;
  channel: Channel | '';
  member: string;
  receiver: string;
  keyword: string;
}

export const DEFAULT_SORT = { sortBy: 'srvcAplyDmy', sortDirection: 'DESC' } as const;

/** Applications of the last month, every status except Discontinued, every channel. */
export function createInitialFilter(now: Dayjs = dayjs()): ApplicationFilter {
  const today = now.startOf('day');
  return {
    period: [today.subtract(1, 'month'), today],
    status: '',
    channel: '',
    member: '',
    receiver: '',
    keyword: '',
  };
}

export const isInvalidPeriod = (period: ApplicationFilter['period']) =>
  !!period?.[0] && !!period[1] && period[0].isAfter(period[1], 'day');

export const toApplicationSearch = (filter: ApplicationFilter): TradeApplicationSearch => ({
  aplyFromDt: filter.period?.[0]?.format('YYYY-MM-DD'),
  aplyToDt: filter.period?.[1]?.format('YYYY-MM-DD'),
  displayStatuses: filter.status ? [filter.status] : undefined,
  aplyPathCd: filter.channel || undefined,
  mbrNo: filter.member.trim() || undefined,
  rcptEmpNm: filter.receiver.trim() || undefined,
  keyword: filter.keyword.trim() || undefined,
});

/** Sort keys of the server for the columns without a field of their own. */
const SERVER_SORT_KEYS = new Map([
  ['document', 'displayStatus'],
  ['action', 'availableAction'],
]);

export const toServerSort = (sort?: Pick<PageQuery, 'sortBy' | 'sortDirection'>) =>
  sort?.sortBy ? { ...sort, sortBy: SERVER_SORT_KEYS.get(sort.sortBy) ?? sort.sortBy } : sort;
