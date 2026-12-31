import { useMemo } from 'react';
import { keepPreviousData } from '@tanstack/react-query';
import { useApiQuery } from '@/hooks/use-api-query';
import { useApiDownload, useApiTask } from '@/hooks/use-api-action';
import type { CodeSelectOption } from '@/hooks/use-common-codes';
import type { PageQuery, PageResponse } from '@/api/common/api-utils';
import {
  createDebtor,
  downloadDebtorsExcel,
  getDebtor,
  searchDebtors,
  updateDebtor,
} from '@/api/npl/npl-api';
import type { DebtorDetail, DebtorItem, DebtorSearch, SaveDebtorRequest } from '@/api/npl/npl-api';
import { errorMessage } from '@/utils/system-utils';
import type { NplFile } from '../_shared/npl-file';
import { toCodeOptions, useCodeGroups } from '../_shared/use-code-groups';
import { deleteRemoved, uploadPending } from '../_shared/stored-files';
import type { StoredFiles } from '../_shared/stored-files';
import { PERSONAL_ID_TYPES } from './debtor-utils';

// Data hooks of Debtor Management — the screen never calls the API itself.

const DEBTOR_KEYS = {
  all: ['npl', 'debtors'] as const,
  list: (search: DebtorSearch, query: PageQuery) =>
    ['npl', 'debtors', 'list', search, query] as const,
  detail: (dbtrCd: string) => ['npl', 'debtors', 'detail', dbtrCd] as const,
};
/** Screens showing the debtor of an NPL: a save can link NPLs. */
const LINKED_KEYS = [
  ['npl', 'npls'],
  ['npl', 'collateral-assets'],
] as const;

// ── Codes ────────────────────────────────────────────────────────────────────

const TYPE_GROUPS = ['DBTR_TYPE_CD'] as const;

/** Type options of the filter. */
export function useDebtorTypes(): CodeSelectOption[] {
  const codes = useCodeGroups(TYPE_GROUPS);
  return useMemo(() => toCodeOptions(codes.DBTR_TYPE_CD), [codes]);
}

const FORM_GROUPS = [
  'DBTR_TYPE_CD',
  'DBTR_CRDNT_ATT_GRD_NO',
  'ENT_SALS_STTS_YN',
  'CIC_NPL_PRCS_CD',
  'CIC_ENT_SHP_CD',
  'UII_SE_CD',
] as const;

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
  /** ID Type of an individual. */
  idTypes: CodeSelectOption[];
}

/** Options of the Register/Edit popup's select boxes. */
export function useDebtorFormCodes(): DebtorFormCodes {
  const codes = useCodeGroups(FORM_GROUPS);
  return useMemo(
    () => ({
      types: toCodeOptions(codes.DBTR_TYPE_CD),
      attitudes: toCodeOptions(codes.DBTR_CRDNT_ATT_GRD_NO),
      businessStatuses: toCodeOptions(codes.ENT_SALS_STTS_YN),
      actions: toCodeOptions(codes.CIC_NPL_PRCS_CD),
      enterpriseTypes: toCodeOptions(codes.CIC_ENT_SHP_CD),
      idTypes: toCodeOptions(codes.UII_SE_CD).filter(({ value }) =>
        PERSONAL_ID_TYPES.includes(value),
      ),
    }),
    [codes],
  );
}

/** Paged debtor list. */
export function useDebtors(search: DebtorSearch, query: PageQuery) {
  return useApiQuery<PageResponse<DebtorItem>>(
    DEBTOR_KEYS.list(search, query),
    () => searchDebtors(search, query),
    {
      placeholderData: keepPreviousData,
    },
  );
}

/** One debtor (audited by the server as a read of personal data). */
export function useDebtor(dbtrCd: string) {
  return useApiQuery<DebtorDetail>(DEBTOR_KEYS.detail(dbtrCd), () => getDebtor(dbtrCd));
}

/** All pages of the current search, in the order of the list. */
export function useDownloadDebtorsExcel() {
  return useApiDownload((search: DebtorSearch & Pick<PageQuery, 'sortBy' | 'sortDirection'>) =>
    downloadDebtorsExcel(search),
  );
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
