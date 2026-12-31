import { useTranslation } from 'react-i18next';
import { infoCircle } from '@/assets/images';
import AppTooltip from '@/components/common/tooltip/AppTooltip';
import shared from '../npl-management/npl-management.module.scss';
import { DEBTOR_FIELDS } from './debtor-fields';
import type { DebtorField, DebtorFieldKey } from './debtor-fields';

/** Item label, with the ⓘ tooltip of the two customer numbers. */
export default function DebtorFieldLabel({ name }: { name: DebtorFieldKey }) {
  const { t } = useTranslation();
  const field: DebtorField = DEBTOR_FIELDS[name];
  const label = t(`npl.debtor.fields.${name}`, { defaultValue: field.label });
  if (!field.info) return label;
  const info = t(`npl.debtor.fieldInfo.${name}`, { defaultValue: field.info });
  return (
    <span className={shared.labelWithInfo}>
      {label}
      <AppTooltip variant="default" title={info}>
        <img src={infoCircle} alt={info} width={16} height={16} />
      </AppTooltip>
    </span>
  );
}
