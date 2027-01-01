import { useEffect, useRef, useCallback } from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import { useTabStore } from '@/stores/tab-store';
import { useMenuStore } from '@/stores/menu-store';
import { useAllMenus } from '@/hooks/use-all-menus';
import { menuConfig } from '@/config/menu-config';
import { ROUTE_MENU_CODES, WORKSPACE_PATH, getRouteByMenuCode } from '@/app/route-constants';
import {
  getLandingMenu,
  findMenuByKey,
  findTopLevelMenuKey,
  findMenuByComponentPath,
} from '@/utils/menu-utils';
import type { MenuItem } from '@/types/menu';

function resolveMenuForPath(allMenus: MenuItem[], pathname: string): MenuItem | null {
  const codes = ROUTE_MENU_CODES[pathname];
  if (!codes) return null;

  for (const code of codes) {
    let menuItem = findMenuByKey(allMenus, code) ?? findMenuByComponentPath(allMenus, code);
    if (menuItem && !menuItem.componentPath && menuItem.children?.[0]?.componentPath) {
      menuItem = menuItem.children[0];
    }
    if (menuItem?.componentPath) return menuItem;
  }
  return null;
}

/**
 * Bidirectional sync between tab system and hardcoded browser routes.
 * - Tab activation → mapped URL push (unmapped menu codes do not navigate)
 * - Browser back/forward / direct URL → tab activation
 * - Rail active icon sync
 */
