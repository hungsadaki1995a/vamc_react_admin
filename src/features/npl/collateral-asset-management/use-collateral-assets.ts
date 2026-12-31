import { useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import { keepPreviousData } from '@tanstack/react-query';
import { useApiQuery } from '@/hooks/use-api-query';
import { useApiAction, useApiDownload, useApiTask } from '@/hooks/use-api-action';
import type { CodeSelectOption } from '@/hooks/use-common-codes';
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
import { toCodeOptions, useCodeGroups } from '../_shared/use-code-groups';
import { syncStoredGroups, uploadNewGroups } from './collateral-files';
import type { CollateralFiles, CollateralStoredFiles } from './collateral-files';

// Data hooks of Collateral Asset Management — the screen never calls the API itself.

const COLLATERAL_ASSET_KEYS = {
  all: ['npl', 'collateral-assets'] as const,
  list: (search: CollateralSearch, query: PageQuery) =>
    ['npl', 'collateral-assets', 'list', search, query] as const,
  detail: (cltrAstCd: string | null) => ['npl', 'collateral-assets', 'detail', cltrAstCd] as const,
  debtors: (bndCds: string[]) => ['npl', 'collateral-assets', 'debtors', bndCds] as const,
};
/** NPL Management: shows the linked collateral assets. */
const NPL_KEY = ['npl', 'npls'] as const;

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
export function useCollateralTypeTree(enabled = true): CollateralTypeNode[] {
  const { i18n } = useTranslation();
  const { data } = useApiQuery<CollateralTypeNode[]>(
    ['npl', 'collateral-type-tree', i18n.language],
    getCollateralTypeTree,
    {
      enabled,
    },
  );
  return data ?? NO_NODES;
}

/** Code groups of the Register/Edit popup's select boxes, loaded in one `/api/v1/codes` call. */
const FORM_GROUPS = [
  'CRNC_CD',
  'CIC_CLTR_TYPE_CD',
  'ACINSP_YN',
  'OWN_TYP_CD',
  'CLTR_AST_LGL_STTS_CD',
  'NOTAR_YN',
  'CLTR_RGHT_STNG_REG_YN',
  'WGT_UNT_CD',
] as const;

export interface CollateralFormCodes {
  /** Currency (CRNC_CD), shown by code. */
  crncCd: CodeSelectOption[];
  /** Collateral Type Code (CIC code table 12), shown as "code - name". */
  cltTypCd: CodeSelectOption[];
  /** Due Diligence. */
  acinspYn: CodeSelectOption[];
  /** Owned by Borrower / Third Party. */
  ownTypCd: CodeSelectOption[];
  cltrAstLglSttsCd: CodeSelectOption[];
  /** Notarization Status. */
  notarYn: CodeSelectOption[];
  /** Secured Transaction Registration. */
  cltrRghtStngRegYn: CodeSelectOption[];
  /** Weight Unit. */
  wgtUntCd: CodeSelectOption[];
}

/** Options of the Register/Edit popup's select boxes, by item. */
export function useCollateralFormCodes(): CollateralFormCodes {
  const codes = useCodeGroups(FORM_GROUPS);
  return useMemo(
    () => ({
      crncCd: (codes.CRNC_CD ?? []).map(({ cd }) => ({ value: cd, label: cd })),
      cltTypCd: (codes.CIC_CLTR_TYPE_CD ?? []).map(({ cd, cdNm }) => ({
        value: cd,
        label: `${cd} - ${cdNm}`,
      })),
      acinspYn: toCodeOptions(codes.ACINSP_YN),
      ownTypCd: toCodeOptions(codes.OWN_TYP_CD),
      cltrAstLglSttsCd: toCodeOptions(codes.CLTR_AST_LGL_STTS_CD),
      notarYn: toCodeOptions(codes.NOTAR_YN),
      cltrRghtStngRegYn: toCodeOptions(codes.CLTR_RGHT_STNG_REG_YN),
      wgtUntCd: toCodeOptions(codes.WGT_UNT_CD),
    }),
    [codes],
  );
}

/** Legal Status codes of the list filter, the list and the detail popup. */
export function useLegalStatuses(): CommonCode[] {
  const { i18n } = useTranslation();
  const { data } = useApiQuery<CommonCode[]>(
    ['common-codes', 'CLTR_AST_LGL_STTS_CD', i18n.language],
    () => getCommonCodes('CLTR_AST_LGL_STTS_CD'),
  );
  return data ?? NO_CODES;
}

export function useProvinces() {
  return useApiQuery<ProvinceItem[]>(['npl', 'provinces'], getActiveProvinceList);
}

export function useDistricts(mctpvCd?: string) {
  return useApiQuery<DistrictItem[]>(
    ['npl', 'districts', mctpvCd],
    () => getActiveDistrictList(mctpvCd as string),
    { enabled: !!mctpvCd },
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
      const found = await Promise.allSettled(
        bndCds.map((bndCd) => searchNpls({ bndCd }, { page: 1, size: 10 })),
      );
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
    { enabled: !!url, staleTime: Infinity, retry: false },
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
      const response = await (cltrAstCd
        ? updateCollateralAsset(cltrAstCd, body)
        : createCollateralAsset(body));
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
