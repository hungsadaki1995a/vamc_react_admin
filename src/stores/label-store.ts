import { create } from 'zustand';
import { fetchBulkLabels } from '@/api/common/label-bulk-api';
import { useLocaleStore } from '@/stores/locale-store';

interface LabelStore {
  labels: Record<string, string>;
  labelsVersion: number;
  /** GET /api/lbl/bulk — load all labels for current locale (X-Lang). Preserves existing labels on failure. */
  loadLabels: () => Promise<void>;
  /** Translate a label key. Falls back to defaultText, then the key itself. */
  t: (key: string, defaultText?: string) => string;
  /** Global confirm message: MESSAGE.CONFIRM.TEXT_{code} */
  tmc: (code: string) => string;
  /** Global info message: MESSAGE.INFO.TEXT_{code} */
  tmi: (code: string) => string;
  /** Global error message: MESSAGE.ERROR.TEXT_{code} */
  tme: (code: string) => string;
}

// Startup asks from two places at once; they share the request that is still running.
let running: { locale: string; request: Promise<void> } | null = null;

export const useLabelStore = create<LabelStore>()((set, get) => ({
  labels: {},
  labelsVersion: 0,

  loadLabels: () => {
    const locale = useLocaleStore.getState().locale;
    if (running?.locale === locale) return running.request;

    const request = fetchBulkLabels()
      .then((labels) => {
        // Ignore an answer for a language that is no longer selected.
        if (useLocaleStore.getState().locale !== locale) return;
        if (Object.keys(labels).length === 0) return;
        set((s) => ({ labels, labelsVersion: s.labelsVersion + 1 }));
      })
      .catch(() => {
        // Keep existing labels / key fallbacks on load failure (non-fatal)
      })
      .finally(() => {
        if (running?.request === request) running = null;
      });
    running = { locale, request };
    return request;
  },

  t: (key, defaultText) => get().labels[key] ?? defaultText ?? key,
  tmc: (code) => get().labels[`MESSAGE.CONFIRM.TEXT_${code}`] ?? `MESSAGE.CONFIRM.TEXT_${code}`,
  tmi: (code) => get().labels[`MESSAGE.INFO.TEXT_${code}`] ?? `MESSAGE.INFO.TEXT_${code}`,
  tme: (code) => get().labels[`MESSAGE.ERROR.TEXT_${code}`] ?? `MESSAGE.ERROR.TEXT_${code}`,
}));
