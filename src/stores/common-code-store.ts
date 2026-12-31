import { create } from 'zustand';
import { getAllCodeList, type CodeDetail } from '@/api/common/code-domain-api';

interface SelectOption {
  label: string;
  value: string;
}

interface ComcdStore {
  codes: Record<string, CodeDetail[]>;
  loading: boolean;
  /** Load all codes from the server, grouped by cdDmnId. Keeps the current codes on failure. */
  loadCodes: () => Promise<void>;
  getOptions: (cdDmnId: string) => SelectOption[];
  getCodeName: (cdDmnId: string, cd: string) => string;
}

function groupByMain(list: CodeDetail[]): Record<string, CodeDetail[]> {
  const grouped: Record<string, CodeDetail[]> = {};
  for (const item of list) {
    if (!grouped[item.cdDmnId]) grouped[item.cdDmnId] = [];
    grouped[item.cdDmnId].push(item);
  }
  return grouped;
}

export const useComcdStore = create<ComcdStore>()((set, get) => ({
  codes: {},
  loading: false,

  loadCodes: async () => {
    set({ loading: true });
    try {
      const list = await getAllCodeList();
      set({ codes: groupByMain(list), loading: false });
    } catch {
      set({ loading: false });
    }
  },

  getOptions: (cdDmnId) =>
    (get().codes[cdDmnId] ?? []).map((c) => ({ label: c.cdNm, value: c.cd })),

  getCodeName: (cdDmnId, cd) => get().codes[cdDmnId]?.find((c) => c.cd === cd)?.cdNm ?? cd,
}));
