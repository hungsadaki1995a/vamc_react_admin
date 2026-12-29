import { useMemo } from 'react';
import { keepPreviousData } from '@tanstack/react-query';
import { useApiQuery } from '@/hooks/use-api-query';
import { useApiAction, useApiDownload, useApiTask } from '@/hooks/use-api-action';
import type { CodeSelectOption } from '@/hooks/use-common-codes';
import {
  checkNplDeletion,
  createNpl,
  downloadNplsExcel,
  getNpl,
  requestNplDeletion,
  searchNpls,
  updateNpl,
  updateNplDisclosure,
} from '@/api/npl/npl-api';
import type {
  NplDetail,
  NplItem,
  NplSaveResult,
  NplSearch,
  SaveNplRequest,
} from '@/api/npl/npl-api';
import type { PageQuery, PageResponse } from '@/api/common/api-utils';
import { errorMessage } from '@/utils/system-utils';
import { deleteRemoved, uploadPending } from '../_shared/stored-files';
import { toCodeOptions, useCodeGroups } from '../_shared/use-code-groups';
import { NPL_CODE_GROUPS } from './npl-fields';
import type { NplFileGroup, NplFormFiles, NplStoredFiles } from './npl-save';

// Data hooks of NPL Management — the screen never calls the API itself.

const FILTER_GROUPS = [
  'EXPSR_STTS_CD',
  'NPL_AST_SE_CD',
  'BND_MTRY_SE_CD',
  'BND_CLSF_GRD_CD',
] as const;

export interface NplFilterCodes {
  /** Disclosure Status. */
  disclosures: CodeSelectOption[];
  /** Asset Category. */
  categories: CodeSelectOption[];
  /** NPL Term. */
  terms: CodeSelectOption[];
  /** Internal Debt Classification. */
  classifications: CodeSelectOption[];
}

/** Options of the Register/Edit popup's select items by code group, from one `/api/v1/codes` call. */
export function useNplFormCodes(): Record<string, CodeSelectOption[]> {
  const codes = useCodeGroups(NPL_CODE_GROUPS);
  return useMemo(
    () => Object.fromEntries(NPL_CODE_GROUPS.map((group) => [group, toCodeOptions(codes[group])])),
    [codes],
  );
}

/** Options of the filter panel, from one `/api/v1/codes` call. */
export function useNplFilterCodes(): NplFilterCodes {
  const codes = useCodeGroups(FILTER_GROUPS);
  return useMemo(
    () => ({
      disclosures: toCodeOptions(codes.EXPSR_STTS_CD),
      categories: toCodeOptions(codes.NPL_AST_SE_CD),
      terms: toCodeOptions(codes.BND_MTRY_SE_CD),
      classifications: toCodeOptions(codes.BND_CLSF_GRD_CD),
    }),
    [codes],
  );
}

const NPL_KEYS = {
  all: ['npl', 'npls'] as const,
  list: (search: NplSearch, query: PageQuery) => ['npl', 'npls', 'list', search, query] as const,
  details: ['npl', 'npls', 'detail'] as const,
  detail: (bndCd: string | null) => ['npl', 'npls', 'detail', bndCd] as const,
};
/** Screens showing NPL data next to their own. */
const LINKED_KEYS = [
  ['npl', 'lots'],
  ['npl', 'debtors'],
  ['npl', 'collateral-assets'],
  ['npl', 'mappings'],
] as const;

/** Paged NPL list. */
export function useNpls(search: NplSearch, query: PageQuery) {
  return useApiQuery<PageResponse<NplItem>>(
    NPL_KEYS.list(search, query),
    () => searchNpls(search, query),
    {
      placeholderData: keepPreviousData,
    },
  );
}

/** One NPL; skipped while `bndCd` is empty. */
export function useNpl(bndCd: string | null) {
  return useApiQuery<NplDetail>(NPL_KEYS.detail(bndCd), () => getNpl(bndCd as string), {
    enabled: !!bndCd,
  });
}

/** All pages of the current search. */
export function useDownloadNplsExcel() {
  return useApiDownload((search: NplSearch) => downloadNplsExcel(search));
}

interface SaveNplVariables {
  /** Edit mode. */
  bndCd?: string;
  request: SaveNplRequest;
  files: NplFormFiles;
  stored: NplStoredFiles;
}

interface SaveNplOutcome extends NplSaveResult {
  /** The NPL was saved, but its files were not completely updated. */
  fileError?: string;
}

const FILE_GROUPS: readonly [NplFileGroup, keyof NplFormFiles][] = [
  ['fileUnqId', 'related'],
  ['evlFileUnqId', 'evaluation'],
];

/** Register / edit. Groups the NPL does not have yet are uploaded first and belong to nothing until the save succeeds. */
export function useSaveNpl() {
  return useApiTask(
    async ({ bndCd, request, files, stored }: SaveNplVariables): Promise<SaveNplOutcome> => {
      const upload = async (newGroupsOnly: boolean) => {
        for (const [group, list] of FILE_GROUPS) {
          if (!newGroupsOnly || !stored.groups[group])
            await uploadPending('npl', 'files', stored, group, files[list]);
        }
      };
      await upload(true);
      const body = { ...request, ...stored.groups };
      const response = await (bndCd ? updateNpl(bndCd, body) : createNpl(body));
      try {
        await deleteRemoved('npl', stored, [...files.related, ...files.evaluation]);
        await upload(false);
        return { ...response.data };
      } catch (error) {
        return { ...response.data, fileError: errorMessage(error) };
      }
    },
    { invalidate: [NPL_KEYS.all, ...LINKED_KEYS] },
  );
}

/** Rules blocking a deletion request, asked before the Request Deletion popup opens. */
export function useCheckNplDeletion() {
  return useApiAction((bndCd: string) => checkNplDeletion(bndCd));
}

/**
 * Opens the deletion approval. Only the open detail is fetched again: it then has the waiting request, which locks
 * [Edit] and [Request Deletion]. The list does not change until the approver decides.
 */
export function useRequestNplDeletion() {
  return useApiAction(
    ({ bndCd, ...request }: { bndCd: string; reason: string; approverEmpNo: string }) =>
      requestNplDeletion(bndCd, request),
    { invalidate: [NPL_KEYS.details] },
  );
}

/** [Suspend Disclosure]: hides the NPL and its collaterals on the platform. */
export function useSuspendDisclosure() {
  return useApiAction(
    (bndCd: string) =>
      updateNplDisclosure(bndCd, {
        expsrYn: 'N',
        reason: 'Disclosure suspended in NPL Management',
      }),
    { invalidate: [NPL_KEYS.all] },
  );
}
