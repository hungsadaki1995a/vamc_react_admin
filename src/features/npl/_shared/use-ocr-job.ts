import { useCallback, useEffect, useRef, useState } from 'react';
import type { SubmitOcrJobRequest } from '@/api/common/ocr-api';
import { useLocaleStore } from '@/stores/locale-store';
import { readDocument, type OcrOutcome } from './ocr-job';

/** Runs document reading (OCR) jobs for one popup: busy state, and the run stops when the popup closes. */
export function useOcrJob() {
  const locale = useLocaleStore((state) => state.locale);
  const [busy, setBusy] = useState(false);
  const running = useRef<AbortController | null>(null);

  useEffect(() => () => running.current?.abort(), []);

  const read = useCallback(
    async (request: SubmitOcrJobRequest, files: File[]): Promise<OcrOutcome> => {
      running.current?.abort();
      const controller = new AbortController();
      running.current = controller;
      setBusy(true);
      const outcome = await readDocument(
        request,
        files,
        locale === 'vn' ? 'vi' : 'en',
        controller.signal,
      );
      if (running.current === controller) {
        running.current = null;
        setBusy(false);
      }
      return outcome;
    },
    [locale],
  );

  return { busy, read };
}
