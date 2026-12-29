import { apiClient } from '@/lib/api/client';
import type { ApiResponse } from '@/lib/api/types';
import { apiGet } from '@/api/common/api-utils';

// Common code lookup — CommonCodeController (`/api/common/codes`).
// Returns only codes in use, ordered by sortSeq. An unknown group answers an empty list.

export interface CommonCode {
  groupCd: string;
  cd: string;
  /** Raw DB name (not translated by this endpoint). */
  cdNm: string;
  /** Meaning of the code. */
  cdExpln?: string;
  sortSeq?: number;
  lblCd?: string;
}

/** One code of `/api/v1/codes/{groupCds}`; cdNmLocalized follows Accept-Language. */
export interface CodeLookup {
  groupCd: string;
  cd: string;
  cdNm: string;
  cdNmLocalized?: string;
}

/** Codes of several groups in one call: a map of group to its active codes (an unknown group maps to []). */
export const getCodeGroups = (groupCds: string[]) =>
  apiGet<Record<string, CodeLookup[]>>(
    `/api/v1/codes/${groupCds.map(encodeURIComponent).join(',')}`,
    undefined,
    {},
  );

export async function getCommonCodes(groupCd: string): Promise<ApiResponse<CommonCode[]>> {
  const { data } = await apiClient.get<{ status?: number; message?: string; data?: CommonCode[] }>(
    `/api/common/codes/${groupCd}`,
  );
  return {
    status: data.status,
    success: data.status === 200,
    message: data.message ?? '',
    data: data.data ?? [],
  };
}