export function useTabRouteSync() {
  const location = useLocation();
  const navigate = useNavigate();
  const { activeTabKey, tabs, openTab, setActiveTab } = useTabStore();
  const { setSelectedKey, setActiveRailKey, closeFlyout } = useMenuStore();
  const allMenus = useAllMenus();

  const isNavigatingRef = useRef(false);
  /** Route path requested by URL whose menu hasn't loaded yet */
  const pendingPathRef = useRef<string | null>(null);

  // Sync Rail active icon from a tab key.
  const syncRailFromKey = useCallback(
    (key: string) => {
      setSelectedKey(key);
      if (
        key === 'inquiry-management' ||
        key === 'faq-management' ||
        key === 'faq' ||
        key === 'content-management' ||
        key === 'InquiryManagement' ||
        key === 'FaqManagement'
      ) {
        setActiveRailKey('content-management');
        return;
      }
      const staticTopKey = key.split('.')[0];

      // Top-level leaf (e.g. dashboard) → close flyout and clear rail highlight
      const topLevelItem = menuConfig.find((m) => m.key === staticTopKey);
      if (topLevelItem && (!topLevelItem.children || topLevelItem.children.length === 0)) {
        closeFlyout();
        setActiveRailKey(null);
        return;
      }

      // Check static config items
      if (menuConfig.some((m) => m.key === staticTopKey)) {
        setActiveRailKey(staticTopKey);
        return;
      }

      // Server or dynamic menu: traverse tree to find the rail-level ancestor
      const serverMenus = useMenuStore.getState().serverMenus;
      const railKey = findTopLevelMenuKey(allMenus, key) ?? findTopLevelMenuKey(serverMenus, key);
      const topServerItem = railKey ? serverMenus.find((m) => m.key === railKey) : null;
      if (topServerItem && (!topServerItem.children || topServerItem.children.length === 0)) {
        closeFlyout();
      }
      setActiveRailKey(railKey);
    },
    [allMenus, setSelectedKey, setActiveRailKey, closeFlyout],
  );

  const revertToAccessibleRoute = useCallback(
    (currentPath: string) => {
      const permittedMenus = useMenuStore.getState().serverMenus;
      const active = useTabStore.getState().activeTabKey;
      const activePermitted = active ? Boolean(findMenuByKey(permittedMenus, active)) : false;
      const fallbackPath = activePermitted
        ? (getRouteByMenuCode(active) ?? WORKSPACE_PATH)
        : undefined;
      if (fallbackPath) {
        if (currentPath !== fallbackPath) {
          isNavigatingRef.current = true;
          void navigate(fallbackPath, { replace: true, state: { tabKey: active } });
        }
        if (active) syncRailFromKey(active);
        return;
      }

      const firstMenu = getLandingMenu(permittedMenus);
      if (firstMenu) {
        openTab(firstMenu);
        syncRailFromKey(firstMenu.key);
        const firstPath = getRouteByMenuCode(firstMenu.key) ?? WORKSPACE_PATH;
        if (currentPath !== firstPath) {
          isNavigatingRef.current = true;
          void navigate(firstPath, { replace: true, state: { tabKey: firstMenu.key } });
        }
      }
    },
    [navigate, openTab, syncRailFromKey],
  );

  // Menus without a URL share WORKSPACE_PATH: the history entry keeps which tab it was
  const workspaceTabKey =
    location.pathname === WORKSPACE_PATH
      ? (location.state as { tabKey?: string } | null)?.tabKey
      : undefined;

  // URL → Tab: when URL changes (back/forward, direct address input)
  useEffect(() => {
    const codes = ROUTE_MENU_CODES[location.pathname];
    if (isNavigatingRef.current) {
      isNavigatingRef.current = false;
      return;
    }

    if (!codes) {
      pendingPathRef.current = null;
      const menu = workspaceTabKey
        ? findMenuByKey(useMenuStore.getState().serverMenus, workspaceTabKey)
        : null;
      if (menu && menu.key !== activeTabKey) {
        openTab(menu);
        syncRailFromKey(menu.key);
      }
      return;
    }
    const serverMenus = useMenuStore.getState().serverMenus;
    const menusLoaded = serverMenus.length > 0;
    const menuItem = menusLoaded ? resolveMenuForPath(serverMenus, location.pathname) : null;
    const existingTab =
      menusLoaded &&
      menuItem &&
      tabs.find(
        (t) => codes.includes(t.key) || codes.includes(t.menuKey) || codes.includes(t.componentKey),
      );

    if (existingTab) {
      pendingPathRef.current = null;
      if (activeTabKey !== existingTab.key) setActiveTab(existingTab.key);
      syncRailFromKey(existingTab.key);
      return;
    }

    if (menuItem) {
      pendingPathRef.current = null;
      openTab(menuItem);
      syncRailFromKey(menuItem.key);
    } else if (!menusLoaded) {
      // Menus have not arrived yet — the retry effect below takes over.
      pendingPathRef.current = location.pathname;
      syncRailFromKey(codes[0]);
    } else {
      // Menus are loaded and this route is not permitted for the signed-in user.
      pendingPathRef.current = null;
      revertToAccessibleRoute(location.pathname);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [location.pathname, workspaceTabKey]);

  // Retry pending URL tab after server menus arrive
  useEffect(() => {
    const pendingPath = pendingPathRef.current;
    if (!pendingPath) return;
    const serverMenus = useMenuStore.getState().serverMenus;
    if (serverMenus.length === 0) return;

    pendingPathRef.current = null;
    const menuItem = resolveMenuForPath(serverMenus, pendingPath);
    if (menuItem) {
      openTab(menuItem);
      syncRailFromKey(menuItem.key);
    } else {
      // Still missing after menus arrived → unpermitted or invalid URL.
      revertToAccessibleRoute(location.pathname);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [allMenus]);

  // Tab → URL: when active tab changes
  useEffect(() => {
    // Read the store, not the render value: on a direct URL load the URL → Tab effect above has
    // already activated the URL's tab in this same commit, and the stale (persisted) key would
    // push the URL back to the previous tab's route.
    const currentKey = useTabStore.getState().activeTabKey;
    if (!currentKey) return;
    // Do not touch URL while a tab requested by URL is still being opened.
    if (pendingPathRef.current) return;

    syncRailFromKey(currentKey);

    const targetPath = getRouteByMenuCode(currentKey) ?? WORKSPACE_PATH;

    if (targetPath === WORKSPACE_PATH) {
      if (workspaceTabKey === currentKey) return;
      isNavigatingRef.current = true;
      // An entry that names no tab yet gets its tab; another tab is a new entry
      const replace = location.pathname === WORKSPACE_PATH && !workspaceTabKey;
      void navigate(targetPath, { replace, state: { tabKey: currentKey } });
    } else if (location.pathname !== targetPath) {
      isNavigatingRef.current = true;
      void navigate(targetPath, { replace: false });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeTabKey]);

  // Re-sync rail highlight after server menus arrive (once).
  const railSyncedRef = useRef(false);
  useEffect(() => {
    if (railSyncedRef.current) return;
    if (useMenuStore.getState().serverMenus.length === 0) return;
    railSyncedRef.current = true;

    const key = useTabStore.getState().activeTabKey;
    if (key) syncRailFromKey(key);
  }, [allMenus, syncRailFromKey]);

  // Ensure home tab and purge unpermitted tabs once server menus are loaded.
  useEffect(() => {
    const serverMenus = useMenuStore.getState().serverMenus;
    if (serverMenus.length === 0) return;

    const { tabs: currentTabs, unpinTab, closeTab } = useTabStore.getState();
    for (const t of currentTabs) {
      const permitted = findMenuByKey(serverMenus, t.menuKey) ?? findMenuByKey(serverMenus, t.key);
      if (!permitted) {
        if (t.pinned) unpinTab(t.key);
        closeTab(t.key);
      }
    }
  }, [allMenus, tabs.length]);

  // Closing the last tab must not mount a dashboard outside the server menu.
  useEffect(() => {
    if (tabs.length || useTabStore.getState().tabs.length) return;
    const landing = getLandingMenu(useMenuStore.getState().serverMenus);
    if (landing) openTab(landing);
  }, [tabs.length, allMenus, openTab]);
}
