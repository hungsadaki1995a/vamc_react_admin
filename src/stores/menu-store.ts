import { create } from 'zustand';
import type { MenuItem, MenuTreeItem } from '@/types/menu';
import { fetchAuthMenuResult } from '@/api/common/my-menu-api';
import { useLocaleStore, type LocaleKey } from '@/stores/locale-store';
import {
  findMenuTreeByCode,
  getTopLevelMenuItems,
  isMenuShown,
  mapMenuTreesToMenuItems,
} from '@/utils/menu-tree-utils';
import { menuConfig } from '@/config/menu-config';

interface MenuStore {
  activeRailKey: string | null;
  flyoutVisible: boolean;
  openKeys: string[];
  selectedKey: string | null;
  menuTrees: MenuTreeItem[];
  menuLocale: LocaleKey | null;
  serverMenus: MenuItem[];
  menuLoading: boolean;
  setOpenKeys: (keys: string[]) => void;
  setSelectedKey: (key: string | null) => void;
  setActiveRailKey: (key: string | null) => void;
  setFlyoutVisible: (visible: boolean) => void;
  toggleFlyout: (railKey: string) => void;
  closeFlyout: () => void;
  toggleSidebar: () => void;
  setMenuTrees: (trees: MenuTreeItem[]) => void;
  setServerMenus: (menus: MenuItem[]) => void;
  clearServerMenus: () => void;
  resetNavState: () => void;
  /** Read the menus from the server, unless the ones in memory are already in this language. */
  loadMenuForProject: () => Promise<void>;
  /** Read the menus again, after a menu save / delete. */
  reloadMenus: () => Promise<void>;
}

export const useMenuStore = create<MenuStore>()((set, get) => ({
  activeRailKey: null,
  flyoutVisible: false,
  openKeys: [],
  selectedKey: null,
  menuTrees: [],
  menuLocale: null,
  serverMenus: [],
  menuLoading: false,

  setOpenKeys: (keys) => set({ openKeys: keys }),
  setSelectedKey: (key) => set({ selectedKey: key }),
  setActiveRailKey: (key) => set({ activeRailKey: key }),
  setFlyoutVisible: (visible) => set({ flyoutVisible: visible }),

  toggleFlyout: (railKey: string) => {
    const { activeRailKey, flyoutVisible } = get();
    if (!flyoutVisible) {
      set({ activeRailKey: railKey, flyoutVisible: true, openKeys: [] });
    } else if (activeRailKey === railKey) {
      // no-op
    } else {
      set({ activeRailKey: railKey, openKeys: [] });
    }
  },

  closeFlyout: () => set({ flyoutVisible: false }),

  toggleSidebar: () => {
    const { flyoutVisible, activeRailKey, menuTrees, serverMenus } = get();
    if (flyoutVisible) {
      set({ flyoutVisible: false });
      return;
    }

    const hasExpandableCategory = (key: string | null): boolean => {
      if (!key) return false;
      const tree = findMenuTreeByCode(menuTrees, key);
      if (tree?.children?.some(isMenuShown)) return true;
      const serverItem = serverMenus.find((item) => item.key === key && !item.hidden);
      if (serverItem?.children && serverItem.children.length > 0) return true;
      const staticItem = menuConfig.find((item) => item.key === key && !item.hidden);
      return Boolean(staticItem?.children && staticItem.children.length > 0);
    };

    let resolvedRailKey = activeRailKey;
    if (!hasExpandableCategory(resolvedRailKey)) {
      const topTreeWithChildren = getTopLevelMenuItems(menuTrees).find((item) =>
        item.children?.some(isMenuShown),
      );
      const serverWithChildren = serverMenus.find(
        (item) => !item.hidden && item.children && item.children.length > 0,
      );
      const staticWithChildren = menuConfig.find(
        (item) => !item.hidden && item.children && item.children.length > 0,
      );
      resolvedRailKey =
        topTreeWithChildren?.menuCd ?? serverWithChildren?.key ?? staticWithChildren?.key ?? null;
    }

    set({ flyoutVisible: true, activeRailKey: resolvedRailKey });
  },

  setMenuTrees: (trees) =>
    set({
      menuTrees: trees,
      menuLocale: useLocaleStore.getState().locale,
      serverMenus: mapMenuTreesToMenuItems(trees),
    }),
  setServerMenus: (menus) => set({ serverMenus: menus }),
  clearServerMenus: () => set({ menuTrees: [], menuLocale: null, serverMenus: [] }),
  resetNavState: () =>
    set({ activeRailKey: null, flyoutVisible: false, openKeys: [], selectedKey: null }),

  loadMenuForProject: async () => {
    if (get().menuLoading) return;

    const locale = useLocaleStore.getState().locale;

    // Only reuse login menuTrees when they were fetched for the active locale.
    const existingTrees = get().menuTrees;
    if (existingTrees.length > 0 && get().menuLocale === locale) {
      if (get().serverMenus.length === 0) {
        set({ serverMenus: mapMenuTreesToMenuItems(existingTrees) });
      }
      return;
    }

    set({ menuLoading: true });
    try {
      const fresh = await fetchAuthMenuResult();
      set({
        menuTrees: fresh.trees,
        menuLocale: locale,
        serverMenus: fresh.items,
        menuLoading: false,
      });
    } catch {
      set({ menuLoading: false });
      return;
    }
    // The language may have changed while this was loading.
    if (useLocaleStore.getState().locale !== locale) await get().loadMenuForProject();
  },

  reloadMenus: async () => {
    set({ menuLocale: null, menuLoading: false });
    await get().loadMenuForProject();
  },
}));
