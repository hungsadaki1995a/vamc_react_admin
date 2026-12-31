import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { infoCircle } from '@/assets/images';
import AppTooltip from '@/components/common/tooltip/AppTooltip';
import shared from '../npl-management/npl-management.module.scss';
import { COLLATERAL_FIELDS } from './collateral-fields';
import type { CollateralFieldKey } from './collateral-fields';
import styles from './collateral-asset.module.scss';

const LEGAL_STATUS_KEYS = [
  'clean',
  'priorClaims',
  'occupancy',
  'defect',
  'stopped',
  'etc',
] as const;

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
          {LEGAL_STATUS_KEYS.map((key) => (
            <li key={key}>
              <strong>{t(`npl.collateral.legalMeanings.${key}.label`)} :</strong>{' '}
              {t(`npl.collateral.legalMeanings.${key}.desc`)}
            </li>
          ))}
        </ul>
      }
    >
      <img
        src={infoCircle}
        alt={t('npl.collateral.legalStatusTooltipAlt')}
        width={16}
        height={16}
      />
    </AppTooltip>
  );
}

/** Item label; Legal Status gets the ⓘ with the meaning of each value. */
export default function CollateralFieldLabel({ name }: { name: CollateralFieldKey }) {
  const { t } = useTranslation();
  const label = t(`npl.collateral.fields.${name}`, { defaultValue: COLLATERAL_FIELDS[name].label });
  if (name !== 'cltrAstLglSttsCd') return label;
  return (
    <span className={shared.labelWithInfo}>
      {label}
      <LegalStatusInfo />
    </span>
  );
}
