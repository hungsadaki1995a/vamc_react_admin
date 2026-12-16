import { keepPreviousData } from '@tanstack/react-query';
import { useApiQuery } from '@/hooks/use-api-query';
import { useApiAction, useApiDownload, useApiTask } from '@/hooks/use-api-action';
import type { PageQuery, PageResponse } from '@/api/common/api-utils';
import { getCommonCodes } from '@/api/common/common-code-api';
import type { CommonCode } from '@/api/common/common-code-api';
import { getNplFileBlob } from '@/api/npl/npl-file-api';
import {
  checkCollateralDeletion,
  createCollateralAsset,
  downloadCollateralAssetsExcel,
  getCollateralAsset,
  getCollateralTypeTree,
  requestCollateralDeletion,
  searchCollateralAssets,
  searchNpls,
  updateCollateralAsset,
} from '@/api/npl/npl-api';
import type {
  CollateralAssetDetail,
  CollateralAssetItem,
  CollateralSaveResult,
  CollateralSearch,
  CollateralTypeNode,
  SaveCollateralAssetRequest,
} from '@/api/npl/npl-api';
import { getActiveDistrictList, getActiveProvinceList } from '@/api/system/location-api';
import type { DistrictItem, ProvinceItem } from '@/api/system/location-api';
import { errorMessage } from '@/utils/system-utils';
import { syncStoredGroups, uploadNewGroups } from './collateral-files';
import type { CollateralFiles, CollateralStoredFiles } from './collateral-files';

// Data hooks of Collateral Asset Management — the screen never calls the API itself.

const COLLATERAL_ASSET_KEYS = {
  all: ['npl', 'collateral-assets'] as const,
  list: (search: CollateralSearch, query: PageQuery) => ['npl', 'collateral-assets', 'list', search, query] as const,
  detail: (cltrAstCd: string | null) => ['npl', 'collateral-assets', 'detail', cltrAstCd] as const,
  debtors: (bndCds: string[]) => ['npl', 'collateral-assets', 'debtors', bndCds] as const,
};
/** NPL Management: shows the linked collateral assets. */
const NPL_KEY = ['npl', 'npls'] as const;

const CODE_STALE_MS = 5 * 60 * 1000;
const NO_NODES: CollateralTypeNode[] = [];
const NO_CODES: CommonCode[] = [];

/** Paged collateral asset list. */
export function useCollateralAssets(search: CollateralSearch, query: PageQuery) {
  return useApiQuery<PageResponse<CollateralAssetItem>>(
    COLLATERAL_ASSET_KEYS.list(search, query),
    () => searchCollateralAssets(search, query),
    { placeholderData: keepPreviousData },
  );
}

/** One collateral asset; skipped while `cltrAstCd` is empty. */
export function useCollateralAsset(cltrAstCd: string | null) {
  return useApiQuery<CollateralAssetDetail>(
    COLLATERAL_ASSET_KEYS.detail(cltrAstCd),
    () => getCollateralAsset(cltrAstCd as string),
    { enabled: !!cltrAstCd },
  );
}

/** Category > Type > Sub-type > Detail Type. */
export function useCollateralTypeTree(): CollateralTypeNode[] {
  const { data } = useApiQuery<CollateralTypeNode[]>(['npl', 'collateral-type-tree'], getCollateralTypeTree, {
    staleTime: CODE_STALE_MS,
  });
  return data ?? NO_NODES;
}

/** Legal Status codes with their meaning (ⓘ tooltip). */
export function useLegalStatuses(): CommonCode[] {
  const { data } = useApiQuery<CommonCode[]>(
    ['common-codes', 'CLTR_AST_LGL_STTS_CD'],
    () => getCommonCodes('CLTR_AST_LGL_STTS_CD'),
    { staleTime: CODE_STALE_MS },
  );
  return data ?? NO_CODES;
}

export function useProvinces() {
  return useApiQuery<ProvinceItem[]>(['npl', 'provinces'], getActiveProvinceList, { staleTime: CODE_STALE_MS });
}

export function useDistricts(mctpvCd?: string) {
  return useApiQuery<DistrictItem[]>(
    ['npl', 'districts', mctpvCd],
    () => getActiveDistrictList(mctpvCd as string),
    { enabled: !!mctpvCd, staleTime: CODE_STALE_MS },
  );
}

/**
 * Debtor code per linked NPL, read from the NPL list: the collateral detail does not return it, and the NPL detail is
 * audited as a read of the debtor's personal data. An NPL that cannot be read is left out.
 */
export function useLinkedNplDebtors(bndCds: string[]) {
  return useApiQuery<Record<string, string>>(
    COLLATERAL_ASSET_KEYS.debtors(bndCds),
    async () => {
      const found = await Promise.allSettled(bndCds.map((bndCd) => searchNpls({ bndCd }, { page: 1, size: 10 })));
      const debtors: Record<string, string> = {};
      found.forEach((result, index) => {
        if (result.status !== 'fulfilled') return;
        const npl = result.value.data?.content.find((row) => row.bndCd === bndCds[index]);
        if (npl?.rprsDbtrCd) debtors[npl.bndCd] = npl.rprsDbtrCd;
      });
      return { success: true, message: '', data: debtors };
    },
    { enabled: bndCds.length > 0 },
  );
}

/** Content of a stored photo / video; skipped without a URL. */
export function useMediaBlob(url?: string) {
  return useApiQuery<Blob>(
    ['npl', 'media', url],
    async () => ({ success: true, message: '', data: await getNplFileBlob(url as string) }),
    { enabled: !!url, staleTime: Infinity, gcTime: 60_000, retry: false },
  );
}

/** All pages of the current search. */
export function useDownloadCollateralAssetsExcel() {
  return useApiDownload((search: CollateralSearch) => downloadCollateralAssetsExcel(search));
}

interface SaveVariables {
  /** Edit mode. */
  cltrAstCd?: string;
  request: SaveCollateralAssetRequest;
  files: CollateralFiles;
  stored: CollateralStoredFiles;
}

interface SaveOutcome extends Partial<CollateralSaveResult> {
  /** The record was saved, but its files were not completely updated. */
  fileError?: string;
}

export function useSaveCollateralAsset() {
  return useApiTask(
    async ({ cltrAstCd, request, files, stored }: SaveVariables): Promise<SaveOutcome> => {
      await uploadNewGroups(stored, files);
      const body = { ...request, ...stored.groups };
      const response = await (cltrAstCd ? updateCollateralAsset(cltrAstCd, body) : createCollateralAsset(body));
      try {
        await syncStoredGroups(stored, files);
        return { ...response.data };
      } catch (error) {
        return { ...response.data, fileError: errorMessage(error) };
      }
    },
    { invalidate: [COLLATERAL_ASSET_KEYS.all, NPL_KEY] },
  );
}

/** Rules blocking a deletion request, asked before the popup opens. */
export function useCheckCollateralDeletion() {
  return useApiAction((cltrAstCd: string) => checkCollateralDeletion(cltrAstCd));
}

export function useRequestCollateralDeletion() {
  return useApiAction(
    ({ cltrAstCd, ...request }: { cltrAstCd: string; reason: string; approverEmpNo: string }) =>
      requestCollateralDeletion(cltrAstCd, request),
    { invalidate: [COLLATERAL_ASSET_KEYS.all] },
  );
}
