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

const TYPE_GROUP = 'DBTR_TYPE_CD';

/** Type options of the filter: codes in use, in server order. */
export function useDebtorTypes(): CodeSelectOption[] {
  const { data } = useApiQuery<Record<string, CodeLookup[]>>(
    ['codes', TYPE_GROUP],
    () => getCodeGroups([TYPE_GROUP]),
    { staleTime: 5 * 60 * 1000 },
  );
  return useMemo(() => (data?.[TYPE_GROUP] ?? []).map(({ cd, cdNm }) => ({ value: cd, label: cdNm })), [data]);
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
