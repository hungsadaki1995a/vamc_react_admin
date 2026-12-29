import { Fragment } from 'react';
import { useTranslation } from 'react-i18next';
import ActionButton from '@/components/common/actions/ActionButton';
import LoadingSpinner from '@/components/common/loading/LoadingSpinner';
import Popup from '@/components/common/popup/Popup';
import { applicationNo } from '@/api/trade/trade-api';
import type { TradeApplicationDetail } from '@/api/trade/trade-api';
import { formatAmount } from '@/utils/system-utils';
import { common, targetText } from '../_shared/application-display';
import { useTradeApplication } from '../_shared/use-trade-applications';
import { formatAskingPrice, formatDateDash } from './sale-application-utils';
import styles from './application-form-popup.module.scss';

// View Application popup (VPA020600P01): the member's request laid out as the form "Mẫu 4".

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
} as const;

function buildFieldValues(detail?: TradeApplicationDetail): Record<string, string> {
  if (!detail) return {};

  const npls = detail.npls ?? [];
  const collaterals = detail.collaterals ?? [];
  const nplSummary =
    detail.bndLotYn === 'Y' || detail.bndLotId
      ? detail.bndLotNm || detail.bndLotId || '-'
      : npls
          .map((n) => (n.bndNm ? `${n.bndCd ?? ''} (${n.bndNm})`.trim() : n.bndCd))
          .filter(Boolean)
          .join(', ') ||
        detail.bndCd ||
        '-';

  const principalSum = npls.some((n) => n.prnBlnc != null)
    ? npls.reduce((acc, n) => acc + (n.prnBlnc ?? 0), 0)
    : undefined;

  const interestSum = npls.some((n) => n.ovdIntAmt != null)
    ? npls.reduce((acc, n) => acc + (n.ovdIntAmt ?? 0), 0)
    : undefined;

  const collateralValue = collaterals.some((c) => c.rcntCltrWrthAmt != null)
    ? collaterals.reduce((acc, c) => acc + (c.rcntCltrWrthAmt ?? 0), 0)
    : npls.some((n) => n.bndEvlAmt != null)
      ? npls.reduce((acc, n) => acc + (n.bndEvlAmt ?? 0), 0)
      : undefined;

  const collateralNames = collaterals
    .map((c) => c.cltrAstNm || c.cltrAstCd)
    .filter(Boolean)
    .join(', ');

  const assetFeatures = collaterals
    .map((c) => c.astChrcCn)
    .filter(Boolean)
    .join('; ');

  return {
    applicationNo: applicationNo(detail) || '-',
    applicationDate: formatDateDash(detail.srvcAplyDmy),
    name: detail.mbrNm || '-',
    contactAddress: '-',
    phoneFax: '-',
    memberNo: detail.mbrNo || '-',
    counterpartyBank: npls[0]?.crdtrNm || '-',
    npl: nplSummary,
    balanceDate: '-',
    principalBalance: principalSum != null ? formatAmount(principalSum) : '-',
    ledgerPrincipal: '-',
    interestAndCharges: interestSum != null ? formatAmount(interestSum) : '-',
    unusedProvision: '-',
    collateral: collateralNames || '-',
    assetFeatures: assetFeatures || '-',
    collateralValue: collateralValue != null ? formatAmount(collateralValue) : '-',
    securityScope: '-',
    askingPrice: formatAskingPrice(detail.prpDsplPrc, detail.crncCd),
  };
}

export interface ApplicationFormPopupProps {
  srvcAplyId: string;
  onClose: () => void;
}

export default function ApplicationFormPopup({ srvcAplyId, onClose }: ApplicationFormPopupProps) {
  const { t } = useTranslation();
  const { data: detail, isFetching } = useTradeApplication('sale', srvcAplyId);
  const form = (key: string) => common(`applicationForm.${key}`);
  const values = buildFieldValues(detail);

  const footer = (
    <div className="flex justify-end gap-2">
      {detail && (
        <ActionButton intent="primary" appearance="outlined" onClick={() => window.print()}>
          {t('trade.common.print')}
        </ActionButton>
      )}
      <ActionButton intent="primary" appearance="outlined" onClick={onClose}>
        {t('messages.dialog.close')}
      </ActionButton>
    </div>
  );

  return (
    <Popup
      open
      width={700}
      className={styles.popup}
      title={targetText('viewApplication')}
      footerAlign="right"
      onCancel={onClose}
      footer={footer}
    >
      <LoadingSpinner spinning={isFetching && !detail}>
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
                  <dd>{values[row] || '-'}</dd>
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
      </LoadingSpinner>
    </Popup>
  );
}
