import { infoCircle } from '@/assets/images';
import AppTooltip from '@/components/common/tooltip/AppTooltip';
import shared from '../npl-management/npl-management.module.scss';
import { DEBTOR_FIELDS } from './debtor-fields';
import type { DebtorField, DebtorFieldKey } from './debtor-fields';

/** Item label, with the ⓘ tooltip of the two customer numbers. */
export default function DebtorFieldLabel({ name }: { name: DebtorFieldKey }) {
  const { label, info }: DebtorField = DEBTOR_FIELDS[name];
  if (!info) return label;
  return (
    <span className={shared.labelWithInfo}>
      {label}
      <AppTooltip variant="default" title={info}>
        <img src={infoCircle} alt={info} width={16} height={16} />
      </AppTooltip>
    </span>
  );
}
