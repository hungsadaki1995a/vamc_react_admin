import { useMemo } from 'react';
import { keepPreviousData } from '@tanstack/react-query';
import { useApiQuery } from '@/hooks/use-api-query';
import { useApiDownload, useApiTask } from '@/hooks/use-api-action';
import type { CodeSelectOption } from '@/hooks/use-common-codes';
import type { PageQuery, PageResponse } from '@/api/common/api-utils';
import { getCodeGroups } from '@/api/common/common-code-api';
import type { CodeLookup } from '@/api/common/common-code-api';
import { createDebtor, downloadDebtorsExcel, getDebtor, searchDebtors, updateDebtor } from '@/api/npl/npl-api';
import type { DebtorDetail, DebtorItem, DebtorSearch, SaveDebtorRequest } from '@/api/npl/npl-api';
import { errorMessage } from '@/utils/system-utils';
import type { NplFile } from '../_shared/npl-file';
import { deleteRemoved, uploadPending } from '../_shared/stored-files';
import type { StoredFiles } from '../_shared/stored-files';

// Data hooks of Debtor Management — the screen never calls the API itself.

const DEBTOR_KEYS = {
  all: ['npl', 'debtors'] as const,
  list: (search: DebtorSearch, query: PageQuery) => ['npl', 'debtors', 'list', search, query] as const,
  detail: (dbtrCd: string) => ['npl', 'debtors', 'detail', dbtrCd] as const,
};
/** Screens showing the debtor of an NPL: a save can link NPLs. */
const LINKED_KEYS = [
  ['npl', 'npls'],
  ['npl', 'collateral-assets'],
] as const;

// ── Codes ────────────────────────────────────────────────────────────────────

const NO_CODES: Record<string, CodeLookup[]> = {};

/** Active codes of the groups in one call (`/api/v1/codes/{groups}`), in server order, kept for 5 minutes. */
function useCodeGroups(groups: readonly string[]): Record<string, CodeLookup[]> {
  const { data = NO_CODES } = useApiQuery<Record<string, CodeLookup[]>>(
    ['codes', ...groups],
    () => getCodeGroups([...groups]),
    { staleTime: 5 * 60 * 1000 },
  );
  return data;
}

const toOptions = (codes: CodeLookup[] = []): CodeSelectOption[] =>
  codes.map(({ cd, cdNm }) => ({ value: cd, label: cdNm }));

const TYPE_GROUPS = ['DBTR_TYPE_CD'] as const;

/** Type options of the filter. */
export function useDebtorTypes(): CodeSelectOption[] {
  const codes = useCodeGroups(TYPE_GROUPS);
  return useMemo(() => toOptions(codes.DBTR_TYPE_CD), [codes]);
}

const FORM_GROUPS = ['DBTR_TYPE_CD', 'DBTR_CRDNT_ATT_GRD_NO', 'ENT_SALS_STTS_YN', 'CIC_NPL_PRCS_CD', 'ENT_SHP_CD'] as const;

export interface DebtorFormCodes {
  /** Customer Type. */
  types: CodeSelectOption[];
  /** Cooperation Attitude. */
  attitudes: CodeSelectOption[];
  /** Business Status. */
  businessStatuses: CodeSelectOption[];
  /** Actions Taken by Credit Institution. */
  actions: CodeSelectOption[];
  /** Enterprise Type. */
  enterpriseTypes: CodeSelectOption[];
}

/** Options of the Register/Edit popup's select boxes. */
export function useDebtorFormCodes(): DebtorFormCodes {
  const codes = useCodeGroups(FORM_GROUPS);
  return useMemo(
    () => ({
      types: toOptions(codes.DBTR_TYPE_CD),
      attitudes: toOptions(codes.DBTR_CRDNT_ATT_GRD_NO),
      businessStatuses: toOptions(codes.ENT_SALS_STTS_YN),
      actions: toOptions(codes.CIC_NPL_PRCS_CD),
      enterpriseTypes: toOptions(codes.ENT_SHP_CD),
    }),
    [codes],
  );
}

/** Paged debtor list. */
export function useDebtors(search: DebtorSearch, query: PageQuery) {
  return useApiQuery<PageResponse<DebtorItem>>(DEBTOR_KEYS.list(search, query), () => searchDebtors(search, query), {
    placeholderData: keepPreviousData,
  });
}

/** One debtor (audited by the server as a read of personal data). */
export function useDebtor(dbtrCd: string) {
  return useApiQuery<DebtorDetail>(DEBTOR_KEYS.detail(dbtrCd), () => getDebtor(dbtrCd));
}

/** All pages of the current search, in the order of the list. */
export function useDownloadDebtorsExcel() {
  return useApiDownload((search: DebtorSearch & Pick<PageQuery, 'sortBy' | 'sortDirection'>) => downloadDebtorsExcel(search));
}

/** Related Files: one group, sent in `atchFile`. */
export type DebtorStoredFiles = StoredFiles<'atchFile'>;

interface SaveVariables {
  /** Edit mode. */
  dbtrCd?: string;
  request: SaveDebtorRequest;
  files: NplFile[];
  stored: DebtorStoredFiles;
}

interface SaveOutcome {
  /** The debtor was saved, but its files were not completely updated. */
  fileError?: string;
}

export function useSaveDebtor() {
  return useApiTask(
    async ({ dbtrCd, request, files, stored }: SaveVariables): Promise<SaveOutcome> => {
      const upload = () => uploadPending('debtor', 'files', stored, 'atchFile', files);
      if (!stored.groups.atchFile) await upload();
      const body = { ...request, ...stored.groups };
      await (dbtrCd ? updateDebtor(dbtrCd, body) : createDebtor(body));
      try {
        await deleteRemoved('debtor', stored, files);
        await upload();
        return {};
      } catch (error) {
        return { fileError: errorMessage(error) };
      }
    },
    { invalidate: [DEBTOR_KEYS.all, ...LINKED_KEYS] },
  );
}
