import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import StatusBadge from '@/components/common/badge/StatusBadge';
import type { ApplicationTarget, TradeApplicationDetail, TradeNpl } from '@/api/trade/trade-api';
import { Collaterals, RecordLink } from './ApplicationTargetParts';
import {
  consulting,
  listingText as listing,
  moneyText,
  targetText as detail,
} from './application-display';
import { useLinkedLot, useLinkedNpl } from './use-application-details';
import styles from './application-parts.module.scss';

// Target NPLs/Collateral of a consulting application or contract: LOT header, its NPL cards and their collaterals.

function NplCard({ row, lookup }: { row: TradeNpl; lookup: boolean }) {
  // A picked NPL carries no collaterals yet: read them from the NPL.
  const { data, isLoading } = useLinkedNpl(lookup ? row.bndCd : undefined);
  const npl = lookup ? { ...row, ...data } : row;
  const items = npl.collaterals ?? [];
  const debtor = row.dbtrNm || (lookup ? data?.rprsDbtrCd : undefined);

  return (
    <div className={styles.card}>
      <div className={styles.line}>
        <RecordLink kind="npl" id={row.bndCd} className={styles.code}>
          {row.bndCd || '-'}
        </RecordLink>
        <span>{npl.bndNm || '-'}</span>
        {debtor && (
          <RecordLink kind="debtor" id={row.dbtrCd}>
            {debtor}
          </RecordLink>
        )}
        <span className={styles.amount}>
          <strong>{moneyText(npl.prnBlnc, npl.crncCd)}</strong>
          <span className={styles.sub}>{listing(npl)}</span>
        </span>
      </div>
      {items.length ? (
        <Collaterals items={items} />
      ) : (
        <div className={styles.unsecured}>
          {isLoading
            ? '…'
            : npl.cltrAstCnt
              ? consulting('targets.collaterals', { count: npl.cltrAstCnt })
              : detail('unsecured')}
        </div>
      )}
    </div>
  );
}

type Props = Pick<TradeApplicationDetail, 'lot' | 'npls' | 'collaterals'> & {
  /** Buttons beside the heading ([Link NPL]). */
  actions?: ReactNode;
  lookup?: boolean;
  /** Heading other than "Linked NPLs (…)"; gets the "1 LOT, 2 NPLs" counts. */
  title?: (summary: string) => string;
};

export function ConsultingTargets({
  lot,
  npls = [],
  collaterals = [],
  actions,
  lookup = false,
  title,
}: Props) {
  useTranslation();
  const count = lot?.nplCnt ?? npls.length;
  const summary = [
    lot && detail('countLot', { count: 1 }),
    detail(count === 1 ? 'countNpl' : 'countNpls', { count }),
  ]
    .filter(Boolean)
    .join(', ');
  const cards = npls.map((npl, index) => (
    <NplCard
      key={npl.bndCd || npl.cnsltTrgtNplId || index}
      row={npl}
      lookup={lookup && (!lot || npl.cltrAstCnt !== 0)}
    />
  ));
  const sameListing = npls.length > 0 && npls.every((npl) => listing(npl) === listing(npls[0]));

  return (
    <>
      <div className={styles.linkedHead}>
        <span>{title ? title(summary) : detail('linkedNpls', { summary })}</span>
        {actions}
      </div>
      {lot ? (
        <div className={styles.card}>
          <div className={styles.lotHead}>
            <StatusBadge color="blue">{detail('lot')}</StatusBadge>
            <span className={styles.code}>{lot.bndLotNo}</span>
            <span>{lot.bndLotNm}</span>
            <span className={styles.sub}>{detail('countNpls', { count })}</span>
            <span className={styles.amount}>
              <span className={styles.sub}>{detail('outstandingPrincipal')}</span>
              <strong>{moneyText(lot.prnBlncSum, lot.crncCd)}</strong>
              {sameListing && <span className={styles.sub}>{listing(npls[0])}</span>}
            </span>
          </div>
          <div className={styles.loans}>{cards}</div>
        </div>
      ) : (
        cards
      )}
      {!count && !collaterals.length && (
        <div className={styles.empty}>{detail('noLinkedNpls')}</div>
      )}
      {!!collaterals.length && (
        <div className={styles.card}>
          <div className={styles.line}>{consulting('detail.otherCollaterals')}</div>
          <Collaterals items={collaterals} />
        </div>
      )}
    </>
  );
}

/** The NPL or LOT just picked on Register. */
export function LinkedTarget({
  target,
  actions,
}: {
  target: ApplicationTarget;
  actions: ReactNode;
}) {
  const { lot, npls, isError } = useLinkedLot(
    target.trgtTypeCd === 'LOT' ? (target.bndLotId ?? '') : '',
  );
  if (target.trgtTypeCd === 'NPL')
    return (
      <ConsultingTargets npls={[{ ...target, bndNm: target.trgtNm }]} lookup actions={actions} />
    );
  if (!lot || !npls)
    return (
      <>
        <div className={styles.linkedHead}>
          <span>
            {target.trgtCd} {target.trgtNm}
          </span>
          {actions}
        </div>
        <div className={styles.empty}>{isError ? '-' : '…'}</div>
      </>
    );
  return <ConsultingTargets lot={lot} npls={npls} lookup actions={actions} />;
}
