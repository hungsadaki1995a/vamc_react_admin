import { useEffect, useRef } from 'react';
import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import ActionButton from '@/components/common/actions/ActionButton';
import Popup from '@/components/common/popup/Popup';
import type { BrokerageMember } from '@/api/trade/brokerage-contract-api';
import type { ConsultingContract } from '@/api/trade/consulting-contract-api';
import type { TradeApplicationDetail } from '@/api/trade/trade-api';
import { dmyText } from '../_shared/application-display';
import type { TerminationSheet } from '../_shared/BrokerageContractView';
import { Slashed } from '../_shared/BrokerageContractParts';
import { bc, counterpartyName, counterpartyParts } from '../_shared/brokerage-contract-display';
import { feeSchedule, feeText } from '../_shared/brokerage-contract-form';
import { printElement } from '../_shared/brokerage-contract-print';
import { cc, subjectParts } from './consulting-contract-display';
import parts from '../_shared/application-parts.module.scss';
import styles from '../_shared/brokerage-contract.module.scss';

// View Contract (VPA050203P03) of a consulting contract: the terms as entered, to read or to print. The official
// form (Mẫu 18) is rendered by the report server, which this application has no viewer for; the sheet says so.

export default function ConsultingContractView({
  detail: d,
  member,
  application,
  termination,
  print,
  onClose,
}: {
  detail: ConsultingContract;
  member?: BrokerageMember;
  application?: TradeApplicationDetail;
  /** Given: the sheet is the termination confirmation of the contract, not the contract. */
  termination?: TerminationSheet;
  /** Opened by [Print]: the print dialog follows at once. */
  print?: boolean;
  onClose: () => void;
}) {
  const { t } = useTranslation();
  const sheet = useRef<HTMLDivElement>(null);
  const heading = cc(termination ? 'terminationHeading' : 'contractHeading');
  const schedule = feeSchedule(d.feeTerms, 'RPT');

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

  const contractRows: [string, ReactNode][] = [
    [bc('contractNo'), d.srvcCtrtNo || '-'],
    [bc('documentNo'), d.ctrDocNum || '-'],
    [cc('contractDate'), dmyText(d.ctrtBgngDmy)],
    [
      bc('counterparty'),
      <Slashed
        key="counterparty"
        items={[
          `${counterpartyName(d, member)}${d.mbrNo ? ` (${d.mbrNo})` : ''}`,
          ...counterpartyParts(member, true),
        ]}
      />,
    ],
    [cc('bank'), d.feeBnkNam || '-'],
    [cc('accountNo'), d.feeAccNum || '-'],
    [cc('subjectAndScope'), <Slashed key="subject" items={subjectParts(d, application)} />],
    [cc('reportDeadlineArticle'), cc('withinContractDate')],
    [t('trade.common.consultant'), d.cnsltEmpNm || '-'],
    [
      cc('advisoryFeeArticle'),
      d.feeTerms?.feeYn === 'N'
        ? [feeText(d.feeTerms), d.feeTerms.feeExmptRsn].filter(Boolean).join(' · ')
        : feeText(d.feeTerms),
    ],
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
        ] as [string, ReactNode][])
      : []),
    ...(d.feeTerms?.feeYn === 'Y' && d.feeTerms.payTermNote
      ? ([
          [
            bc('paymentNote'),
            <div key="note" className={parts.pre}>
              {d.feeTerms.payTermNote}
            </div>,
          ],
        ] as [string, ReactNode][])
      : []),
  ];

  const terminationDocNo =
    d.termination?.terminationDocNo || (d.ctrDocNum ? `${d.ctrDocNum}-TL` : '-');
  const rows: [string, ReactNode][] = termination
    ? [
        [bc('contractNo'), d.srvcCtrtNo || '-'],
        [bc('termination.documentNo'), terminationDocNo],
        ...contractRows.filter(([label]) =>
          [
            cc('contractDate'),
            bc('counterparty'),
            cc('subjectAndScope'),
            cc('advisoryFeeArticle'),
          ].includes(label),
        ),
        [bc('termination.reason'), termination.reason],
        ...(termination.discontinuation
          ? ([[bc('discontinue.reason'), termination.discontinuation]] as [string, ReactNode][])
          : []),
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
