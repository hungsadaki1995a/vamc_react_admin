import type { ReactNode } from 'react';
import type { CollateralTypeNode } from '@/api/npl/npl-api';
import type {
  BrokerageContract,
  BrokerageMember,
  FeeTerms,
} from '@/api/trade/brokerage-contract-api';
import type { TradeCollateral, TradeNpl } from '@/api/trade/trade-api';
import { childrenOf } from '@/features/npl/collateral-asset-management/collateral-utils';
import { codeLabel } from '@/lib/i18n/code-label';
import { moneyText } from './application-display';
import {
  bc,
  counterpartyName,
  isOrganization,
  memberAddress,
  periodRuleText,
  representativeOf,
} from './brokerage-contract-display';
import { feeSchedule, feeText } from './brokerage-contract-form';
import { anyDate } from './sale-contract-display';
import styles from './brokerage-contract.module.scss';

// The body of View Contract for a purchase brokerage contract, laid out as the Mẫu 16 form (design 5029:172563).
// Party B is the fixed VAMC branch. The server does not hold the scope of security or the notarization of the
// collateral contract: both print as "-".

const VAMC_TAX_CODE = '0106238852-002';

type Row = [label: string, value: ReactNode];

/** One value per line; "-" without any. */
const lines = (values: string[]) =>
  values.length ? values.map((value, index) => <div key={index}>{value}</div>) : '-';

export default function PurchaseContractSheet({
  detail: d,
  member,
  terms,
  documentNo,
  collateralTypes,
}: {
  detail: BrokerageContract;
  member?: BrokerageMember;
  terms?: FeeTerms | null;
  documentNo?: string;
  /** Names of the collateral types; the category is named until they are loaded. */
  collateralTypes: CollateralTypeNode[];
}) {
  const npls = d.npls ?? [];
  const currency = npls[0]?.crncCd || d.crncCd || 'VND';
  const total = (pick: (npl: TradeNpl) => number | undefined) => {
    const values = npls.map(pick).filter((value) => value != null);
    return values.length ? values.reduce((sum, value) => sum + value, 0) : null;
  };
  const principal = total((npl) => npl.prnBlnc);
  const interest = total((npl) => npl.ovdIntAmt);
  const claim = principal == null && interest == null ? null : (principal ?? 0) + (interest ?? 0);
  const borrowers = [...new Set(npls.map((npl) => npl.dbtrNm).filter(Boolean))].join(', ');

  const collateralText = (item: TradeCollateral) => {
    const type =
      childrenOf(collateralTypes, item.cltrAstLclsfCd).find(
        (node) => node.cd === item.cltrAstTypeCd,
      )?.nm ?? codeLabel('trade.collateralCategories', item.cltrAstLclsfCd, '');
    return [item.cltrCtrtNo && bc('sheet.collateralContractNo', { no: item.cltrCtrtNo }), type]
      .filter(Boolean)
      .join(', ');
  };
  const collaterals = npls
    .flatMap((npl) => npl.collaterals ?? [])
    .map(collateralText)
    .filter(Boolean);

  const identity = member?.identity;
  const issued = [identity?.uiiIssuInstNm, identity?.uiiIssuDt && anyDate(identity.uiiIssuDt)]
    .filter(Boolean)
    .join(', ');
  const client: Row[] = isOrganization(member)
    ? [
        [bc('sheet.name'), counterpartyName(d, member)],
        [bc('sheet.registrationNo'), member?.orgnzBrno || member?.corporate?.orgnzBrno || '-'],
        [bc('sheet.representative'), representativeOf(member) || '-'],
      ]
    : [
        [bc('sheet.fullName'), counterpartyName(d, member)],
        [
          bc('sheet.idCardNo'),
          identity?.uiiNo ? `${identity.uiiNo}${issued ? ` (${issued})` : ''}` : '-',
        ],
      ];

  const fee =
    terms?.feeYn === 'Y' && terms.feeUnfxYn !== 'Y' && terms.feeAmt != null
      ? `${moneyText(terms.feeAmt, terms.crncCd || 'VND')} (${bc(terms.vatInclYn === 'Y' ? 'fee.vatIncluded' : 'fee.vatExcluded')}, ${bc('sheet.fixed')})`
      : feeText(terms);
  const deadlines = feeSchedule(terms).rows.map(
    (row) =>
      `${bc(`sheet.payment.${row.key}`)}, ${row.timing.charAt(0).toLowerCase()}${row.timing.slice(1)}`,
  );

  const sections: [title: string, rows: Row[]][] = [
    [
      bc('sheet.information'),
      [
        [bc('contractNo'), d.srvcCtrtNo || '-'],
        [bc('documentNo'), documentNo || '-'],
        [bc('sheet.contractDate'), anyDate(d.ctrtCnclsDmy)],
      ],
    ],
    [
      bc('sheet.partyA'),
      [
        ...client,
        [bc('sheet.address'), memberAddress(member) || '-'],
        [bc('sheet.contact'), [member?.telno, member?.emlAddr].filter(Boolean).join(' / ') || '-'],
      ],
    ],
    [
      bc('sheet.partyB'),
      [
        [bc('sheet.institution'), bc('sheet.vamcName')],
        [bc('sheet.address'), bc('sheet.vamcAddress')],
        [bc('sheet.taxCode'), VAMC_TAX_CODE],
        [bc('sheet.representativePosition'), bc('sheet.vamcRepresentative')],
      ],
    ],
    [
      bc('sheet.subject'),
      [
        [bc('sheet.borrower'), borrowers || '-'],
        [bc('sheet.principal'), moneyText(principal, currency)],
        [bc('sheet.interest'), moneyText(interest, currency)],
        [bc('sheet.claim'), moneyText(claim, currency)],
        [bc('sheet.collateral'), lines(collaterals)],
        [bc('sheet.securityScope'), '-'],
        [bc('sheet.notarization'), '-'],
        [bc('sheet.offeredPrice'), moneyText(d.prpPrc, d.crncCd)],
      ],
    ],
    [
      bc('sheet.periodArticle'),
      [[bc('contractPeriod'), `${periodRuleText('purchase')} (${bc('sheet.periodSettled')})`]],
    ],
    [
      bc('sheet.feeArticle'),
      [
        [bc('brokerageFee'), fee],
        [bc('sheet.deadline'), lines(deadlines)],
        [bc('sheet.method'), terms?.feeYn === 'Y' ? bc('sheet.bankTransfer') : '-'],
      ],
    ],
    [bc('sheet.clauses'), [[bc('sheet.clauseNo'), bc('sheet.clauseText')]]],
  ];

  return (
    <>
      {sections.map(([title, rows]) => (
        <section key={title}>
          <h3>{title}</h3>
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
        </section>
      ))}
      <div className={styles.seals}>
        {(['partyASign', 'partyBSign'] as const).map((party) => (
          <span key={party}>
            <strong>{bc(`sheet.${party}`)}</strong>
            <i />
            {bc('sheet.seal')}
          </span>
        ))}
      </div>
    </>
  );
}
