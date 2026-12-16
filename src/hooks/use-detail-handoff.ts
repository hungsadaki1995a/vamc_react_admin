import { useEffect, useState } from 'react';
import { useTabContext } from '@/contexts/tab-context';
import { useMenuStore } from '@/stores/menu-store';
import { useTabStore } from '@/stores/tab-store';
import { findMenuByKey } from '@/utils/menu-utils';

// Link from one screen to the detail popup of another (e.g. NPL → Debtor Details): the link opens the target menu
// with the record key as tab parameter, the target screen opens its popup with it.

const DETAIL_PARAM = 'detailKey';

/** Opens `menuCd` on the detail of a record; null when the employee has no access to the menu. */
export function useOpenDetail(menuCd: string): ((key: string) => void) | null {
  const serverMenus = useMenuStore((s) => s.serverMenus);
  const openTab = useTabStore((s) => s.openTab);
  const menu = findMenuByKey(serverMenus, menuCd);
  return menu ? (key) => openTab(menu, { [DETAIL_PARAM]: key }) : null;
}

/**
 * Calls `onDetail` once per link, then removes the parameter from the tab so a reload of the persisted tabs does not
 * open the popup again.
 */
export function useDetailHandoff(onDetail: (key: string) => void): void {
  const tab = useTabContext()?.tab;
  const params = tab?.params;
  const [seen, setSeen] = useState<Record<string, unknown> | undefined | null>(null);
  const value = params?.[DETAIL_PARAM];
  const key = typeof value === 'string' ? value : undefined;

  // Adjusting state while rendering (React docs: "storing information from previous renders").
  if (params !== seen) {
    setSeen(params);
    if (key) onDetail(key);
  }

  const tabKey = tab?.key;
  useEffect(() => {
    if (!tabKey || !key) return;
    useTabStore.setState((state) => ({
      tabs: state.tabs.map((t) => (t.key === tabKey ? { ...t, params: undefined } : t)),
    }));
  }, [tabKey, key]);
}
