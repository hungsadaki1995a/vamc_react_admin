import { keepPreviousData } from '@tanstack/react-query';
import { useApiQuery } from '@/hooks/use-api-query';
import { useApiAction, useApiDownload } from '@/hooks/use-api-action';
import { downloadNplsExcel, getNpl, searchNpls, updateNplDisclosure } from '@/api/npl/npl-api';
import type { NplDetail, NplItem, NplSearch } from '@/api/npl/npl-api';
import type { PageQuery, PageResponse } from '@/api/common/api-utils';

// Data hooks of NPL Management — the screen never calls the API itself.

const NPL_KEYS = {
  all: ['npl', 'npls'] as const,
  list: (search: NplSearch, query: PageQuery) => ['npl', 'npls', 'list', search, query] as const,
  detail: (bndCd: string | null) => ['npl', 'npls', 'detail', bndCd] as const,
};

/** Paged NPL list. */
export function useNpls(search: NplSearch, query: PageQuery) {
  return useApiQuery<PageResponse<NplItem>>(NPL_KEYS.list(search, query), () => searchNpls(search, query), {
    placeholderData: keepPreviousData,
  });
}

/** One NPL; skipped while `bndCd` is empty. */
export function useNpl(bndCd: string | null) {
  return useApiQuery<NplDetail>(NPL_KEYS.detail(bndCd), () => getNpl(bndCd as string), { enabled: !!bndCd });
}

/** All pages of the current search. */
export function useDownloadNplsExcel() {
  return useApiDownload((search: NplSearch) => downloadNplsExcel(search));
}

/** [Suspend Disclosure]: hides the NPL and its collaterals on the platform. */
export function useSuspendDisclosure() {
  return useApiAction(
    (bndCd: string) => updateNplDisclosure(bndCd, { expsrYn: 'N', reason: 'Disclosure suspended in NPL Management' }),
    { invalidate: [NPL_KEYS.all] },
  );
}
