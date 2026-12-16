import { infoCircle } from '@/assets/images';
import AppTooltip from '@/components/common/tooltip/AppTooltip';
import shared from '../npl-management/npl-management.module.scss';
import { COLLATERAL_FIELDS } from './collateral-fields';
import type { CollateralFieldKey } from './collateral-fields';
import { useLegalStatuses } from './use-collateral-assets';
import styles from './collateral-asset.module.scss';

/** Item label; Legal Status gets the ⓘ with the meaning of each value (description of the common codes). */
export default function CollateralFieldLabel({ name }: { name: CollateralFieldKey }) {
  const legalStatuses = useLegalStatuses();
  const { label } = COLLATERAL_FIELDS[name];
  if (name !== 'cltrAstLglSttsCd') return label;
  const meanings = (
    <ul className={styles.meanings}>
      {legalStatuses.map(({ cd, cdNm, cdExpln }) => (
        <li key={cd}>{cdExpln && cdExpln !== cdNm ? `${cdNm}: ${cdExpln}` : cdNm}</li>
      ))}
    </ul>
  );
  return (
    <span className={shared.labelWithInfo}>
      {label}
      <AppTooltip variant="default" title={legalStatuses.length ? meanings : undefined}>
        <img src={infoCircle} alt="Meaning of each Legal Status" width={16} height={16} />
      </AppTooltip>
    </span>
  );
}
