import { useTranslation } from 'react-i18next';
import type { ApiError } from '@/lib/api/error';
import styles from './statistics.module.scss';

interface StatsLoadErrorProps {
  error: ApiError | null;
  onRetry: () => void;
}

/** Shown instead of the charts and tables when the statistics API fails. */
export default function StatsLoadError({ error, onRetry }: StatsLoadErrorProps) {
  const { t } = useTranslation();
  return (
    <section className={styles.card} role="alert">
      <p className={styles.cardSubtitle}>{error?.userMessage || t('statistics.loadError')}</p>
      <button type="button" className={styles.retryBtn} onClick={onRetry}>
        {t('statistics.retry')}
      </button>
    </section>
  );
}
