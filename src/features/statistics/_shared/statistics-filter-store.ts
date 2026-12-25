import { create } from 'zustand';
import type { PeriodFilter, ViewByMode } from './statistics.types';
import { getDefaultPeriodFilter } from './statistics-utils';

interface StatisticsFilterStore {
  draft: PeriodFilter;
  applied: PeriodFilter;
  draftViewBy: ViewByMode;
  appliedViewBy: ViewByMode;
  setDraft: (next: PeriodFilter) => void;
  applySearch: () => void;
  setDraftViewBy: (next: ViewByMode) => void;
  applyPlatformUsageSearch: () => void;
}

const initialPeriod = getDefaultPeriodFilter();

/** Shared Period + Preset + View By filter state across all 5 Statistics screens. */
export const useStatisticsFilterStore = create<StatisticsFilterStore>()((set, get) => ({
  draft: initialPeriod,
  applied: initialPeriod,
  draftViewBy: 'institution',
  appliedViewBy: 'institution',
  setDraft: (next) => set({ draft: next }),
  applySearch: () => set({ applied: get().draft }),
  setDraftViewBy: (next) => set({ draftViewBy: next }),
  applyPlatformUsageSearch: () =>
    set({
      applied: get().draft,
      appliedViewBy: get().draftViewBy,
    }),
}));
