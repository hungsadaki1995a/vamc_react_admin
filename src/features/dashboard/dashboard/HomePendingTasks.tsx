import { useTranslation } from 'react-i18next';
import type { PendingTaskItem, PendingTaskRole } from '@/api/dashboard/dashboard-api';
import { formatDashboardCount } from './dashboard-utils';
import styles from './dashboard.module.scss';

interface HomePendingTasksProps {
  retrievedAt: string;
  items: PendingTaskItem[];
  canAccessMenu: (menuCode: string, componentKey: string) => boolean;
  onOpenTask: (item: PendingTaskItem) => void;
}

const ROLE_META: Record<PendingTaskRole, { label: string; className: string }> = {
  STAFF_IN_CHARGE: { label: 'Staff in Charge', className: styles.roleStaff },
  APPROVER: { label: 'Approver', className: styles.roleApprover },
  UNASSIGNED: { label: 'Unassigned', className: styles.roleUnassigned },
};

/**
 * Block 9: My Pending Tasks (VPA01000001).
 * - Items with count === 0 are not shown (Policy 9.5).
 * - Unassigned items are shown only to users who have permission for that menu (Policy 9.3.c).
 * - If no visible items remain, the entire block is hidden (Policy 9.5.a).
 */
export default function HomePendingTasks({
  retrievedAt,
  items,
  canAccessMenu,
  onOpenTask,
}: HomePendingTasksProps) {
  const { t } = useTranslation();
  const visibleItems = items.filter((item) => {
    if (item.count <= 0) return false;
    if (item.role === 'UNASSIGNED') {
      return canAccessMenu(item.targetMenuCode, item.targetComponentKey);
    }
    return true;
  });

  if (visibleItems.length === 0) return null;

  return (
    <section className={styles.card} aria-label={t('dashboard.pendingTasks.title')}>
      <div className={styles.cardHeader}>
        <div className={styles.cardHeaderLeft}>
          <h2 className={styles.cardTitle}>{t('dashboard.pendingTasks.title')}</h2>
          <span className={styles.cardSubtitle}>
            {t('dashboard.retrieved', { time: retrievedAt })}
          </span>
        </div>
      </div>

      <div className={styles.pendingList}>
        {visibleItems.map((item) => {
          const meta = ROLE_META[item.role];
          const fallbackRoleLabel = t(`dashboard.roles.${item.role}` as never, {
            defaultValue: meta.label,
          }) as unknown as string;
          return (
            <button
              key={item.id}
              type="button"
              className={styles.pendingChip}
              title={item.displayCondition}
              onClick={() => onOpenTask(item)}
            >
              <span className={`${styles.roleBadge} ${meta.className}`}>
                {item.roleLabel || fallbackRoleLabel}
              </span>
              <span className={styles.pendingTaskLabel}>{item.label}</span>
              <span className={styles.pendingTaskCount}>{formatDashboardCount(item.count)}</span>
            </button>
          );
        })}
      </div>
    </section>
  );
}
