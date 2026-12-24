import { keepPreviousData, useQueryClient } from '@tanstack/react-query';
import { useApiQuery } from '@/hooks/use-api-query';
import { useApiAction, useApiDownload } from '@/hooks/use-api-action';
import type { PageQuery, PageResponse } from '@/api/common/api-utils';
import {
  createNplLot,
  downloadNplLotTemplate,
  downloadNplLotsExcel,
  getNplLot,
  getNplLotCandidates,
  getNplLotNpls,
  getNplLots,
  saveNplLotNpls,
  updateNplLot,
  uploadNplLots,
  validateNplLotUpload,
} from '@/api/npl/npl-api';
import type {
  NplLotCandidateSearch,
  NplLotDetail,
  NplLotItem,
  NplLotNpl,
  NplLotSearch,
  SaveNplLotRequest,
} from '@/api/npl/npl-api';

// Data hooks of NPL LOT Change Management — the screen never calls the API itself.

const LOT_KEYS = {
  all: ['npl', 'lots'] as const,
  lists: ['npl', 'lots', 'list'] as const,
  list: (search: NplLotSearch, query: PageQuery) => ['npl', 'lots', 'list', search, query] as const,
  detail: (bndLotId: string | null) => ['npl', 'lots', 'detail', bndLotId] as const,
  npls: (bndLotId: string | null) => ['npl', 'lots', 'npls', bndLotId] as const,
  candidates: (bndLotId: string, search: NplLotCandidateSearch, query: PageQuery) =>
    ['npl', 'lots', 'candidates', bndLotId, search, query] as const,
};
/** NPL Management shows the LOT of an NPL. */
const NPL_KEY = ['npl', 'npls'] as const;

/** Paged LOT list. */
export function useNplLots(search: NplLotSearch, query: PageQuery) {
  const { page, size, sortBy, sortDirection } = query;
  return useApiQuery<PageResponse<NplLotItem>>(
    LOT_KEYS.list(search, query),
    () => getNplLots(search, page, size, { sortBy, sortDirection }),
    { placeholderData: keepPreviousData },
  );
}

/** Selected LOT; always read again, its lock follows the disclosure of its NPLs. */
export function useNplLot(bndLotId: string | null) {
  return useApiQuery<NplLotDetail>(LOT_KEYS.detail(bndLotId), () => getNplLot(bndLotId ?? ''), {
    enabled: bndLotId !== null,
    staleTime: 0,
  });
}

/** Saved NPLs of the selected LOT. */
export function useNplLotNpls(bndLotId: string | null) {
  return useApiQuery<NplLotNpl[]>(LOT_KEYS.npls(bndLotId), () => getNplLotNpls(bndLotId ?? ''), {
    enabled: bndLotId !== null,
    staleTime: 0,
  });
}

/** NPLs that can be added: in no LOT, not locked, in the currency of the LOT. */
export function useNplLotCandidates(
  bndLotId: string,
  search: NplLotCandidateSearch,
  query: PageQuery,
) {
  return useApiQuery<PageResponse<NplLotNpl>>(
    LOT_KEYS.candidates(bndLotId, search, query),
    () => getNplLotCandidates(bndLotId, search, query),
    { placeholderData: keepPreviousData, staleTime: 0 },
  );
}

interface SaveLotVariables {
  /** Edit mode. */
  bndLotId?: string;
  request: SaveNplLotRequest;
}

/** The LOT with the values just saved. */
const withSaved = (
  lot: NplLotDetail,
  { bndLotNm, bndLotExpln, prpDspslPrc }: SaveNplLotRequest,
): NplLotDetail => ({
  ...lot,
  bndLotNm,
  bndLotExpln: bndLotExpln ?? undefined,
  prpDspslPrc: prpDspslPrc ?? undefined,
});

/**
 * Register / Edit. Only the list reloads: after an edit the LOT and its NPLs are not read again
 * (the cached LOT takes the saved values for the panel and the next [Edit]); they are read when
 * the LOT is selected again.
 */
export function useSaveNplLot() {
  const queryClient = useQueryClient();
  return useApiAction(
    async ({ bndLotId, request }: SaveLotVariables) => {
      if (!bndLotId) return createNplLot(request);
      const response = await updateNplLot(bndLotId, request);
      if (response.success) {
        queryClient.setQueryData<NplLotDetail>(
          LOT_KEYS.detail(bndLotId),
          (lot) => lot && withSaved(lot, request),
        );
      }
      return response;
    },
    { invalidate: [LOT_KEYS.lists, NPL_KEY] },
  );
}

/** Saves the whole NPL list of a LOT. */
export function useSaveNplLotNpls() {
  return useApiAction(
    ({ bndLotId, bndCds }: { bndLotId: string; bndCds: string[] }) =>
      saveNplLotNpls(bndLotId, bndCds),
    { invalidate: [LOT_KEYS.all, NPL_KEY] },
  );
}

/** Reads the LOT again, e.g. after a refused save because it got locked meanwhile. */
export function useRefreshNplLot() {
  const queryClient = useQueryClient();
  return (bndLotId: string) =>
    queryClient.invalidateQueries({ queryKey: LOT_KEYS.detail(bndLotId) });
}

/** Checks the rows of an upload file; nothing is saved. */
export function useValidateNplLotUpload() {
  return useApiAction(validateNplLotUpload);
}

export function useUploadNplLots() {
  return useApiAction(uploadNplLots, { invalidate: [LOT_KEYS.all, NPL_KEY] });
}

export function useDownloadNplLotTemplate() {
  return useApiDownload(downloadNplLotTemplate);
}

/** All pages of the current search, in the order of the list. */
export function useDownloadNplLotsExcel() {
  return useApiDownload(downloadNplLotsExcel);
}
