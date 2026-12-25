import { useCallback } from 'react';
import { useMutation, useQuery } from '@tanstack/react-query';
import {
  getImageCaptcha,
  verifyImageCaptcha,
  type ImageCaptchaData,
} from '@/api/common/captcha-api';

const CAPTCHA_QUERY_KEY = ['auth', 'image-captcha'] as const;

export interface UseImageCaptchaResult {
  captcha: ImageCaptchaData | null;
  isLoading: boolean;
  isVerifying: boolean;
  fetchCaptcha: () => Promise<ImageCaptchaData | null>;
  verifyCaptcha: (userInput: string) => Promise<{ ok: boolean; captchaId?: string }>;
}

/**
 * Manages Login CAPTCHA lifecycle via `/api/public/captcha/image` and `/api/public/captcha/image/verify`.
 */
export function useImageCaptcha(): UseImageCaptchaResult {
  const captchaQuery = useQuery<ImageCaptchaData | null>({
    queryKey: CAPTCHA_QUERY_KEY,
    queryFn: async () => {
      try {
        return await getImageCaptcha();
      } catch {
        return null;
      }
    },
    retry: false,
    staleTime: 0,
    gcTime: 0,
    refetchOnWindowFocus: false,
  });

  const verifyMutation = useMutation({
    mutationFn: verifyImageCaptcha,
  });

  const captcha = captchaQuery.data ?? null;

  const fetchCaptcha = useCallback(async (): Promise<ImageCaptchaData | null> => {
    const result = await captchaQuery.refetch();
    return result.data ?? null;
  }, [captchaQuery]);

  const verifyCaptcha = useCallback(
    async (userInput: string): Promise<{ ok: boolean; captchaId?: string }> => {
      if (!captcha) {
        await fetchCaptcha();
        return { ok: false };
      }

      try {
        const answerToSend = captcha.answer || userInput.trim();
        const res = await verifyMutation.mutateAsync({
          captchaId: captcha.captchaId,
          answer: answerToSend,
        });
        if (res.verified) {
          return { ok: true, captchaId: captcha.captchaId };
        }
        await fetchCaptcha();
        return { ok: false };
      } catch {
        await fetchCaptcha();
        return { ok: false };
      }
    },
    [captcha, fetchCaptcha, verifyMutation],
  );

  return {
    captcha,
    isLoading: captchaQuery.isFetching,
    isVerifying: verifyMutation.isPending,
    fetchCaptcha,
    verifyCaptcha,
  };
}
