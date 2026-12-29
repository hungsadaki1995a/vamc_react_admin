import { useCallback } from 'react';
import { useTranslation } from 'react-i18next';
import { HomeOutlined } from '@ant-design/icons';
import type { PendingTaskItem } from '@/api/dashboard/dashboard-api';
import { useOwnPageTitle } from '@/components/layout/page-header-slot-context';
import { componentRegistry } from '@/config/component-registry';
import { useStatisticsFilterStore } from '@/features/statistics/_shared/statistics-filter-store';
import { getDefaultPeriodFilter } from '@/features/statistics/_shared/statistics-utils';
import { useAllMenus } from '@/hooks/use-all-menus';
import { HOME_FILTER_NONCE_KEY } from '@/hooks/use-home-filter-handoff';
import { AUTHRT_ALL, AUTHRT_READ, AUTHRT_WRITE } from '@/hooks/use-menu-permission';
import { useMenuStore } from '@/stores/menu-store';
import { useTabStore } from '@/stores/tab-store';
import type { MenuItem } from '@/types/menu';
import { findMenuByKey } from '@/utils/menu-utils';
import HomeHorizontalBarCard from './HomeHorizontalBarCard';
import HomeKpiCards from './HomeKpiCards';
import HomeNplTrendChart from './HomeNplTrendChart';
import HomePendingTasks from './HomePendingTasks';
import HomeRegistrationsChart from './HomeRegistrationsChart';
import { useDashboardHome } from './use-dashboard';
import styles from './dashboard.module.scss';

const READABLE_PERMS: readonly string[] = [AUTHRT_READ, AUTHRT_WRITE, AUTHRT_ALL];

const STATS_MENU_TARGETS = {
  system: { menuCode: 'A08010000', componentKey: 'SystemStatistics', label: 'System Statistics' },
  nplInfo: {
    menuCode: 'A08020000',
    componentKey: 'NplInfoStatistics',
    label: 'NPL Info Statistics',
  },
  platformUsage: {
    menuCode: 'A08050000',
    componentKey: 'PlatformUsageStatus',
    label: 'Platform Usage Status',
  },
} as const;

function normalizeKey(value?: string): string {
  return (value ?? '').replace(/[^a-z0-9]/gi, '').toLowerCase();
}

function findMenuByNormalizedComponent(menus: MenuItem[], componentKey: string): MenuItem | null {
  const target = normalizeKey(componentKey);
  if (!target) return null;

  for (const item of menus) {
    if (normalizeKey(item.componentPath) === target || normalizeKey(item.sceId) === target) {
      return item;
    }
    if (item.children) {
      const found = findMenuByNormalizedComponent(item.children, componentKey);
      if (found) return found;
    }
  }
  return null;
}

function resolveMenu(menus: MenuItem[], menuCode: string, componentKey: string): MenuItem | null {
  return (
    findMenuByKey(menus, menuCode) ??
    findMenuByNormalizedComponent(menus, componentKey) ??
    findMenuByKey(menus, componentKey)
  );
}

function isReadableMenu(menu: MenuItem | null): boolean {
  if (!menu) return false;
  // Server menus returned by `/api/common/menus/my` without an explicit permType are already permitted.
  if (!menu.permType) return true;
  return READABLE_PERMS.includes(menu.permType);
}

