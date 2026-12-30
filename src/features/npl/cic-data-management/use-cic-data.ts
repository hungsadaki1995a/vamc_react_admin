import { keepPreviousData } from '@tanstack/react-query';
import { useApiAction, useApiDownload } from '@/hooks/use-api-action';
import { useApiQuery } from '@/hooks/use-api-query';
import type { PageQuery, PageResponse } from '@/api/common/api-utils';
import {
  createCicRow,
  downloadCicRowsExcel,
  downloadCicUploadsExcel,
  getCicRow,
  getCicUploadErrors,
  searchCicRows,
  searchCicUploads,
  updateCicRow,
  uploadCicFile,
} from '@/api/npl/cic-api';
import type {
  CicRow,
  CicRowList,
  CicRowSearch,
  CicSheet,
  CicUpload,
  CicUploadError,
  CicUploadSearch,
} from '@/api/npl/cic-api';

// Data hooks of CIC Data Management — the screen never calls the API itself.

const CIC_KEYS = {
  uploads: ['npl', 'cic', 'uploads'] as const,
  rows: (sheet: CicSheet) => ['npl', 'cic', sheet] as const,
};

type SortQuery = Pick<PageQuery, 'sortBy' | 'sortDirection'>;

/** Uploaded files with their batch result. */
export function useCicUploads(search: CicUploadSearch, query: PageQuery) {
  return useApiQuery<PageResponse<CicUpload>>(
    [...CIC_KEYS.uploads, 'list', search, query],
    () => searchCicUploads(search, query),
    { placeholderData: keepPreviousData },
  );
}

/** Rejected cells of one file, by sheet and row. */
export function useCicUploadErrors(cicUpldId: number, query: PageQuery) {
  return useApiQuery<PageResponse<CicUploadError>>(
    [...CIC_KEYS.uploads, 'errors', cicUpldId, query],
    () => getCicUploadErrors(cicUpldId, query),
    { placeholderData: keepPreviousData },
  );
}

export function useUploadCicFile() {
  return useApiAction(uploadCicFile, { invalidate: [[...CIC_KEYS.uploads]] });
}

/** All pages of the current search, in the order of the list. */
export function useDownloadCicUploads() {
  return useApiDownload((search: CicUploadSearch & SortQuery) => downloadCicUploadsExcel(search));
}

/** Debt / Collateral Asset list, personal data masked by the server. */
export function useCicRows(sheet: CicSheet, search: CicRowSearch, query: PageQuery) {
  return useApiQuery<CicRowList>(
    [...CIC_KEYS.rows(sheet), 'list', search, query],
    () => searchCicRows(sheet, search, query),
    { placeholderData: keepPreviousData },
  );
}

/** One row, unmasked (audited by the server as a read of personal data). */
export function useCicRow(sheet: CicSheet, id: number) {
  return useApiQuery<CicRow>([...CIC_KEYS.rows(sheet), 'detail', id], () => getCicRow(sheet, id));
}

export function useDownloadCicRows(sheet: CicSheet) {
  return useApiDownload((search: CicRowSearch & SortQuery) => downloadCicRowsExcel(sheet, search));
}

interface SaveVariables {
  /** Edit mode. */
  id?: number;
  row: CicRow;
  /** C01 confirmed: replaces the registered row with the same key. */
  overwrite?: boolean;
}

export function useSaveCicRow(sheet: CicSheet) {
  return useApiAction(
    ({ id, row, overwrite = false }: SaveVariables) =>
      id === undefined ? createCicRow(sheet, row, overwrite) : updateCicRow(sheet, id, row),
    { invalidate: [[...CIC_KEYS.rows(sheet)]] },
  );
}
