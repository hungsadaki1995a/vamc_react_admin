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
import { useCollateralTypeTree } from '@/features/npl/collateral-asset-management/use-collateral-assets';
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
import PurchaseContractSheet from './PurchaseContractSheet';
import parts from './application-parts.module.scss';
import styles from './brokerage-contract.module.scss';

// View Contract (VPA050203P03): the contract terms or the termination confirmation as entered, to read or to print.
// A purchase contract is laid out as its Mẫu 16 form. The official forms are rendered by the report server, which
// this application has no viewer for; the sheet says so.

export interface TerminationSheet {
  reason: string;
  /** DD-MM-YYYY; a sale contract only. */
  endDate?: string;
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
  const heading = bc(`${kind}.${termination ? 'terminationHeading' : 'contractHeading'}`);
  const schedule = feeSchedule(terms);
  const form16 = kind === 'purchase' && !termination;
  const collateralTypes = useCollateralTypeTree(form16);

  const printSheet = () => {
    if (sheet.current) void printElement(sheet.current, `${heading} ${d.srvcCtrtNo ?? ''}`.trim());
  };

  const printed = useRef(false);
  useEffect(() => {
    if (!print || printed.current) return;
    // After the popup has put the sheet on the page; a Mẫu 16 waits a moment for the collateral type names.
    const timer = window.setTimeout(
      () => {
        printed.current = true;
        printSheet();
      },
      form16 && !collateralTypes.length ? 1500 : 200,
    );
    return () => window.clearTimeout(timer);
    // Once per opening.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [print, collateralTypes]);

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
        ...(termination.endDate
          ? ([[bc('termination.endDate'), termination.endDate]] as [string, React.ReactNode][])
          : []),
      ]
    : contractRows;

  return (
    <Popup
      open
      width={form16 ? 700 : 900}
      title={bc(form16 ? 'sheet.title' : 'view.title')}
      onCancel={onClose}
      footer={
        <div className={parts.footer}>
          <ActionButton intent="primary" appearance="outlined" onClick={onClose}>
            {t('messages.dialog.close')}
          </ActionButton>
          {!form16 && (
            <ActionButton intent="primary" appearance="filled" onClick={printSheet}>
              {t('trade.common.print')}
            </ActionButton>
          )}
        </div>
      }
    >
      <div className={form16 ? `${styles.sheet} ${styles.form16}` : styles.sheet} ref={sheet}>
        <h2>
          {heading}
          {form16 && <span> {bc('sheet.formNo')}</span>}
        </h2>
        <div className={styles.centered}>{bc('view.notOfficial')}</div>
        {form16 ? (
          <PurchaseContractSheet
            detail={d}
            member={member}
            terms={terms}
            documentNo={documentNo}
            collateralTypes={collateralTypes}
          />
        ) : (
          <>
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
          </>
        )}
      </div>
    </Popup>
  );
}