/** Admin Home (VPA01000001). */
export default function Dashboard() {
  useOwnPageTitle();
  const { t } = useTranslation();

  const { data, isError, error, refetch } = useDashboardHome();
  const serverMenus = useMenuStore((s) => s.serverMenus);
  const allMenus = useAllMenus();
  const openTab = useTabStore((s) => s.openTab);

  const permissionSource = serverMenus.length > 0 ? serverMenus : allMenus;

  const canAccessMenu = useCallback(
    (menuCode: string, componentKey: string) =>
      isReadableMenu(resolveMenu(permissionSource, menuCode, componentKey)),
    [permissionSource],
  );

  const openStatisticsScreen = useCallback(
    (menuCode: string, componentKey: string) => {
      const target = resolveMenu(permissionSource, menuCode, componentKey);
      if (!target || !isReadableMenu(target)) return;

      const defaultPeriod = getDefaultPeriodFilter();
      useStatisticsFilterStore.setState({
        draft: defaultPeriod,
        applied: defaultPeriod,
        draftViewBy: 'institution',
        appliedViewBy: 'institution',
      });
      openTab(target);
    },
    [permissionSource, openTab],
  );

  const openPendingTask = useCallback(
    (item: PendingTaskItem) => {
      const handoffParams: Record<string, unknown> = {
        ...item.targetParams,
        [HOME_FILTER_NONCE_KEY]: Date.now(),
      };
      const target =
        resolveMenu(permissionSource, item.targetMenuCode, item.targetComponentKey) ??
        resolveMenu(allMenus, item.targetMenuCode, item.targetComponentKey);
      if (target) {
        openTab(target, handoffParams);
        return;
      }

      // Unassigned tasks require explicit menu permission (Policy 9.3.c).
      if (item.role === 'UNASSIGNED') return;

      // Staff in Charge / Approver items belong directly to the signed-in employee;
      // fall back to opening the registered screen when the menu tree omits the code.
      if (componentRegistry[item.targetComponentKey]) {
        openTab(
          {
            key: item.targetMenuCode,
            label: item.specTaskName,
            componentPath: item.targetComponentKey,
            sceId: item.targetMenuCode,
          },
          handoffParams,
        );
      }
    },
    [permissionSource, allMenus, openTab],
  );

  const canAccessSystemStats =
    (data?.systemStatsAccessible ?? false) &&
    canAccessMenu(STATS_MENU_TARGETS.system.menuCode, STATS_MENU_TARGETS.system.componentKey);
  const canAccessNplStats =
    (data?.nplStatsAccessible ?? false) &&
    canAccessMenu(STATS_MENU_TARGETS.nplInfo.menuCode, STATS_MENU_TARGETS.nplInfo.componentKey);
  const canAccessPlatformStats =
    (data?.platformUsageAccessible ?? false) &&
    canAccessMenu(
      STATS_MENU_TARGETS.platformUsage.menuCode,
      STATS_MENU_TARGETS.platformUsage.componentKey,
    );

  if (isError) {
    const message = error instanceof Error ? error.message : t('dashboard.loadError');
    return (
      <div className={styles.page}>
        <header className={styles.headerRow}>
          <h1 className={styles.pageTitle}>{t('dashboard.title')}</h1>
          <HomeOutlined className={styles.homeIcon} aria-hidden="true" />
        </header>
        <section className={styles.card} role="alert">
          <p className={styles.cardSubtitle}>{message}</p>
          <button
            type="button"
            className={styles.menuLink}
            onClick={() => {
              void refetch();
            }}
          >
            {t('dashboard.retry')}
          </button>
        </section>
      </div>
    );
  }

  if (!data) {
    return (
      <div className={styles.page}>
        <header className={styles.headerRow}>
          <h1 className={styles.pageTitle}>{t('dashboard.title')}</h1>
          <HomeOutlined className={styles.homeIcon} aria-hidden="true" />
        </header>
      </div>
    );
  }

  return (
    <div className={styles.page}>
      <header className={styles.headerRow}>
        <h1 className={styles.pageTitle}>{t('dashboard.title')}</h1>
        <HomeOutlined className={styles.homeIcon} aria-hidden="true" />
      </header>

      {data.aggregationState !== 'before_aggregation' && data.asOfTimestamp && (
        <p className={styles.asOfRow}>{t('dashboard.asOf', { time: data.asOfTimestamp })}</p>
      )}

      <HomeKpiCards
        items={data.kpis}
        aggregationState={data.aggregationState}
        canAccessStats={canAccessMenu}
        onOpenStats={openStatisticsScreen}
      />

      <div className={styles.chartsRow}>
        <HomeRegistrationsChart
          points={data.monthlyUserRegistrations}
          aggregationState={data.aggregationState}
          showMenuLink={canAccessSystemStats}
          onOpenSystemStatistics={() =>
            openStatisticsScreen(
              STATS_MENU_TARGETS.system.menuCode,
              STATS_MENU_TARGETS.system.componentKey,
            )
          }
        />

        <HomeNplTrendChart
          points={data.monthlyPostedAndSoldNpls}
          aggregationState={data.aggregationState}
          showMenuLink={canAccessNplStats}
          onOpenNplStatistics={() =>
            openStatisticsScreen(
              STATS_MENU_TARGETS.nplInfo.menuCode,
              STATS_MENU_TARGETS.nplInfo.componentKey,
            )
          }
        />
      </div>

      <div className={styles.chartsRow}>
        <HomeHorizontalBarCard
          title={t('dashboard.nplByItem.title')}
          subtitle={t('dashboard.asOfDate')}
          menuLinkLabel={t('dashboard.links.nplInfoStats')}
          items={data.nplInfoCountByItem}
          aggregationState={data.aggregationState}
          showMenuLink={canAccessNplStats}
          onOpenMenu={() =>
            openStatisticsScreen(
              STATS_MENU_TARGETS.nplInfo.menuCode,
              STATS_MENU_TARGETS.nplInfo.componentKey,
            )
          }
        />

        <HomeHorizontalBarCard
          title={t('dashboard.topInstitutions.title')}
          subtitle={t('dashboard.asOfDate')}
          menuLinkLabel={t('dashboard.links.platformUsage')}
          items={data.top5CreditInstitutions}
          aggregationState={data.aggregationState}
          showMenuLink={canAccessPlatformStats}
          onOpenMenu={() =>
            openStatisticsScreen(
              STATS_MENU_TARGETS.platformUsage.menuCode,
              STATS_MENU_TARGETS.platformUsage.componentKey,
            )
          }
        />
      </div>

      <HomePendingTasks
        retrievedAt={data.pendingTasksRetrievedAt}
        items={data.pendingTasks}
        canAccessMenu={canAccessMenu}
        onOpenTask={openPendingTask}
      />
    </div>
  );
}
