import type { AppRangeValue } from '@/components/inputs/AppDatePicker';
import type { NoticeSearch } from '@/api/auction/auction-api';

export interface NoticeFilter {
  /** Notice start ~ auction end. */
  period: AppRangeValue;
  /** Key of `NOTICE_STATUS`, empty = all. */
  noticeStatus: string;
}

export const INITIAL_NOTICE_FILTER: NoticeFilter = { period: null, noticeStatus: '' };

export function toNoticeSearch({ period, noticeStatus }: NoticeFilter): NoticeSearch {
  return {
    noticeSttsCd: noticeStatus || undefined,
    noticeFromDate: period?.[0]?.format('YYYY-MM-DD'),
    noticeToDate: period?.[1]?.format('YYYY-MM-DD'),
  };
}
