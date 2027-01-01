import {
  getOcrJob,
  submitOcrJob,
  type OcrJob,
  type SubmitOcrJobRequest,
} from '@/api/common/ocr-api';
import { ApiError } from '@/lib/api/error';

// One document reading (OCR) run: send the files, then ask for the result until the job has ended.

/** Files one job accepts (server limits: 50MB a file, 20 files, 60MB a request). */
export const OCR_EXTENSIONS = ['jpg', 'jpeg', 'png', 'pdf'];
export const OCR_MAX_BYTES = 50 * 1024 * 1024;
export const OCR_MAX_FILES = 20;
export const OCR_MAX_TOTAL_BYTES = 60 * 1024 * 1024;

const DEFAULT_POLL_SEC = 3;
const MAX_WAIT_MS = 3 * 60 * 1000;

export type OcrOutcome =
  /** The values can be used: fill the form. */
  | { kind: 'values'; job: OcrJob }
  /** The document or the request was not accepted: show the text, change nothing. */
  | { kind: 'message'; text?: string }
  /** The job did not end in time. */
  | { kind: 'timeout' }
  /** The service could not be reached or failed. */
  | { kind: 'unavailable' }
  /** The popup was closed meanwhile. */
  | { kind: 'cancelled' };

export type OcrLanguage = 'vi' | 'en';

export function ocrMessageText(job: OcrJob, language: OcrLanguage): string | undefined {
  const text = job.message?.text;
  return text?.[language] || text?.en || text?.vi || undefined;
}

/** What a job that has ended (or not) means for the form. */
export function ocrOutcomeOf(job: OcrJob | null, language: OcrLanguage): OcrOutcome | null {
  if (!job) return { kind: 'unavailable' };
  if (job.status === 'queued' || job.status === 'processing') return null;
  if (job.status === 'done' && job.action === 'USE_VALUES') return { kind: 'values', job };
  return { kind: 'message', text: ocrMessageText(job, language) };
}

function pause(ms: number, signal: AbortSignal): Promise<void> {
  return new Promise((resolve) => {
    const timer = setTimeout(done, ms);
    function done() {
      clearTimeout(timer);
      signal.removeEventListener('abort', done);
      resolve();
    }
    signal.addEventListener('abort', done);
  });
}

export async function readDocument(
  request: SubmitOcrJobRequest,
  files: File[],
  language: OcrLanguage,
  signal: AbortSignal,
): Promise<OcrOutcome> {
  const started = Date.now();
  try {
    let job = await submitOcrJob(request, files, signal);
    for (;;) {
      const outcome = ocrOutcomeOf(job, language);
      if (outcome) return outcome;
      if (!job?.request_id) return { kind: 'unavailable' };
      if (Date.now() - started > MAX_WAIT_MS) return { kind: 'timeout' };
      const seconds = job.poll_after_sec && job.poll_after_sec > 0 ? job.poll_after_sec : 0;
      await pause((seconds || DEFAULT_POLL_SEC) * 1000, signal);
      if (signal.aborted) return { kind: 'cancelled' };
      job = await getOcrJob(job.request_id, signal);
    }
  } catch (error) {
    if (signal.aborted) return { kind: 'cancelled' };
    // A refused request (file or document type) comes with a text for the user; anything else is "not available"
    if (error instanceof ApiError && error.statusCode === 400 && error.userMessage)
      return { kind: 'message', text: error.userMessage };
    return { kind: 'unavailable' };
  }
}

/** Two images of an ID document are its front and its back, in that order. */
export function idSides(files: File[]): SubmitOcrJobRequest['files'] {
  return files.length === 2 ? [{ side: 'front' }, { side: 'back' }] : undefined;
}
