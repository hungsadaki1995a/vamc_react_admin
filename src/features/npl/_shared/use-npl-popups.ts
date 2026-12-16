import { keepPreviousData } from '@tanstack/react-query';
import { useApiQuery } from '@/hooks/use-api-query';
import { useApiTask } from '@/hooks/use-api-action';
import { openAttachment } from '@/api/common/attachment-api';
import { apiDownload } from '@/api/common/api-utils';
import type { PageQuery, PageResponse } from '@/api/common/api-utils';
import { searchCollateralAssets } from '@/api/npl/npl-api';
import type { CollateralAssetItem, CollateralSearch } from '@/api/npl/npl-api';
import { getBranches, getBranchesByInstitution, getInstitutions } from '@/api/system/institution-api';
import type { BranchListItem } from '@/api/system/institution-api';
import type { ApiResponse } from '@/lib/api/types';

// Data hooks of the popups shared by the NPL Information Management screens.

export interface CreditorSearch {
  fnstNm: string;
  fnstBrnchNm: string;
}

export interface CreditorPage extends PageResponse<BranchListItem> {
  /** More institutions match the name than the popup looks into: nothing is listed. */
  tooManyInstitutions?: boolean;
}

/** The branch API has no institution name filter: matching institutions are read one by one, up to this many. */
const MAX_INSTITUTIONS = 20;

const compare = (a: unknown, b: unknown) =>
  typeof a === 'number' && typeof b === 'number' ? a - b : String(a ?? '').localeCompare(String(b ?? ''), 'vi');

async function searchCreditors(search: CreditorSearch, query: PageQuery): Promise<ApiResponse<CreditorPage>> {
  const branchName = search.fnstBrnchNm.trim();
  const institutionName = search.fnstNm.trim();
  if (!institutionName) return getBranches({ keyword: branchName, useYn: 'Y' }, query);

  const found = await getInstitutions({ fnstNm: institutionName, useYn: 'Y' }, { page: 1, size: MAX_INSTITUTIONS });
  const toPage = (rows: BranchListItem[], tooManyInstitutions = false): ApiResponse<CreditorPage> => ({
    ...found,
    data: {
      content: rows.slice((query.page - 1) * query.size, query.page * query.size),
      page: query.page,
      size: query.size,
      totalElements: rows.length,
      totalPages: Math.ceil(rows.length / query.size),
      tooManyInstitutions,
    },
  });
  if ((found.data?.totalElements ?? 0) > MAX_INSTITUTIONS) return toPage([], true);

  const lists = await Promise.all(
    (found.data?.content ?? []).map(async (institution) => {
      const branches = await getBranchesByInstitution(institution.fnstCd);
      return (branches.data ?? []).map((branch): BranchListItem => ({ ...branch, fnstNm: institution.fnstNm }));
    }),
  );
  const keyword = branchName.toLowerCase();
  const rows = lists
    .flat()
    .filter((branch) => branch.useYn === 'Y' && branch.fnstBrnchNm.toLowerCase().includes(keyword));
  if (query.sortBy) {
    const key = query.sortBy as keyof BranchListItem;
    const direction = query.sortDirection === 'DESC' ? -1 : 1;
    rows.sort((a, b) => direction * compare(a[key], b[key]));
  }
  return toPage(rows);
}

/** Active branches of active financial institutions (Finance Code Management). */
export function useCreditors(search: CreditorSearch, query: PageQuery) {
  return useApiQuery<CreditorPage>(['npl', 'creditor-search', search, query], () => searchCreditors(search, query), {
    placeholderData: keepPreviousData,
  });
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
