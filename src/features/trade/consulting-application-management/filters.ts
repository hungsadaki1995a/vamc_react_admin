import type { Dayjs } from 'dayjs';
import type { TradeApplicationSearch } from '@/api/trade/trade-api';
import {
  createInitialFilter as createApplicationFilter,
  toApplicationSearch,
} from '../_shared/application-filters';
import type { ApplicationFilter } from '../_shared/application-filters';

// Search conditions of the Consulting Application list (VPA05010301): the common ones and the consulting type.

export type ConsultingType = 'SALE' | 'PUR';
export const CONSULTING_TYPES: ConsultingType[] = ['SALE', 'PUR'];

export interface ConsultingFilter extends ApplicationFilter {
  type: ConsultingType | '';
}

export const createInitialFilter = (now?: Dayjs): ConsultingFilter => ({
  ...createApplicationFilter(now),
  type: '',
});

export const toConsultingSearch = (filter: ConsultingFilter): TradeApplicationSearch => ({
  ...toApplicationSearch(filter),
  cnsltTyCds: filter.type ? [filter.type] : undefined,
});
