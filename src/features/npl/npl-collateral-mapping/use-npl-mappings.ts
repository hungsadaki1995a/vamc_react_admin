import { keepPreviousData } from '@tanstack/react-query';
import { useApiQuery } from '@/hooks/use-api-query';
import { useApiAction, useApiTask } from '@/hooks/use-api-action';
import type { PageQuery, PageResponse } from '@/api/common/api-utils';
import {
  getCollateralAsset,
  getNplMapping,
  saveNplMapping,
  searchNplMappings,
} from '@/api/npl/npl-api';
import type {
  CollateralAssetItem,
  NplMappingCollateral,
  NplMappingDetail,
  NplMappingItem,
  NplMappingSearch,
} from '@/api/npl/npl-api';

// Data hooks of NPL-Collateral Mapping — the screen never calls the API itself.

const MAPPING_KEYS = {
  all: ['npl', 'mappings'] as const,
  list: (search: NplMappingSearch, query: PageQuery) =>
    ['npl', 'mappings', 'list', search, query] as const,
  detail: (bndCd: string | null) => ['npl', 'mappings', 'detail', bndCd] as const,
};
/** Screens showing the links between NPLs and collateral assets. */
const LINKED_KEYS = [
  ['npl', 'npls'],
  ['npl', 'collateral-assets'],
] as const;

/** Paged NPL list; links and Link Change also follow other screens, so it is never taken from the cache alone. */
export function useNplMappings(search: NplMappingSearch, query: PageQuery) {
  return useApiQuery<PageResponse<NplMappingItem>>(
    MAPPING_KEYS.list(search, query),
    () => searchNplMappings(search, query),
    { placeholderData: keepPreviousData, staleTime: 0 },
  );
}

/** Selected NPL with its linked collateral assets. */
export function useNplMapping(bndCd: string | null) {
  return useApiQuery<NplMappingDetail>(
    MAPPING_KEYS.detail(bndCd),
    () => getNplMapping(bndCd ?? ''),
    {
      enabled: bndCd !== null,
      staleTime: 0,
    },
  );
}

/** Saves the whole list of linked collateral assets. */
export function useSaveNplMapping() {
  return useApiAction(
    ({ bndCd, cltrAstCds }: { bndCd: string; cltrAstCds: string[] }) =>
      saveNplMapping(bndCd, cltrAstCds),
    { invalidate: [MAPPING_KEYS.all, ...LINKED_KEYS] },
  );
}

/**
 * Rows for the assets picked in the search popup. The search does not return the Credit Collateral Code and the Credit
 * Contract No., so each asset is read; one that cannot be read keeps the values of the search.
 */
export function useReadPickedCollaterals() {
  return useApiTask((assets: CollateralAssetItem[]) =>
    Promise.all(
      assets.map(async (asset): Promise<NplMappingCollateral> => {
        const detail = await getCollateralAsset(asset.cltrAstCd).then(
          (response) => response.data,
          () => null,
        );
        return {
          cltrAstCd: asset.cltrAstCd,
          crdCltCd: detail?.crdCltCd,
          lonCtrNum: detail?.lonCtrNum,
          cltrAstTypeCd: asset.cltrAstTypeCd,
          cltrAstTypeNm: asset.cltrAstTypeNm,
          cltrAstLclsfNm: asset.cltrAstLclsfNm,
          rcntCltrWrthAmt: asset.rcntCltrWrthAmt,
          crncCd: asset.crncCd,
          linkedBndCnt: asset.bndCnt,
        };
      }),
    ),
  );
}
