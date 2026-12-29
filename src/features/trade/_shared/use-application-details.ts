import { keepPreviousData } from '@tanstack/react-query';
import { useApiQuery } from '@/hooks/use-api-query';
import { getNpl, getNplLot, getNplLotNpls } from '@/api/npl/npl-api';
import {
  getApplicationApprovalInfo,
  getApplicationChanges,
  getApplicationEditForm,
  getApplicationMember,
  getApplicationTargets,
} from '@/api/trade/trade-api';
import type { ApplicationTargetQuery, TradeAppKind } from '@/api/trade/trade-api';

// Read hooks of the application popups (Register / Edit, Details and what they open) for every kind.

/** Contact values in clear, for editing (the details mask them). Never cached. */
export const useApplicationEditForm = (kind: TradeAppKind, id: string, enabled: boolean) =>
  useApiQuery(['trade', 'form', 'edit-form', kind, id], () => getApplicationEditForm(kind, id), {
    enabled,
    gcTime: 0,
    staleTime: Infinity,
    retry: false,
    refetchOnWindowFocus: false,
  });

export const useApplicationApprovalInfo = (kind: TradeAppKind, id: string) =>
  useApiQuery(
    ['trade', 'applications', 'detail', kind, id, 'approval-request'],
    () => getApplicationApprovalInfo(kind, id),
    { gcTime: 0 },
  );

export const useApplicationChanges = (kind: TradeAppKind, id: string, page: number) =>
  useApiQuery(
    ['trade', 'applications', 'detail', kind, id, 'changes', page],
    () => getApplicationChanges(kind, id, page),
    { placeholderData: keepPreviousData },
  );

/** Nationality code of the applicant; skipped while `id` is empty. */
export const useApplicationNationality = (kind: TradeAppKind, id: string | null) =>
  useApiQuery(
    ['trade', 'applications', 'detail', kind, id, 'member'],
    async () => {
      const response = await getApplicationMember(kind, id as string);
      return { ...response, data: response.data?.identity?.ntnCd ?? '' };
    },
    { enabled: !!id, staleTime: 5 * 60_000 },
  );

export const useApplicationTargetSearch = (
  kind: TradeAppKind,
  /** Consulting only: a purchase consulting takes listed targets. */
  type: 'SALE' | 'PUR' | undefined,
  query: ApplicationTargetQuery,
) =>
  useApiQuery(['trade', 'form', 'targets', kind, type, query], () =>
    getApplicationTargets(kind, { cnsltTyCd: type, ...query }),
  );

/** A picked LOT with its NPLs. */
export function useLinkedLot(bndLotId: string) {
  const lot = useApiQuery(['trade', 'form', 'linked-lot', bndLotId], () => getNplLot(bndLotId), {
    enabled: !!bndLotId,
  });
  const npls = useApiQuery(['trade', 'form', 'lot-npls', bndLotId], () => getNplLotNpls(bndLotId), {
    enabled: !!bndLotId,
  });
  return { lot: lot.data, npls: npls.data, isError: lot.isError || npls.isError };
}

/** A picked NPL with its collaterals. */
export const useLinkedNpl = (bndCd: string | undefined) =>
  useApiQuery(['trade', 'form', 'linked-npl', bndCd], () => getNpl(bndCd!), { enabled: !!bndCd });
