import { Fragment, useRef } from 'react';
import { useTranslation } from 'react-i18next';
import ActionButton from '@/components/common/actions/ActionButton';
import LoadingSpinner from '@/components/common/loading/LoadingSpinner';
import Popup from '@/components/common/popup/Popup';
import { applicationNo } from '@/api/trade/trade-api';
import type {
  TradeApplicationReport,
  TradePrintCollateral,
  TradePrintNpl,
} from '@/api/trade/trade-api';
import { common, moneyText, targetText } from '../_shared/application-display';
import { printElement } from '../_shared/brokerage-contract-print';
import { useTradeApplicationReport } from '../_shared/use-trade-applications';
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

const sum = (values: (number | undefined)[]) => {
  const known = values.filter((value): value is number => value != null);
  return known.length ? known.reduce((total, value) => total + value, 0) : undefined;
};

const joined = (values: (string | undefined)[], separator = ', ') =>
  values.filter(Boolean).join(separator);

/** Two values of one row, "a / b"; empty when both are missing. */
const pair = (first?: string, second?: string) =>
  first || second ? `${first || '-'} / ${second || '-'}` : '';

const money = (value?: number, currency?: string) =>
  value == null ? '' : moneyText(value, currency);

/** Values by row, one entry per line. Empty rows show "-". */
function buildFieldValues(
  detail?: NonNullable<TradeApplicationReport['data']>,
): Record<string, string[]> {
  if (!detail) return {};

  const { partyA, npls = [] } = detail.printForm ?? {};
  const collaterals = npls.flatMap((npl) => npl.collaterals ?? []);
  const currency = npls[0]?.crncCd ?? detail.crncCd;
  const total = (pick: (npl: TradePrintNpl) => number | undefined) =>
    money(sum(npls.map(pick)), currency);
  /** One line per collateral, numbered when there are several. */
  const perCollateral = (line: (item: TradePrintCollateral) => string) =>
    collaterals.some((item) => line(item))
      ? collaterals.map((item, index) =>
          collaterals.length > 1 ? `${index + 1}. ${line(item) || '-'}` : line(item),
        )
      : [];
  const lot = detail.bndLotYn === 'Y' || detail.bndLotId ? detail.bndLotNm || detail.bndLotId : '';
  const nplNames = npls.map((npl) =>
    npl.bndCd && npl.bndNm ? `${npl.bndCd} (${npl.bndNm})` : npl.bndCd || npl.bndNm,
  );
  const balanceDates = [...new Set(npls.map((npl) => npl.blncCrtrDmy).filter(Boolean))];

  return {
    applicationNo: [applicationNo(detail)],
    applicationDate: [formatDateDash(detail.srvcAplyDmy)],
    name: [detail.mbrNm ?? ''],
    contactAddress: [joined([partyA?.adrDtl, partyA?.distNm, partyA?.mctpvNm])],
    phoneFax: [pair(joined([partyA?.telCtrCd, partyA?.telNo], ' '), partyA?.faxNo)],
    memberNo: [detail.mbrNo ?? ''],
    counterpartyBank: [joined([...new Set(npls.map((npl) => npl.crdtrNm))])],
    npl: [lot || joined(nplNames) || detail.bndCd || ''],
    balanceDate: [joined(balanceDates.map((date) => formatDateDash(date)))],
    principalBalance: [total((npl) => npl.prnBlnc)],
    ledgerPrincipal: [
      pair(
        total((npl) => npl.prnBlncOn),
        total((npl) => npl.prnBlncOff),
      ),
    ],
    interestAndCharges: [total((npl) => npl.intEtcAmt)],
    unusedProvision: [total((npl) => npl.unsdBddbtApamt)],
    collateral: perCollateral((item) => item.cltrAstNm || item.cltrAstCd || ''),
    assetFeatures: perCollateral((item) => pair(item.astChrcCn, item.lglSttsNm || item.lglSttsCn)),
    collateralValue: perCollateral((item) =>
      pair(money(item.loanTtmEvlAmt, item.crncCd), money(item.rcntCltrWrthAmt, item.crncCd)),
    ),
    securityScope: perCollateral((item) =>
      pair(money(item.cltrScpAmt, item.crncCd), item.curStsCn),
    ),
    askingPrice: [formatAskingPrice(detail.prpDsplPrc, detail.crncCd)],
  };
}

/** Lines of a row, "-" when it has none. */
const linesOf = (lines?: string[]) => {
  const filled = lines?.filter(Boolean) ?? [];
  return filled.length ? filled : ['-'];
};

export interface ApplicationFormPopupProps {
  srvcAplyId: string;
  onClose: () => void;
}

export default function ApplicationFormPopup({ srvcAplyId, onClose }: ApplicationFormPopupProps) {
  const { t } = useTranslation();
  const { data: report, isFetching } = useTradeApplicationReport('sale', srvcAplyId);
  const detail = report?.data;
  const form = (key: string) => common(`applicationForm.${key}`);
  const values = buildFieldValues(detail);
  const sheet = useRef<HTMLDivElement>(null);
  const printSheet = () => {
    if (sheet.current)
      void printElement(sheet.current, `${form('heading')} ${detail?.srvcAplyNo ?? ''}`.trim());
  };

  const footer = (
    <div className="flex justify-end gap-2">
      {detail && (
        <ActionButton intent="primary" appearance="outlined" onClick={printSheet}>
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
        <div ref={sheet}>
          <h2 className={styles.heading}>
            {form('heading')} <span>{form('formNo')}</span>
          </h2>
          {Object.entries(SECTIONS).map(([section, rows]) => (
            <section key={section} className={styles.section}>
              <h3>{form(`sections.${section}`)}</h3>
              <dl className={styles.table}>
                {rows.map((row) => (
                  <Fragment key={row}>
                    <dt>{form(`fields.${row}`)}</dt>
                    <dd>
                      <div>
                        {linesOf(values[row]).map((line) => (
                          <div key={line}>{line}</div>
                        ))}
                      </div>
                    </dd>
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
        </div>
      </LoadingSpinner>
    </Popup>
  );
}
