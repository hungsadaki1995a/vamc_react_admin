import { useTranslation } from 'react-i18next';
import { infoCircle } from '@/assets/images';
import AppTooltip from '@/components/common/tooltip/AppTooltip';
import shared from '../npl-management/npl-management.module.scss';
import { hasInfo } from './debtor-fields';
import type { DebtorFieldKey } from './debtor-fields';

/** Item label, with the ⓘ tooltip of the two customer numbers. */
export default function DebtorFieldLabel({ name }: { name: DebtorFieldKey }) {
  const { t } = useTranslation();
  const label = t(`npl.debtor.fields.${name}`);
  if (!hasInfo(name)) return label;
  const info = t(`npl.debtor.info.${name}`);
  return (
    <span className={shared.labelWithInfo}>
      {label}
      <AppTooltip variant="default" title={info}>
        <img src={infoCircle} alt={info} width={16} height={16} />
      </AppTooltip>
    </span>
  );
}
