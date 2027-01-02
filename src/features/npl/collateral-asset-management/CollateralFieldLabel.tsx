import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { infoCircle } from '@/assets/images';
import AppTooltip from '@/components/common/tooltip/AppTooltip';
import shared from '../npl-management/npl-management.module.scss';
import { collateralLabelKey } from './collateral-fields';
import type { CollateralFieldKey } from './collateral-fields';
import styles from './collateral-asset.module.scss';

/** Meaning of each Legal Status, as in the design (tooltip 4268:29787). */
const LEGAL_STATUS_CODES = ['C', 'P', 'O', 'D', 'S', 'E'] as const;

/** ⓘ of Legal Status: opens on hover, closes on leave or with its ✕. */
function LegalStatusInfo() {
  const { t } = useTranslation();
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
          {LEGAL_STATUS_CODES.map((code) => (
            <li key={code}>
              <strong>{t(`npl.collateral.legalStatus.${code}.name`)} :</strong>{' '}
              {t(`npl.collateral.legalStatus.${code}.meaning`)}
            </li>
          ))}
        </ul>
      }
    >
      <img src={infoCircle} alt={t('npl.collateral.legalStatusInfo')} width={16} height={16} />
    </AppTooltip>
  );
}

/** Item label; Legal Status gets the ⓘ with the meaning of each value. */
export default function CollateralFieldLabel({ name }: { name: CollateralFieldKey }) {
  const { t } = useTranslation();
  const label = t(collateralLabelKey(name));
  if (name !== 'cltrAstLglSttsCd') return label;
  return (
    <span className={shared.labelWithInfo}>
      {label}
      <LegalStatusInfo />
    </span>
  );
}
