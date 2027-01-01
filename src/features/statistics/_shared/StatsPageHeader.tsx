import { useTranslation } from 'react-i18next';
import { HomeOutlined } from '@ant-design/icons';
import { useOwnPageTitle } from '@/components/layout/page-header-slot-context';
import styles from './statistics.module.scss';

interface StatsPageHeaderProps {
  title: string;
}

/** Shared page title + breadcrumb (`Home > Statistics > {title}`) for Statistics screens. */
export default function StatsPageHeader({ title }: StatsPageHeaderProps) {
  useOwnPageTitle();
  const { t } = useTranslation();

  return (
    <div className={styles.headerRow}>
      <h1 className={styles.pageTitle}>{title}</h1>
      <nav aria-label={t('common.controls.breadcrumb')} className={styles.breadcrumb}>
        <HomeOutlined />
        <span>&gt;</span>
        <span>{t('statistics.breadcrumbRoot')}</span>
        <span>&gt;</span>
        <span className={styles.breadcrumbCurrent}>{title}</span>
      </nav>
    </div>
  );
}
