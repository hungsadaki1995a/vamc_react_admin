import {
  gnbBookOpenText,
  gnbBuildingOffice,
  gnbChartPieSlice,
  gnbGavel,
  gnbHandshake,
  gnbNetwork,
  gnbPenNib,
  gnbUser,
} from '@/assets/images';
import type { MenuItem, MenuTreeItem } from '@/types/menu';
import { resolveMenuComponent } from '@/config/menu-component-fallback';

export const MENU_ICON_BY_CODE: Record<string, string> = {
  A03000000: gnbUser,
  A04000000: gnbBuildingOffice,
  A05000000: gnbHandshake,
  A06000000: gnbGavel,
  A07000000: gnbBookOpenText,
  A08000000: gnbChartPieSlice,
  A09000000: gnbNetwork,
  A10000000: gnbPenNib,
};

/** False for menus set to Show in Menu = No: kept for routing and permissions, not drawn in the rail/LNB. */
export const isMenuShown = (item: MenuTreeItem) => item.menuExpsrYn !== 'N';

/** Returns the top-level (first list) items from login menuTrees that are shown in the menu. */
export function getTopLevelMenuItems(menuTrees: MenuTreeItem[]): MenuTreeItem[] {
  if (!Array.isArray(menuTrees)) return [];
  return menuTrees.filter(isMenuShown).sort((a, b) => (a.menuSeq ?? 0) - (b.menuSeq ?? 0));
}

/** Returns the hardcoded GNB icon asset for a top-level menuCd. */
export function getMenuIconByCode(menuCd?: string): string | undefined {
  if (!menuCd) return undefined;
  return MENU_ICON_BY_CODE[menuCd];
}

const MENU_LABEL_OVERRIDES: Record<string, string> = {
  A08010000: 'System Statistics',
};

const PLATFORM_USAGE_MENU_TREE: MenuTreeItem = {
  menuCd: 'A08050000',
  menuNmDisplay: 'Platform Usage Status',
  menuLblVal: 'Platform Usage Status',
  menuUrlAddr: 'PlatformUsageStatus',
  menuExpsrYn: 'Y',
  menuSeq: 5,
};

function applyStatisticsTreeOverrides(item: MenuTreeItem): MenuTreeItem {
  if (item.menuCd !== 'A08000000' || !item.children?.length) return item;
  const normalizedChildren = item.children.map((child) => {
    const labelOverride = child.menuCd ? MENU_LABEL_OVERRIDES[child.menuCd] : undefined;
    if (!labelOverride) return child;
    return { ...child, menuLblVal: labelOverride, menuNmDisplay: labelOverride };
  });
  const hasPlatformUsage = normalizedChildren.some(
    (c) => c.menuCd === 'A08050000' || c.menuUrlAddr === 'PlatformUsageStatus',
  );
  return {
    ...item,
    children: hasPlatformUsage
      ? normalizedChildren
      : [...normalizedChildren, PLATFORM_USAGE_MENU_TREE],
  };
}

/** Loops through menuTrees to find the menu node matching menuCd. */
export function findMenuTreeByCode(menuTrees: MenuTreeItem[], menuCd: string): MenuTreeItem | null {
  for (const item of menuTrees) {
    if (item.menuCd === menuCd) return applyStatisticsTreeOverrides(item);
    if (item.children?.length) {
      const found = findMenuTreeByCode(item.children, menuCd);
      if (found) return found;
    }
  }
  return null;
}

const PLATFORM_USAGE_MENU_ITEM: MenuItem = {
  key: 'A08050000',
  label: 'Platform Usage Status',
  componentPath: 'PlatformUsageStatus',
  sceId: 'PlatformUsageStatus',
};

/** Converts login menuTrees into MenuItem[] for tabs, breadcrumbs, and permissions. */
export function mapMenuTreesToMenuItems(menuTrees: MenuTreeItem[]): MenuItem[] {
  const mapped: MenuItem[] = menuTrees.map((item) => {
    const labelOverride = item.menuCd ? MENU_LABEL_OVERRIDES[item.menuCd] : undefined;
    return {
      key: item.menuCd ?? '',
      label: labelOverride || item.menuLblVal?.trim() || item.menuNmDisplay?.trim() || '',
      componentPath: resolveMenuComponent(item.menuCd, item.menuUrlAddr),
      sceId: resolveMenuComponent(item.menuCd, item.menuUrlAddr),
      labelKey: labelOverride ? undefined : (item.lblCd ?? undefined),
      permType: item.menuAuthrt ?? undefined,
      hidden: !isMenuShown(item) || undefined,
      children: item.children?.length ? mapMenuTreesToMenuItems(item.children) : undefined,
    };
  });

  // Ensure Platform Usage Status (A08050000, added 26.12.22) appears under Statistics before MENU_MNG adds it.
  const isStatisticsChildrenList =
    mapped.some((m) => m.key === 'A08010000') &&
    !mapped.some((m) => m.key === 'A08050000' || m.componentPath === 'PlatformUsageStatus');

  if (isStatisticsChildrenList) {
    mapped.push(PLATFORM_USAGE_MENU_ITEM);
  }

  return mapped;
}
