import { keepPreviousData } from '@tanstack/react-query';
import { useApiQuery } from '@/hooks/use-api-query';
import { useApiTask } from '@/hooks/use-api-action';
import { openAttachment } from '@/api/common/attachment-api';
import { apiDownload } from '@/api/common/api-utils';
import type { PageQuery, PageResponse } from '@/api/common/api-utils';
import { searchCollateralAssets, searchNplCreditors } from '@/api/npl/npl-api';
import type { CollateralAssetItem, CollateralSearch, NplCreditor } from '@/api/npl/npl-api';

// Data hooks of the popups shared by the NPL Information Management screens.

export interface CreditorSearch {
  fnstNm: string;
  fnstBrnchNm: string;
}

/** Creditor Search (`/api/v1/npl-creditors`): active branches of active financial institutions. */
export function useCreditors(search: CreditorSearch, query: PageQuery) {
  const params = { fnstNm: search.fnstNm.trim(), fnstBrnchNm: search.fnstBrnchNm.trim() };
  return useApiQuery<PageResponse<NplCreditor>>(
    ['npl', 'creditor-search', params, query],
    () => searchNplCreditors(params, query),
    { placeholderData: keepPreviousData },
  );
}

export function useCollateralAssetSearch(search: CollateralSearch, query: PageQuery) {
  return useApiQuery<PageResponse<CollateralAssetItem>>(
    ['npl', 'collateral-assets', 'search', search, query],
    () => searchCollateralAssets(search, query),
    { placeholderData: keepPreviousData },
  );
}

export function useOpenNplFile() {
  return useApiTask((url: string) => openAttachment(url));
}

export function useDownloadNplFile() {
  return useApiTask(({ url, name }: { url: string; name: string }) => apiDownload(url, name));
}
