import { infoCircle } from '@/assets/images';
import AppTooltip from '@/components/common/tooltip/AppTooltip';
import { NPL_FIELDS } from './npl-fields';
import type { NplField, NplFieldKey } from './npl-fields';
import styles from './npl-management.module.scss';

/** Item label; items with an explanation get the ⓘ at the right edge of the label cell. */
export default function NplFieldLabel({ name }: { name: NplFieldKey }) {
  const { label, info }: NplField = NPL_FIELDS[name];
  if (!info) return label;
  return (
    <span className={styles.labelWithInfo}>
      {label}
      <AppTooltip variant="default" title={info}>
        <img src={infoCircle} alt={info} width={16} height={16} />
      </AppTooltip>
    </span>
  );
}
