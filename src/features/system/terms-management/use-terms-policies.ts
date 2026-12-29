import { useMemo } from 'react';
import { keepPreviousData } from '@tanstack/react-query';
import { useApiQuery } from '@/hooks/use-api-query';
import { useApiAction } from '@/hooks/use-api-action';
import {
  createTermsPolicy,
  deleteTermsPolicies,
  getTermsPolicies,
  getTermsPolicy,
  updateTermsPolicy,
} from '@/api/system/terms-api';
import type {
  TermsPolicyDetail,
  TermsPolicyItem,
  TermsPolicySearch,
  UpdateTermsPolicyRequest,
} from '@/api/system/terms-api';
import type { PageQuery, PageResponse } from '@/api/common/api-utils';
import { getCodeGroups } from '@/api/common/common-code-api';
import type { CodeLookup } from '@/api/common/common-code-api';
import type { TermsStatus, TermsType } from '@/api/system/terms-api';
import { TERMS_STATUS_CODE_GROUP, TERMS_TYPE_CODE_GROUP } from './terms-constants';
import type { TermsOption } from './terms-constants';

// Data hooks of Terms Management (menu A09010700).

const TERMS_KEYS = {
  all: ['system', 'terms'] as const,
  lists: ['system', 'terms', 'list'] as const,
  list: (search: TermsPolicySearch, page: PageQuery) =>
    ['system', 'terms', 'list', search, page] as const,
  details: ['system', 'terms', 'detail'] as const,
  detail: (termsId: string | null) => ['system', 'terms', 'detail', termsId] as const,
};

/** Register / update: reload the list only; the detail is marked stale and fetched again only when it is next opened. */
const AFTER_SAVE = { invalidate: [TERMS_KEYS.lists], markStale: [TERMS_KEYS.details] };

const TERMS_CODE_GROUPS = [TERMS_TYPE_CODE_GROUP, TERMS_STATUS_CODE_GROUP];
const NO_CODES: Record<string, CodeLookup[]> = {};

const toOptions = <V extends string>(codes: CodeLookup[] = []): TermsOption<V>[] =>
  codes.map((code) => ({ value: code.cd as V, label: code.cdNm }));

/** Terms Type (TRMS_SE_CD) and Status (TRMS_STTS_CD) options, loaded in one call and kept for 5 minutes. */
export function useTermsCodes() {
  const { data = NO_CODES } = useApiQuery<Record<string, CodeLookup[]>>(
    ['common-codes', ...TERMS_CODE_GROUPS],
    () => getCodeGroups(TERMS_CODE_GROUPS),
    { staleTime: 5 * 60 * 1000 },
  );
  return useMemo(
    () => ({
      typeOptions: toOptions<TermsType>(data[TERMS_TYPE_CODE_GROUP]),
      statusOptions: toOptions<TermsStatus>(data[TERMS_STATUS_CODE_GROUP]),
    }),
    [data],
  );
}

/** Newest effective date first unless `sortBy` is set. */
export function useTermsPolicies(search: TermsPolicySearch, page: PageQuery) {
  return useApiQuery<PageResponse<TermsPolicyItem>>(
    TERMS_KEYS.list(search, page),
    () => getTermsPolicies(search, page),
    {
      placeholderData: keepPreviousData,
    },
  );
}

/** Detail with VN / EN content; skipped while no row is open. */
export function useTermsPolicy(termsId: string | null) {
  return useApiQuery<TermsPolicyDetail>(
    TERMS_KEYS.detail(termsId),
    () => getTermsPolicy(termsId as string),
    {
      enabled: !!termsId,
      refetchOnWindowFocus: false,
    },
  );
}

export function useCreateTermsPolicy() {
  return useApiAction(createTermsPolicy, AFTER_SAVE);
}

export function useUpdateTermsPolicy() {
  return useApiAction(
    ({ termsId, request }: { termsId: string; request: UpdateTermsPolicyRequest }) =>
      updateTermsPolicy(termsId, request),
    AFTER_SAVE,
  );
}

export function useDeleteTermsPolicy() {
  return useApiAction((termsId: string) => deleteTermsPolicies([termsId]), {
    invalidate: [TERMS_KEYS.all],
  });
}
