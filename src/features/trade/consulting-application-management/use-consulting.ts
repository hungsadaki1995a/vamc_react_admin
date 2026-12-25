import { useApiQuery } from '@/hooks/use-api-query';
import { getNpl, getNplLot, getNplLotNpls } from '@/api/npl/npl-api';
import {
  consultingFeeEstimate,
  consultingFeeItems,
  getConsultingApprovalInfo,
  getConsultingChanges,
  getConsultingEditForm,
  getConsultingTargets,
} from '@/api/trade/trade-api';

// Read hooks of the consulting application popups (VPA050103P01 / P02).

export const useConsultingFeeItems = () =>
  useApiQuery(['consulting', 'fee-items'], consultingFeeItems);

export const useConsultingFeeEstimate = (feeMngId: string, crncCd: string) =>
  useApiQuery(
    ['consulting', 'fee-estimate', feeMngId, crncCd],
    () => consultingFeeEstimate(feeMngId, crncCd),
    { enabled: !!feeMngId },
  );

/** Contact values in clear, for editing (the details mask them). Never cached. */
export const useConsultingEditForm = (id: string, enabled: boolean) =>
  useApiQuery(['consulting', 'edit-form', id], () => getConsultingEditForm(id), {
    enabled,
    gcTime: 0,
    staleTime: Infinity,
    retry: false,
    refetchOnWindowFocus: false,
  });

export const useConsultingApprovalInfo = (id: string) =>
  useApiQuery(
    ['trade', 'applications', 'detail', id, 'approval-request'],
    () => getConsultingApprovalInfo(id),
    { gcTime: 0 },
  );

export const useConsultingChanges = (id: string, page: number) =>
  useApiQuery(['trade', 'applications', 'detail', id, 'changes', page], () =>
    getConsultingChanges(id, page),
  );

export const useConsultingTargetSearch = (
  type: 'SALE' | 'PUR',
  query: { keyword: string; debtor: string; page: number },
) =>
  useApiQuery(['consulting', 'targets', type, query], () =>
    getConsultingTargets(type, query.keyword, query.debtor, query.page),
  );

/** A picked LOT with its NPLs. */
export function useLinkedLot(bndLotId: string) {
  const lot = useApiQuery(['consulting', 'linked-lot', bndLotId], () => getNplLot(bndLotId), {
    enabled: !!bndLotId,
  });
  const npls = useApiQuery(['consulting', 'lot-npls', bndLotId], () => getNplLotNpls(bndLotId), {
    enabled: !!bndLotId,
  });
  return { lot: lot.data, npls: npls.data, isError: lot.isError || npls.isError };
}

/** A picked NPL with its collaterals. */
export const useLinkedNpl = (bndCd: string | undefined) =>
  useApiQuery(['consulting', 'linked-npl', bndCd], () => getNpl(bndCd!), { enabled: !!bndCd });
