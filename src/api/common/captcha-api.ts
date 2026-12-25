import { apiClient } from '@/lib/api/client';
import type { ApiResponse } from '@/lib/api/types';

// Image CAPTCHA API — /api/public/captcha/image (matches User BE & Figma VPA02110001).

export interface ImageCaptchaData {
  captchaId: string;
  /** Data URI (e.g. data:image/png;base64,...) */
  image: string;
  length?: number;
  expiresAt?: string;
  /** Returned only on local/dev when captcha.image.expose-answer=true. */
  answer?: string;
}

export interface VerifyImageCaptchaRequest {
  captchaId: string;
  answer: string;
}

export interface VerifyImageCaptchaResponse {
  verified: boolean;
  expiresAt?: string;
}

/** GET /api/public/captcha/image — fetches a new CAPTCHA image. */
export async function getImageCaptcha(): Promise<ImageCaptchaData> {
  const { data } = await apiClient.get<ApiResponse<ImageCaptchaData>>('/api/public/captcha/image', {
    skipErrorToast: true,
  });
  if (!data?.data?.captchaId || !data?.data?.image) {
    throw new Error('Invalid CAPTCHA response');
  }
  return data.data;
}

/** POST /api/public/captcha/image/verify — verifies the user-entered CAPTCHA answer. */
export async function verifyImageCaptcha(
  body: VerifyImageCaptchaRequest,
): Promise<VerifyImageCaptchaResponse> {
  const { data } = await apiClient.post<ApiResponse<VerifyImageCaptchaResponse>>(
    '/api/public/captcha/image/verify',
    body,
    { skipErrorToast: true },
  );
  return data.data ?? { verified: false };
}
