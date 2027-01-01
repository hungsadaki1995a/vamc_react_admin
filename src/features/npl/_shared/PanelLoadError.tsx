import { useTranslation } from 'react-i18next';
import { SysButton, SysEmpty } from '@/components/common/sys-ui/SysListUi';
import { errorMessage } from '@/utils/system-utils';
import styles from './selected-info.module.scss';

/** Shown instead of the right panel when the selected record could not be loaded. */
export default function PanelLoadError({
  error,
  onRetry,
}: {
  error: unknown;
  onRetry: () => void;
}) {
  const { t } = useTranslation();
  return (
    <SysEmpty>
      <div className={styles.failed}>
        {errorMessage(error)}
        <SysButton onClick={onRetry}>{t('npl.shared.tryAgain')}</SysButton>
      </div>
    </SysEmpty>
  );
}
