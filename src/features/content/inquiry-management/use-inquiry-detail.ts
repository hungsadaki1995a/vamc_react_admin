import { useQuery } from '@tanstack/react-query';
import { useApiTask } from '@/hooks/use-api-action';
import i18n from '@/lib/i18n';
import { ApiError } from '@/lib/api/error';
import { answerInquiry, getInquiry, type InquiryDetailResponse } from '@/api/contents/inquiry-api';
import { INQUIRY_KEYS } from './use-inquiries';

export interface UseInquiryDetailOptions {
  enabled?: boolean;
}

/**
 * One inquiry. A failure is final: no retry, and no global toast — the popup shows the error in its body.
 * A response without data counts as a failure too.
 */
export function useInquiryDetail(pstNo?: string, options?: UseInquiryDetailOptions) {
  return useQuery<InquiryDetailResponse, ApiError>({
    queryKey: INQUIRY_KEYS.detail(pstNo),
    queryFn: async () => {
      try {
        const res = await getInquiry({
          path: { pstNo: pstNo as string },
          throwOnError: true,
          skipErrorToast: true,
        });
        const detail = res.data?.data;
        if (!detail) throw new Error(res.data?.message || i18n.t('messages.api.loadFailed'));
        return detail;
      } catch (err) {
        throw ApiError.from(err);
      }
    },
    enabled: Boolean(pstNo) && (options?.enabled ?? true),
    retry: false,
    // A failed load is not kept: opening the inquiry again calls the API once more.
    gcTime: 0,
    staleTime: 30000,
  });
}

export interface AnswerInquiryVariables {
  pstNo: string;
  answer: string;
}

/** PUT /api/v1/contents/inquiries/{pstNo}/answer — a rejected call must not look like success. */
export function useAnswerInquiry() {
  return useApiTask(
    ({ pstNo, answer }: AnswerInquiryVariables) =>
      answerInquiry({ path: { pstNo }, body: { answer }, throwOnError: true }),
    { invalidate: [INQUIRY_KEYS.all], markStale: [INQUIRY_KEYS.details] },
  );
}
