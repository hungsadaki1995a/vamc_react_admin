import { useTranslation } from 'react-i18next';
import type { DashboardAggregationState, DashboardKpiItem } from '@/api/dashboard/dashboard-api';
import { formatDashboardCount } from './dashboard-utils';
import styles from './dashboard.module.scss';

const UNIT_KEY_BY_ID: Record<DashboardKpiItem['id'], string> = {
  totalMembers: 'dashboard.units.members',
  fullMembers: 'dashboard.units.members',
  postedNpls: 'dashboard.units.npls',
  totalNplAmount: 'dashboard.units.billionVnd',
};

interface HomeKpiCardsProps {
  items: DashboardKpiItem[];
  aggregationState: DashboardAggregationState;
  canAccessStats: (menuCode: string, componentKey: string) => boolean;
  onOpenStats: (menuCode: string, componentKey: string) => void;
}

function formatKpiValue(value: number | null, aggregationState: DashboardAggregationState): string {
  if (aggregationState === 'before_aggregation' || value === null) return '-';
  return formatDashboardCount(value);
}

/** Block 2: 4 KPI status figure cards with menu-permission gating (VPA01000001). */
export default function HomeKpiCards({
  items,
  aggregationState,
  canAccessStats,
  onOpenStats,
}: HomeKpiCardsProps) {
  const { t } = useTranslation();
  const isBeforeAggregation = aggregationState === 'before_aggregation';

  return (
    <section className={styles.kpiGrid} aria-label="Status Figures">
      {items.map((item) => {
        const hasPermission =
          item.accessible && canAccessStats(item.targetMenuCode, item.targetComponentKey);
        const formatted = formatKpiValue(item.value, aggregationState);
        const showUnit = !isBeforeAggregation && item.value !== null;

        const content = (
          <>
            <div className={styles.kpiLabelRow}>
              <span className={styles.kpiLabel}>{item.label}</span>
              {hasPermission && (
                <span className={styles.kpiChevron} aria-hidden="true">
                  ›
                </span>
              )}
            </div>
            <div className={styles.kpiValueRow}>
              <span className={styles.kpiValue}>{formatted}</span>
              {showUnit && (
                <span className={styles.kpiUnit}>
                  {
                    t(UNIT_KEY_BY_ID[item.id] as never, {
                      defaultValue: item.unit,
                    }) as unknown as string
                  }
                </span>
              )}
            </div>
          </>
        );

        if (hasPermission) {
          return (
            <button
              key={item.id}
              type="button"
              className={`${styles.kpiCard} ${styles.kpiCardClickable}`}
              onClick={() => onOpenStats(item.targetMenuCode, item.targetComponentKey)}
            >
              {content}
            </button>
          );
        }

        return (
          <div key={item.id} className={styles.kpiCard}>
            {content}
          </div>
        );
      })}
    </section>
  );
}
