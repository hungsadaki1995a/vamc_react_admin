import { useApiQuery } from '@/hooks/use-api-query';
import { consultingFeeEstimate, consultingFeeItems } from '@/api/trade/trade-api';

// Read hooks only Consulting Application needs (VPA050103P01); the others are in `_shared/use-application-details`.

export const useConsultingFeeItems = () =>
  useApiQuery(['consulting', 'fee-items'], consultingFeeItems);

export const useConsultingFeeEstimate = (feeMngId: string, crncCd: string) =>
  useApiQuery(
    ['consulting', 'fee-estimate', feeMngId, crncCd],
    () => consultingFeeEstimate(feeMngId, crncCd),
    { enabled: !!feeMngId },
  );
