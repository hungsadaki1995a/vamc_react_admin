import { apiGet, apiPost, apiPut, downloadListExcel } from '@/api/common/api-utils';
import type { PageQuery, PageResponse } from '@/api/common/api-utils';

// ── Batch Management (A09040400) — base path has no /v1 ──────────────────────

/** Run status of BTCH_JOB_EXCN_HSTRY. */
export type BatchRunStatus = 'RUNNING' | 'COMPLETED' | 'FAILED';

export interface BatchJobItem {
  btchStngId?: number;
  btchJobNm: string;
  btchGroup?: string;
  /** Class Name of the job (read only when editing). */
  clsNm?: string;
  jobExpln?: string;
  cronExpression?: string;
  /** true = Active (schedule enabled). */
  scheduleVtlzYn: boolean;
  jobParameters?: string;
  lastExcnAt?: string;
  /** Latest run status; absent when the job never ran. */
  lastBtchStts?: BatchRunStatus | string;
  crtDt?: string;
  crtBy?: string;
  mdfcnDt?: string;
  mdfcnBy?: string;
}

export interface BatchJobSearch {
  /** '' = all, Y = Active, N = Inactive. */
  useYn: '' | 'Y' | 'N';
  /** Partial match. */
  btchJobNm: string;
}

export interface BatchJobSaveRequest {
  btchJobNm: string;
  /** Class Name, max 100. */
  clsNm: string;
  jobExpln?: string;
  /** 6 fields, max 20 characters. */
  cronExpression: string;
  scheduleVtlzYn: boolean;
}

export interface BatchHistoryItem {
  btchHstryId: number;
  btchJobNm: string;
  btchGroup?: string;
  btchStts: BatchRunStatus | string;
  bgngDt?: string;
  endDt?: string;
  /** Duration in milliseconds. */
  prgrsHr?: number;
  tprcsNocs?: number;
  scsNocs?: number;
  failNocs?: number;
  errMsg?: string;
  excnBy?: string;
  /** SCHEDULED / MANUAL. */
  trgrType?: string;
}

const BATCH_BASE = '/api/admin/batch';
const jobPath = (jobName: string) => `${BATCH_BASE}/jobs/${encodeURIComponent(jobName)}`;

export const getBatchJobs = (search: BatchJobSearch, page: PageQuery) =>
  apiGet<PageResponse<BatchJobItem>>(`${BATCH_BASE}/jobs`, { ...search, ...page });

export const downloadBatchJobsExcel = (search: BatchJobSearch) =>
  downloadListExcel(`${BATCH_BASE}/jobs/excel`, 'Batch Management', search);

export const getBatchJob = (jobName: string) => apiGet<BatchJobItem>(jobPath(jobName));

/** BAT002 duplicate job name, BAT004 cron. */
export const createBatchJob = (body: BatchJobSaveRequest) =>
  apiPost<BatchJobItem>(`${BATCH_BASE}/jobs`, body);

/** Saves the job settings (Use / Cron included). */
export const updateBatchJob = (jobName: string, body: BatchJobSaveRequest) =>
  apiPut<BatchJobItem>(jobPath(jobName), body);

/** Execution history of one job, newest first. */
export const getBatchJobHistory = (jobName: string, page: PageQuery) =>
  apiGet<PageResponse<BatchHistoryItem>>(`${jobPath(jobName)}/history`, page);
