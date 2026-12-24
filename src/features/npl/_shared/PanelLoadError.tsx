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
  return (
    <SysEmpty>
      <div className={styles.failed}>
        {errorMessage(error)}
        <SysButton onClick={onRetry}>Try Again</SysButton>
      </div>
    </SysEmpty>
  );
}
