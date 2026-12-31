import type { AxiosRequestConfig } from 'axios';
import dayjs from 'dayjs';
import { apiClient } from '@/lib/api/client';
import type { ApiResponse } from '@/lib/api/types';

// Shared helpers for hand-written admin API files (System Operation, Content Management).
// The admin backend answers `{ status, message, data }` (data omitted when null);
// `useApiQuery` / `useApiMutation` expect `success`, so every call is normalised here.

/** Body shape the admin backend actually returns. */
interface RawBody<T> {
  status?: number;
  message?: string;
  data?: T | null;
}

/** `PageResponse<T>` of the admin backend — `page` is 1-based. */
export interface PageResponse<T> {
  content: T[];
  page: number;
  size: number;
  totalElements: number;
  totalPages: number;
}

export type SortDirection = 'ASC' | 'DESC';

/** Paging / sort query params of the admin backend `PageRequest` (page is 1-based, size ≤ 100). */
export interface PageQuery {
  page: number;
  size: number;
  /** Response field name; the server ignores fields it does not allow. */
  sortBy?: string;
  sortDirection?: SortDirection;
}

export const EMPTY_PAGE: PageResponse<never> = {
  content: [],
  page: 1,
  size: 10,
  totalElements: 0,
  totalPages: 0,
};

function normalize<T>(body: RawBody<T>, fallback?: T): ApiResponse<T> {
  return {
    status: body.status,
    success: body.status === 200,
    message: body.message ?? '',
    data: body.data ?? fallback ?? null,
  };
}

/** Drops empty-string / null / undefined params so the server sees "no filter". */
export function cleanParams<T extends object>(params: T): Partial<T> {
  return Object.fromEntries(
    Object.entries(params).filter(([, v]) => v !== undefined && v !== null && v !== ''),
  ) as Partial<T>;
}

/** Lists as repeated keys (`expsrSttsCds=ON&expsrSttsCds=SP`), as in the API spec, not axios' `expsrSttsCds[]=ON`. */
const PARAMS_SERIALIZER: AxiosRequestConfig['paramsSerializer'] = { indexes: null };

/** `config.blockUi`: show the full-screen spinner while this read loads (reads do not block by default). */
export async function apiGet<T>(
  url: string,
  params?: object,
  fallback?: T,
  config?: Pick<AxiosRequestConfig, 'blockUi'>,
): Promise<ApiResponse<T>> {
  const { data } = await apiClient.get<RawBody<T>>(url, {
    ...config,
    params: params ? cleanParams(params) : undefined,
    paramsSerializer: PARAMS_SERIALIZER,
  });
  return normalize(data, fallback);
}

export async function apiPost<T>(url: string, body?: unknown): Promise<ApiResponse<T>> {
  const { data } = await apiClient.post<RawBody<T>>(url, body);
  return normalize(data);
}

export async function apiPut<T>(url: string, body?: unknown): Promise<ApiResponse<T>> {
  const { data } = await apiClient.put<RawBody<T>>(url, body);
  return normalize(data);
}

export async function apiPatch<T>(url: string, body?: unknown): Promise<ApiResponse<T>> {
  const { data } = await apiClient.patch<RawBody<T>>(url, body);
  return normalize(data);
}

/** DELETE with an optional JSON body (several admin endpoints take one). */
export async function apiDelete<T>(url: string, body?: unknown): Promise<ApiResponse<T>> {
  const { data } = await apiClient.delete<RawBody<T>>(url, body ? { data: body } : undefined);
  return normalize(data);
}

/** File name of a list export: `{English menu name}_{YYYYMMDD_HHmmss}.xlsx`, e.g. `NPL_Management_20261230_143015.xlsx`. */
export const listExcelFileName = (menuName: string) =>
  `${menuName.replace(/[^A-Za-z0-9]+/g, '_')}_${dayjs().format('YYYYMMDD_HHmmss')}.xlsx`;

/** [Excel Download] of a list. `menuName` is the English menu name in every UI language. */
export const downloadListExcel = (url: string, menuName: string, params?: object) =>
  apiDownload(url, listExcelFileName(menuName), params);

/** Streams a binary response (xlsx, attachment) and saves it under `fileName`. */
export async function apiDownload(url: string, fileName: string, params?: object): Promise<void> {
  const response = await apiClient.get(url, {
    params: params ? cleanParams(params) : undefined,
    paramsSerializer: PARAMS_SERIALIZER,
    responseType: 'blob',
  });
  const objectUrl = window.URL.createObjectURL(new Blob([response.data as BlobPart]));
  try {
    const link = document.createElement('a');
    link.href = objectUrl;
    link.setAttribute('download', fileName);
    document.body.appendChild(link);
    link.click();
    link.remove();
  } finally {
    window.URL.revokeObjectURL(objectUrl);
  }
}
