import { apiDownload, apiGet, apiPost, apiPut } from '@/api/common/api-utils';
import type { PageQuery, PageResponse } from '@/api/common/api-utils';

// ── CIC Data Management (A04010000) ──────────────────────────────────────────

const BASE = '/api/v1/cic-data';

type SortQuery = Pick<PageQuery, 'sortBy' | 'sortDirection'>;

/** Batch result: Not Run, Success, Partial Failure, Failure. */
export type CicBatchResult = 'NR' | 'SC' | 'PF' | 'FL';

export interface CicUpload {
  cicUpldId: number;
  /** `dd-MM-yyyy HH:mm`, as shown. */
  uploadDt?: string;
  orgnlFileNm?: string;
  cicBtchRsltCd: CicBatchResult;
  /** Rows of both sheets; missing when the file could not be read. */
  totNocs?: number;
  /** Missing until the batch has run. */
  scsNocs?: number;
  failNocs?: number;
  /** `dd-MM-yyyy HH:mm`, as shown. */
  aplyDt?: string;
  crtBy?: string;
  crtByNm?: string;
}

export interface CicUploadSearch {
  /** `yyyy-MM-dd`, both days included. */
  fromDt?: string;
  toDt?: string;
  batchResult?: CicBatchResult;
  /** Contains. */
  fileName?: string;
}

/** One rejected cell of an uploaded file. */
export interface CicUploadError {
  cicUpldErrId: number;
  cicShetSeCd: 'DEBT' | 'CLTR';
  rowNo?: number;
  itemNm?: string;
  inptVl?: string;
  errMsg?: string;
}

export type CicSheet = 'debt' | 'collateral';

/**
 * One Integrated Form row by server field name (see `cic-fields.ts`): 50 debt or 61 collateral fields, `...Nm` labels
 * of the codes, empty fields left out. The list masks personal data; the detail does not and is audited.
 */
export type CicRow = Record<string, string | number | undefined>;

export type CicSearchType =
  | 'CIC_CD'
  | 'CUS_NUM'
  | 'LOAN_CTRT_NO'
  | 'CRD_CLT_CD'
  | 'DBTR_NM'
  | 'FNST_BRNCH_NM';

export interface CicRowSearch {
  searchType: CicSearchType;
  keyword: string;
}

export interface CicRowList {
  /** Latest batch that applied a file (ISO date-time). */
  lastAppliedDt?: string;
  page: PageResponse<CicRow>;
}

const SHEET_PATH: Record<CicSheet, string> = {
  debt: `${BASE}/debts`,
  collateral: `${BASE}/collaterals`,
};

export const searchCicUploads = (search: CicUploadSearch, query: PageQuery) =>
  apiGet<PageResponse<CicUpload>>(`${BASE}/uploads`, { ...search, ...query });

export const downloadCicUploadsExcel = (search: CicUploadSearch & SortQuery) =>
  apiDownload(`${BASE}/uploads/excel`, 'cic_bulk_registration.xlsx', search);

/** Stores the file as Not Run; the batch checks and applies its rows later. */
export const uploadCicFile = (file: File) => {
  const body = new FormData();
  body.append('file', file);
  return apiPost<CicUpload>(`${BASE}/uploads`, body);
};

export const getCicUploadErrors = (cicUpldId: number, query: PageQuery) =>
  apiGet<PageResponse<CicUploadError>>(`${BASE}/uploads/${cicUpldId}/errors`, query);

export const searchCicRows = (sheet: CicSheet, search: CicRowSearch, query: PageQuery) =>
  apiGet<CicRowList>(SHEET_PATH[sheet], { ...search, ...query });

export const downloadCicRowsExcel = (sheet: CicSheet, search: CicRowSearch & SortQuery) =>
  apiDownload(
    `${SHEET_PATH[sheet]}/excel`,
    sheet === 'debt' ? 'cic_debt.xlsx' : 'cic_collateral_asset.xlsx',
    search,
  );

export const getCicRow = (sheet: CicSheet, id: number) =>
  apiGet<CicRow>(`${SHEET_PATH[sheet]}/${id}`);

/** 409 `CIC010` when the key is registered already; `overwrite` replaces that row. */
export const createCicRow = (sheet: CicSheet, row: CicRow, overwrite: boolean) =>
  apiPost<CicRow>(`${SHEET_PATH[sheet]}${overwrite ? '?overwrite=true' : ''}`, row);

/** The key fields keep their stored values. */
export const updateCicRow = (sheet: CicSheet, id: number, row: CicRow) =>
  apiPut<CicRow>(`${SHEET_PATH[sheet]}/${id}`, row);
