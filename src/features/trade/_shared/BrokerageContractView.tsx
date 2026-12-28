import { useEffect, useRef } from 'react';
import { useTranslation } from 'react-i18next';
import ActionButton from '@/components/common/actions/ActionButton';
import Popup from '@/components/common/popup/Popup';
import type {
  BrokerageContract,
  BrokerageKind,
  BrokerageMember,
  FeeTerms,
} from '@/api/trade/brokerage-contract-api';
import { moneyText } from './application-display';
import { Slashed } from './BrokerageContractParts';
import {
  bc,
  counterpartyName,
  counterpartyParts,
  isMasterAnnex,
  periodRuleText,
  priceLabel,
  summaryPrice,
  targetLines,
} from './brokerage-contract-display';
import { feeSchedule, feeText } from './brokerage-contract-form';
import { printElement } from './brokerage-contract-print';
import parts from './application-parts.module.scss';
import styles from './brokerage-contract.module.scss';

// View Contract (VPA050203P03): the contract terms or the termination confirmation as entered, to read or to print.
// The official form is rendered by the report server, which this application has no viewer for; the sheet says so.

export interface TerminationSheet {
  reason: string;
  /** DD-MM-YYYY */
  endDate: string;
  discontinuation?: string;
}

export default function BrokerageContractView({
  kind,
  detail: d,
  member,
  terms,
  documentNo,
  termination,
  print,
  onClose,
}: {
  kind: BrokerageKind;
  detail: BrokerageContract;
  member?: BrokerageMember;
  /** The stored fee terms, or the ones being typed in Edit. */
  terms?: FeeTerms | null;
  documentNo?: string;
  /** Given: the sheet is the termination confirmation of the contract, not the contract. */
  termination?: TerminationSheet;
  /** Opened by [Print]: the print dialog follows at once. */
  print?: boolean;
  onClose: () => void;
}) {
  const { t } = useTranslation();
  const sheet = useRef<HTMLDivElement>(null);
  const heading = termination ? bc('termination.heading') : bc(`${kind}.contractHeading`);
  const schedule = feeSchedule(terms);

  const printSheet = () => {
    if (sheet.current) void printElement(sheet.current, `${heading} ${d.srvcCtrtNo ?? ''}`.trim());
  };

  const printed = useRef(false);
  useEffect(() => {
    if (!print || printed.current) return;
    printed.current = true;
    // After the popup has put the sheet on the page.
    const timer = window.setTimeout(printSheet, 200);
    return () => {
      window.clearTimeout(timer);
      printed.current = false;
    };
    // Once per opening; the sheet's content does not change while it is open.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [print]);

  const contractRows: [string, React.ReactNode][] = [
    [bc('contractNo'), d.srvcCtrtNo || '-'],
    [bc('documentNo'), documentNo || '-'],
    ...(isMasterAnnex(d.ctrtSeCd)
      ? ([[bc('masterAgreementNo'), d.baseCtrtNo || '-']] as [string, React.ReactNode][])
      : []),
    [
      bc('counterparty'),
      <Slashed
        key="counterparty"
        items={[
          `${counterpartyName(d, member)}${d.mbrNo ? ` (${d.mbrNo})` : ''}`,
          ...counterpartyParts(member),
        ]}
      />,
    ],
    [bc('targets'), targetLines(kind, d).map((line) => <div key={line}>{line}</div>)],
    [priceLabel(kind), moneyText(d.prpPrc, d.crncCd)],
    [bc('brokerageFee'), feeText(terms)],
    ...(schedule.rows.length
      ? ([
          [
            bc('paymentSchedule'),
            schedule.rows.map((row) => (
              <div key={row.key}>
                {row.type}: {row.amount}, {row.timing}
              </div>
            )),
          ],
        ] as [string, React.ReactNode][])
      : []),
    ...(terms?.feeYn === 'Y' && terms.payTermNote
      ? ([
          [
            bc('paymentNote'),
            <div key="note" className={parts.pre}>
              {terms.payTermNote}
            </div>,
          ],
        ] as [string, React.ReactNode][])
      : []),
    ...(isMasterAnnex(d.ctrtSeCd)
      ? []
      : ([[bc('contractPeriod'), periodRuleText(kind)]] as [string, React.ReactNode][])),
  ];

  // A confirmation names the contract it closes, why and as of when; the terms stay with the contract.
  const rows: [string, React.ReactNode][] = termination
    ? [
        ...contractRows.filter(([label]) =>
          [bc('contractNo'), bc('documentNo'), bc('counterparty'), bc('targets')].includes(label),
        ),
        [summaryPrice(kind, d).note, summaryPrice(kind, d).value] as [string, React.ReactNode],
        [bc('termination.reason'), termination.reason],
        ...(termination.discontinuation
          ? ([[bc('discontinue.reason'), termination.discontinuation]] as [
              string,
              React.ReactNode,
            ][])
          : []),
        [bc('termination.endDate'), termination.endDate] as [string, React.ReactNode],
      ]
    : contractRows;

  return (
    <Popup
      open
      width={900}
      title={bc('view.title')}
      onCancel={onClose}
      footer={
        <div className={parts.footer}>
          <ActionButton intent="primary" appearance="outlined" onClick={onClose}>
            {t('messages.dialog.close')}
          </ActionButton>
          <ActionButton intent="primary" appearance="filled" onClick={printSheet}>
            {t('trade.common.print')}
          </ActionButton>
        </div>
      }
    >
      <div className={styles.sheet} ref={sheet}>
        <h2>{heading}</h2>
        <div className={styles.centered}>{bc('view.notOfficial')}</div>
        <table>
          <tbody>
            {rows.map(([label, value]) => (
              <tr key={label}>
                <th>{label}</th>
                <td>{value}</td>
              </tr>
            ))}
          </tbody>
        </table>
        <div className={styles.signatures}>
          <span>{bc('view.vamc')}</span>
          <span>{bc('counterparty')}</span>
        </div>
      </div>
    </Popup>
  );
}
