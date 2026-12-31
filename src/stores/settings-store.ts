import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import { HOME_MENU_KEY } from '@/utils/menu-utils';

interface SettingsStore {
  homeMenuKey: string;
  setHomeMenuKey: (key: string) => void;
}

export const useSettingsStore = create<SettingsStore>()(
  persist(
    (set) => ({
      homeMenuKey: HOME_MENU_KEY,

      setHomeMenuKey: (key) => set({ homeMenuKey: key }),
    }),
    {
      name: 'vamc-settings',
      version: 1,
      migrate: (stored) => {
        const key = (stored as Partial<SettingsStore> | null)?.homeMenuKey;
        return { homeMenuKey: !key || key === 'dashboard' ? HOME_MENU_KEY : key };
      },
      partialize: (state) => ({
        homeMenuKey: state.homeMenuKey,
      }),
    },
  ),
);
