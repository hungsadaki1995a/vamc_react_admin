import { Fragment } from 'react';
import { useTranslation } from 'react-i18next';
import Popup from '@/components/common/popup/Popup';
import { common, targetText } from '../_shared/application-display';
import styles from './application-form-popup.module.scss';

// View Application popup (VPA020600P01): the member's request laid out as the form "Mẫu 4".
// There is no API for its values yet, so every field shows "-".

/** Sections of the form and their rows, in the order of the document. */
const SECTIONS = {
  document: ['applicationNo', 'applicationDate'],
  applicant: ['name', 'contactAddress', 'phoneFax', 'memberNo'],
  request: ['counterpartyBank'],
  balance: [
    'npl',
    'balanceDate',
    'principalBalance',
    'ledgerPrincipal',
    'interestAndCharges',
    'unusedProvision',
  ],
  collateral: ['collateral', 'assetFeatures', 'collateralValue', 'securityScope'],
  price: ['askingPrice'],
};

export interface ApplicationFormPopupProps {
  /** The application shown; not read until its data has an API. */
  srvcAplyId: string;
  onClose: () => void;
}

export default function ApplicationFormPopup({ onClose }: ApplicationFormPopupProps) {
  const { t } = useTranslation();
  const form = (key: string) => common(`applicationForm.${key}`);

  return (
    <Popup
      open
      width={700}
      className={styles.popup}
      title={targetText('viewApplication')}
      footerAlign="right"
      onCancel={onClose}
      cancelText={t('messages.dialog.close')}
    >
      <h2 className={styles.heading}>
        {form('heading')} <span>(Mẫu 4)</span>
      </h2>
      {Object.entries(SECTIONS).map(([section, rows]) => (
        <section key={section} className={styles.section}>
          <h3>{form(`sections.${section}`)}</h3>
          <dl className={styles.table}>
            {rows.map((row) => (
              <Fragment key={row}>
                <dt>{form(`fields.${row}`)}</dt>
                <dd>-</dd>
              </Fragment>
            ))}
          </dl>
        </section>
      ))}
      <p className={styles.signature}>
        <strong>{form('signature')}</strong>
        <span className={styles.signatureLine} />
        <span>{form('seal')}</span>
      </p>
    </Popup>
  );
}
