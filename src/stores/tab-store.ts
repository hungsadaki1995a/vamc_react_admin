import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import type { Tab } from '@/types/tab';
import type { MenuItem } from '@/types/menu';
import { useSettingsStore } from './settings-store';
import { abortTabRequests } from '@/lib/api/tab-request-registry';

interface TabStore {
  tabs: Tab[];
  activeTabKey: string | null;
  maxTabs: number;

  openTab: (menuItem: MenuItem, params?: Record<string, unknown>) => void;
  closeTab: (key: string) => void;
  closeOtherTabs: (key: string) => void;
  closeRightTabs: (key: string) => void;
  closeAllTabs: () => void;
  setActiveTab: (key: string) => void;
  pinTab: (key: string) => void;
  unpinTab: (key: string) => void;
  reorderTabs: (fromIdx: number, toIdx: number) => void;
  resetTabs: () => void;
}

// Menu keys that must always render a specific screen. Guards against stale persisted
// tabs (localStorage 'vamc-tabs') created while the menu still pointed to another component.
const COMPONENT_KEY_OVERRIDES: Record<string, string> = {
  'faq-management': 'FaqManagement',
  // CIC Data Management: tabs opened while the menu still showed the "not available yet" screen.
  A04010000: 'CicDataManagement',
};

function fixTabComponentKey(tab: Tab): Tab {
  const forced = COMPONENT_KEY_OVERRIDES[tab.menuKey] ?? COMPONENT_KEY_OVERRIDES[tab.key];
  return forced && tab.componentKey !== forced ? { ...tab, componentKey: forced } : tab;
}

export const useTabStore = create<TabStore>()(
  persist(
    (set, get) => ({
      tabs: [],
      activeTabKey: null,
      maxTabs: 20,

      openTab: (menuItem: MenuItem, params?: Record<string, unknown>) => {
        const { tabs, maxTabs } = get();
        const existingTab = tabs.find((t) => t.menuKey === menuItem.key);

        if (existingTab) {
          // If tab is already open, activate it + update passed params
          set({
            activeTabKey: existingTab.key,
            ...(params
              ? { tabs: tabs.map((t) => (t.key === existingTab.key ? { ...t, params } : t)) }
              : {}),
          });
          return;
        }

        if (!menuItem.componentPath) return;

        const homeKey = useSettingsStore.getState().homeMenuKey;
        const isHome = menuItem.key === homeKey;

        const newTab: Tab = {
          key: menuItem.key,
          menuKey: menuItem.key,
          title: menuItem.label,
          componentKey:
            COMPONENT_KEY_OVERRIDES[menuItem.key] ?? menuItem.componentPath ?? '',
          sceId: menuItem.sceId,
          labelKey: menuItem.labelKey,
          params,
          pinned: isHome,
          closable: !isHome,
        };

        const newTabs = [...tabs];

        if (newTabs.length >= maxTabs) {
          const unpinnedIdx = newTabs.findIndex((t) => !t.pinned);
          if (unpinnedIdx !== -1) {
            newTabs.splice(unpinnedIdx, 1);
          }
        }

        newTabs.push(newTab);
        set({ tabs: newTabs, activeTabKey: newTab.key });
      },

      closeTab: (key: string) => {
        const { tabs, activeTabKey } = get();
        const idx = tabs.findIndex((t) => t.key === key);
        if (idx === -1) return;

        const tab = tabs[idx];
        if (tab.pinned) return;

        abortTabRequests(key);

        const newTabs = tabs.filter((t) => t.key !== key);
        let newActiveKey = activeTabKey;

        if (activeTabKey === key) {
          if (newTabs.length > 0) {
            const newIdx = Math.min(idx, newTabs.length - 1);
            newActiveKey = newTabs[newIdx].key;
          } else {
            newActiveKey = null;
          }
        }

        set({ tabs: newTabs, activeTabKey: newActiveKey });
      },

      closeOtherTabs: (key: string) => {
        const { tabs } = get();
        const newTabs = tabs.filter((t) => t.key === key || t.pinned);
        tabs
          .filter((t) => !(t.key === key || t.pinned))
          .forEach((t) => abortTabRequests(t.key));
        set({ tabs: newTabs, activeTabKey: key });
      },

      closeRightTabs: (key: string) => {
        const { tabs, activeTabKey } = get();
        const idx = tabs.findIndex((t) => t.key === key);
        if (idx === -1) return;

        const newTabs = tabs.filter(
          (t, i) => i <= idx || t.pinned
        );
        tabs
          .filter((t, i) => !(i <= idx || t.pinned))
          .forEach((t) => abortTabRequests(t.key));
        const activeStillExists = newTabs.some((t) => t.key === activeTabKey);
        set({
          tabs: newTabs,
          activeTabKey: activeStillExists ? activeTabKey : key,
        });
      },

      closeAllTabs: () => {
        const { tabs } = get();
        const pinnedTabs = tabs.filter((t) => t.pinned);
        tabs.filter((t) => !t.pinned).forEach((t) => abortTabRequests(t.key));
        set({
          tabs: pinnedTabs,
          activeTabKey: pinnedTabs.length > 0 ? pinnedTabs[0].key : null,
        });
      },

      setActiveTab: (key: string) => {
        set({ activeTabKey: key });
      },

      pinTab: (key: string) => {
        set((state) => ({
          tabs: state.tabs.map((t) =>
            t.key === key ? { ...t, pinned: true, closable: false } : t
          ),
        }));
      },

      unpinTab: (key: string) => {
        set((state) => ({
          tabs: state.tabs.map((t) =>
            t.key === key ? { ...t, pinned: false, closable: true } : t
          ),
        }));
      },

      reorderTabs: (fromIdx: number, toIdx: number) => {
        set((state) => {
          const newTabs = [...state.tabs];
          const [moved] = newTabs.splice(fromIdx, 1);
          newTabs.splice(toIdx, 0, moved);
          return { tabs: newTabs };
        });
      },

      // Clear all tabs including pinned — used on logout
      resetTabs: () => {
        set({ tabs: [], activeTabKey: null });
      },
    }),
    {
      name: 'vamc-tabs',
      merge: (persisted, current) => {
        const p = persisted as Partial<TabStore> | undefined;
        return {
          ...current,
          ...p,
          tabs: (p?.tabs ?? current.tabs).map(fixTabComponentKey),
        };
      },
      partialize: (state) => ({
        tabs: state.tabs,
        activeTabKey: state.activeTabKey,
      }),
    }
  )
);
