import { useState } from 'react';
import { infoCircle } from '@/assets/images';
import AppTooltip from '@/components/common/tooltip/AppTooltip';
import shared from '../npl-management/npl-management.module.scss';
import { COLLATERAL_FIELDS } from './collateral-fields';
import type { CollateralFieldKey } from './collateral-fields';
import styles from './collateral-asset.module.scss';

/** Meaning of each Legal Status, as in the design (tooltip 4268:29787). */
const LEGAL_STATUS_MEANINGS = [
  ['Clean', 'No other rights are set.'],
  ['Prior Claims', 'There are senior rights or priority claims.'],
  ['Occupancy', 'A third party occupies or retains rights.'],
  ['Defect', 'The rights have a defect or flaw.'],
  ['Stopped', 'The rights have been suspended, extinguished or finally rejected.'],
  ['etc.', 'Other status.'],
] as const;

/** ⓘ of Legal Status: opens on hover, closes on leave or with its ✕. */
function LegalStatusInfo() {
  const [open, setOpen] = useState(false);
  return (
    <AppTooltip
      variant="information"
      placement="topLeft"
      arrow={{ pointAtCenter: true }}
      open={open}
      onOpenChange={setOpen}
      closable
      onClose={() => setOpen(false)}
      classNames={{ root: styles.legalTip }}
      description={
        <ul className={styles.meanings}>
          {LEGAL_STATUS_MEANINGS.map(([status, meaning]) => (
            <li key={status}>
              <strong>{status} :</strong> {meaning}
            </li>
          ))}
        </ul>
      }
    >
      <img src={infoCircle} alt="Meaning of each Legal Status" width={16} height={16} />
    </AppTooltip>
  );
}

/** Item label; Legal Status gets the ⓘ with the meaning of each value. */
export default function CollateralFieldLabel({ name }: { name: CollateralFieldKey }) {
  const { label } = COLLATERAL_FIELDS[name];
  if (name !== 'cltrAstLglSttsCd') return label;
  return (
    <span className={shared.labelWithInfo}>
      {label}
      <LegalStatusInfo />
    </span>
  );
}
