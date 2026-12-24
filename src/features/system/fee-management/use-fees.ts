import { keepPreviousData } from '@tanstack/react-query';
import { useApiQuery } from '@/hooks/use-api-query';
import { useCommonCodes } from '@/hooks/use-common-codes';
import { useApiAction, useApiDownload } from '@/hooks/use-api-action';
import type { PageQuery, PageResponse } from '@/api/common/api-utils';
import {
  changeFeeUse,
  createFee,
  deleteFees,
  downloadFeeExcel,
  getFee,
  getFeeSchedule,
  getFees,
  updateFee,
  updateFeeSchedule,
} from '@/api/system/fee-api';
import type {
  Fee,
  FeeRequest,
  FeeSchedule,
  FeeScheduleRequest,
  FeeSearch,
  YesNo,
} from '@/api/system/fee-api';

// Data hooks of Fee Management (VPA09010301 / VPA090103P01) — the screen never calls the API itself.

/** Fee Type (FEE_ITEM_SE_CD values) comes from COM_CD group FEE_ARTCL_SE_CD — never hardcode the list. */
export const FEE_TYPE_CODE_GROUP = 'FEE_ARTCL_SE_CD';

/** Type options of the filter and the popup: `cd` = value, `cdNm` = label (GET /api/common/codes/{groupCode}). */
export function useFeeTypeOptions() {
  return useCommonCodes(FEE_TYPE_CODE_GROUP);
}

const FEE_KEYS = {
  all: ['system', 'fees'] as const,
  lists: ['system', 'fees', 'list'] as const,
  list: (search: FeeSearch, query: PageQuery) => ['system', 'fees', 'list', search, query] as const,
  details: ['system', 'fees', 'detail'] as const,
  detail: (feeId: string | null) => ['system', 'fees', 'detail', feeId] as const,
  schedule: ['system', 'fees', 'schedule'] as const,
};

/** Register / update: reload the list only; the detail is marked stale and fetched again only when it is next opened. */
const AFTER_SAVE = { invalidate: [FEE_KEYS.lists], markStale: [FEE_KEYS.details] };

/** Paged fee list (20 rows; default server order is batch / type / order unless `sortBy` is set). */
export function useFees(search: FeeSearch, query: PageQuery) {
  return useApiQuery<PageResponse<Fee>>(
    FEE_KEYS.list(search, query),
    () => getFees(search, query),
    {
      placeholderData: keepPreviousData,
    },
  );
}

/** One fee item for the edit popup; skipped while `feeId` is null (register). */
export function useFee(feeId: string | null) {
  return useApiQuery<Fee>(FEE_KEYS.detail(feeId), () => getFee(feeId as string), {
    enabled: feeId !== null,
    gcTime: 0,
  });
}

/** Fee Schedule popup (VPA090103P02): reloaded each time the popup opens. */
export function useFeeSchedule() {
  return useApiQuery<FeeSchedule>(FEE_KEYS.schedule, getFeeSchedule, { gcTime: 0 });
}

export interface SaveFeeVariables {
  /** null = register. */
  feeId: string | null;
  request: FeeRequest;
}

/** Registers / edits a fee item in one call (Use included). */
export function useSaveFee() {
  return useApiAction(
    ({ feeId, request }: SaveFeeVariables) =>
      feeId === null ? createFee(request) : updateFee(feeId, request),
    AFTER_SAVE,
  );
}

/** Fee Schedule [Edit] (PUT /platform/fees/schedule). */
export function useSaveFeeSchedule() {
  return useApiAction((request: FeeScheduleRequest) => updateFeeSchedule(request), {
    invalidate: [FEE_KEYS.schedule],
  });
}

/** Use switch of a legacy `MDT` item (PUT rejects that type). */
export function useChangeFeeUse() {
  return useApiAction(
    ({ feeId, useYn }: { feeId: string; useYn: YesNo }) => changeFeeUse([feeId], useYn),
    AFTER_SAVE,
  );
}

/** Deletes a legacy `MDT` item (not in use, not referenced). */
export function useDeleteFee() {
  return useApiAction((feeId: string) => deleteFees([feeId]), { invalidate: [FEE_KEYS.all] });
}

/** [Excel Download] of the searched list. */
export function useDownloadFeeExcel() {
  return useApiDownload((search: FeeSearch) => downloadFeeExcel(search));
}
