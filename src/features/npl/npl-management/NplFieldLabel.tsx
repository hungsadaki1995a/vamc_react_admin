import { useTranslation } from 'react-i18next';
import { infoCircle } from '@/assets/images';
import AppTooltip from '@/components/common/tooltip/AppTooltip';
import { NPL_FIELDS } from './npl-fields';
import type { NplField, NplFieldKey } from './npl-fields';
import styles from './npl-management.module.scss';

/** Item label; items with an explanation get the ⓘ at the right edge of the label cell. */
export default function NplFieldLabel({ name }: { name: NplFieldKey }) {
  const { t } = useTranslation();
  const field: NplField = NPL_FIELDS[name];
  const label = t(`npl.management.fields.${name}`, { defaultValue: field.label });
  if (!field.info) return label;
  const info = t(`npl.management.fieldInfo.${name}`, { defaultValue: field.info });
  return (
    <span className={styles.labelWithInfo}>
      {label}
      <AppTooltip variant="default" title={info}>
        <img src={infoCircle} alt={info} width={16} height={16} />
      </AppTooltip>
    </span>
  );
}
