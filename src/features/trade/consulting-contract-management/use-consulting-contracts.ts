import { keepPreviousData } from '@tanstack/react-query';
import { useApiDownload } from '@/hooks/use-api-action';
import { useApiQuery } from '@/hooks/use-api-query';
import type { PageQuery } from '@/api/common/api-utils';
import {
  downloadConsultingContractsExcel,
  getConsultingContract,
  getConsultingContracts,
} from '@/api/trade/consulting-contract-api';
import type { ConsultingContractSearch } from '@/api/trade/consulting-contract-api';

// Reads of the Consulting Contract screens. The writes are the ones every contract has
// (`_shared/use-brokerage-contracts`) and those of the report and the follow-ups
// (`_shared/use-trade-contract-actions`); all of them refetch these queries.

const KEY = ['trade', 'contracts', 'consulting'] as const;

export const useConsultingContracts = (search: ConsultingContractSearch, page: PageQuery) =>
  useApiQuery([...KEY, 'list', search, page], () => getConsultingContracts(search, page), {
    placeholderData: keepPreviousData,
  });

export const useDownloadConsultingContractsExcel = () =>
  useApiDownload((params: ConsultingContractSearch & Partial<PageQuery>) =>
    downloadConsultingContractsExcel(params),
  );

/** Skipped while `id` is empty. */
export const useConsultingContract = (id: string | null) =>
  useApiQuery([...KEY, 'detail', id], () => getConsultingContract(id as string), {
    enabled: !!id,
  });
