import { apiClient } from '@/lib/api/client';

// Document reading (OCR) jobs of the admin backend: one job per attached document.
// The answer can be final at once (the server waits up to `waitSec`), otherwise the job is polled by its id.

const BASE = '/api/v1/ocr/document-jobs';

/** Screens that read documents. */
export type OcrScreenId =
  | 'VPA030100P01'
  | 'VPA040200P01'
  | 'VPA040300P01'
  | 'VPA040400P01'
  | 'VPA050101P01'
  | 'VPA050102P01'
  | 'VPA050103P01';

export type OcrDocType =
  | 'FORM_01'
  | 'FORM_04'
  | 'FORM_15'
  | 'FORM_17'
  | 'ID_CARD'
  | 'LGL_RPRSV_ID_CARD'
  | 'BUSINESS_REGISTRATION'
  | 'COLLATERAL_CONTRACT'
  | 'APPRAISAL_REPORT';

/** Kind of an ID document; `UNKN` lets the server find out. */
export type OcrIdSubtype = 'CCCD' | 'CMND' | 'PSPT' | 'UNKN';

export interface SubmitOcrJobRequest {
  screenId: OcrScreenId;
  /** Member screen only: P individual, F foreigner, O organization. */
  screenType?: string;
  docType: OcrDocType;
  /** ID documents only. */
  docSubtype?: OcrIdSubtype;
  /** One item per file, in upload order. */
  files?: { side?: 'front' | 'back' }[];
  /** Seconds the server waits for the result before it answers (0-25). */
  waitSec?: number;
}

/** One recognized value. `mapped` is the system value (ISO date, master code, digits) of a value that has one. */
export interface OcrField {
  value?: string | null;
  score?: number | null;
  mapped?: string | null;
  /** `FNST_BRNCH_NM` only: the branch code, next to the bank code in `mapped`. */
  mappedBranch?: string | null;
}

/** One item of a list (`loans`, `collaterals`). */
export type OcrRow = Record<string, OcrField | undefined>;

export type OcrFields = Record<string, OcrField | OcrRow[] | undefined>;

export type OcrStatus = 'queued' | 'processing' | 'done' | 'failed';
export type OcrAction = 'USE_VALUES' | 'CHECK_DOCUMENT' | 'RETRY_LATER' | 'FIX_REQUEST';

export interface OcrJob {
  request_id?: string;
  status?: OcrStatus;
  action?: OcrAction;
  message?: { code?: string; text?: { vi?: string; en?: string }; detail?: string };
  fields?: OcrFields;
  /** Names of the values to check; list items as `loans[0].LOAN_CTRT_NO`. */
  review?: string[];
  poll_after_sec?: number;
}

interface RawBody {
  data?: OcrJob | null;
}

/** Sends the documents of one type. No blocking overlay and no error toast: the box shows its own state. */
export async function submitOcrJob(
  request: SubmitOcrJobRequest,
  files: File[],
  signal?: AbortSignal,
): Promise<OcrJob | null> {
  const body = new FormData();
  body.append('request', new Blob([JSON.stringify(request)], { type: 'application/json' }));
  files.forEach((file) => body.append('files', file));
  const { data } = await apiClient.post<RawBody>(BASE, body, {
    headers: { 'Content-Type': 'multipart/form-data' },
    // Upload of up to 60MB plus the server-side wait
    timeout: 120_000,
    blockUi: false,
    skipErrorToast: true,
    signal,
  });
  return data?.data ?? null;
}

export async function getOcrJob(requestId: string, signal?: AbortSignal): Promise<OcrJob | null> {
  const { data } = await apiClient.get<RawBody>(`${BASE}/${encodeURIComponent(requestId)}`, {
    skipErrorToast: true,
    signal,
  });
  return data?.data ?? null;
}
