import { useTranslation } from 'react-i18next';
import StatusBadge from '@/components/common/badge/StatusBadge';
import type { NplDetail } from '@/api/npl/npl-api';
import type { ApplicationTarget, TradeApplicationDetail, TradeNpl } from '@/api/trade/trade-api';
import { formatMoney, totalPrincipal } from '@/features/npl/npl-management/npl-utils';
import { Collaterals, RecordLink } from './ApplicationTargetParts';
import {
  consulting,
  linkedSummary,
  listingText,
  moneyText,
  targetText,
} from './application-display';
import { useLinkedLot, useLinkedNpl } from './use-application-details';
import form from './application-form.module.scss';
import styles from './application-parts.module.scss';

// Target NPLs/Collateral of a brokerage application (purchase Figma 5029:150022, LOT 5029:150864; sale details): the
// NPL card with its collaterals, inside a LOT card for a LOT.

/**
 * What the card shows of an NPL read from NPL Information (a listing picked with [Link NPL]), on top of what the
 * search row or the LOT already said: a value the NPL does not have keeps the earlier one.
 */
function withNpl(row: TradeNpl, npl: NplDetail | null | undefined): TradeNpl {
  if (!npl) return row;
  const read: TradeNpl = {
    bndNm: npl.bndNm,
    dbtrCd: npl.debtors?.[0]?.dbtrCd ?? npl.rprsDbtrCd,
    crdtrBrnchNm: npl.creditors?.[0]?.fnstBrnchNm ?? npl.creditors?.[0]?.fnstNm,
    crncCd: npl.crncCd,
    prnBlnc: npl.prnBlnc ?? totalPrincipal(npl),
    ovdIntAmt: npl.ovdIntAmt,
    expsrYn: npl.expsrYn,
    cltrAstCnt: npl.collaterals?.length ?? npl.cltrAstCnt,
    collaterals: npl.collaterals,
  };
  const known = Object.entries(read).filter(([, value]) => value != null);
  return { ...row, ...(Object.fromEntries(known) as TradeNpl) };
}

const collateralCount = (npl: TradeNpl) => npl.collaterals?.length ?? npl.cltrAstCnt ?? 0;

function NplCard({
  row,
  lookup,
  linkDebtor,
}: {
  row: TradeNpl;
  lookup: boolean;
  linkDebtor: boolean;
}) {
  // An NPL of a picked LOT carries only the number of its collaterals: the rest is read from the NPL.
  const { data, isLoading } = useLinkedNpl(lookup ? row.bndCd : undefined);
  const npl = withNpl(row, data);
  const items = npl.collaterals ?? [];
  const count = collateralCount(npl);
  const debtor = npl.dbtrNm || npl.dbtrCd;
  const listing = listingText(npl);

  return (
    <div className={styles.card}>
      <div className={styles.line}>
        <StatusBadge>{targetText('single')}</StatusBadge>
        <RecordLink kind="npl" id={npl.bndCd} className={styles.code}>
          {npl.bndCd || '-'}
        </RecordLink>
        <span>{npl.bndNm || '-'}</span>
        {debtor &&
          (linkDebtor ? (
            <RecordLink kind="debtor" id={npl.dbtrCd} className={styles.sub}>
              {debtor}
            </RecordLink>
          ) : (
            <span className={styles.sub}>{debtor}</span>
          ))}
        {npl.crdtrBrnchNm && <span className={styles.sub}>{npl.crdtrBrnchNm}</span>}
        <span className={styles.amount}>
          <span>
            <span className={styles.sub}>{targetText('outstandingPrincipal')}</span>{' '}
            <strong>{formatMoney(npl.prnBlnc, npl.crncCd)}</strong>
          </span>
          <span>
            <span className={styles.sub}>{targetText('overdueInterest')}</span>{' '}
            {formatMoney(npl.ovdIntAmt, npl.crncCd)}
          </span>
          {listing && <span className={styles.sub}>{listing}</span>}
        </span>
      </div>
      <Collaterals
        plain
        items={items}
        heading={
          items.length
            ? undefined
            : isLoading
              ? '…'
              : count
                ? consulting(`targets.${count === 1 ? 'collateral' : 'collaterals'}`, { count })
                : targetText('unsecured')
        }
      />
    </div>
  );
}

/** Linked NPLs: the heading with its numbers, then the NPL card, the LOT card, or "No linked NPLs.". */
export function LinkedTargets({
  lot,
  npls = [],
  lookup = false,
  linkDebtor = false,
}: Pick<TradeApplicationDetail, 'lot' | 'npls'> & {
  /** NPLs of a LOT picked with [Link NPL]: each card reads its own collaterals. */
  lookup?: boolean;
  /** Details: the debtor opens Debtor Details. */
  linkDebtor?: boolean;
}) {
  useTranslation();
  const count = lot?.nplCnt ?? npls.length;
  const collaterals = npls.reduce((sum, npl) => sum + collateralCount(npl), 0);
  const cards = npls.map((npl, index) => (
    <NplCard
      key={npl.bndCd || index}
      row={npl}
      lookup={lookup && npl.cltrAstCnt !== 0}
      linkDebtor={linkDebtor}
    />
  ));
  const listing = npls.length > 0 ? listingText(npls[0]) : '';
  const sameListing = npls.every((npl) => listingText(npl) === listing);

  return (
    <>
      <div className={form.linkedTitle}>
        {targetText('linkedNpls', { summary: linkedSummary(count, collaterals) })}
      </div>
      {lot ? (
        <div className={styles.card}>
          <div className={styles.lotHead}>
            <StatusBadge color="blue">{targetText('lot')}</StatusBadge>
            {/* NPL Details of one of its NPLs shows the whole LOT. */}
            <RecordLink kind="npl" id={npls[0]?.bndCd} className={styles.code}>
              {lot.bndLotNo || lot.bndLotId || '-'}
            </RecordLink>
            <span>{lot.bndLotNm}</span>
            <span className={styles.sub}>
              {targetText(count === 1 ? 'countNpl' : 'countNpls', { count })}
            </span>
            <span className={styles.amount}>
              <span>
                <span className={styles.sub}>{targetText('outstandingPrincipal')}</span>{' '}
                <strong>{moneyText(lot.prnBlncSum, lot.crncCd)}</strong>
              </span>
              {sameListing && listing && <span className={styles.sub}>{listing}</span>}
            </span>
          </div>
          <div className={styles.loans}>{cards}</div>
        </div>
      ) : count ? (
        cards
      ) : (
        <div className={styles.empty}>{targetText('noLinkedNpls')}</div>
      )}
    </>
  );
}

/** The NPL or LOT just picked with [Link NPL], read from NPL Information. */
export function PickedTarget({ target }: { target: ApplicationTarget }) {
  const isLot = target.trgtTypeCd === 'LOT';
  const { lot, npls, isError } = useLinkedLot(isLot ? (target.bndLotId ?? '') : '');
  const npl = useLinkedNpl(isLot ? undefined : target.bndCd);

  if (isLot ? !lot || !npls : npl.isLoading)
    return (
      <>
        <div className={form.linkedTitle}>
          {target.trgtCd} {target.trgtNm}
        </div>
        <div className={styles.empty}>{isError ? '-' : '…'}</div>
      </>
    );
  if (!isLot || !lot || !npls) {
    // What the search row says, completed by the NPL itself when it could be read.
    const picked: TradeNpl = {
      bndCd: target.bndCd,
      bndNm: target.trgtNm,
      dbtrCd: target.dbtrCd,
      dbtrNm: target.dbtrNm,
      crncCd: target.crncCd,
      prnBlnc: target.prnBlnc,
    };
    return <LinkedTargets npls={[withNpl(picked, npl.data)]} />;
  }
  return (
    <LinkedTargets
      lot={lot}
      npls={npls.map((row) => ({ ...row, dbtrCd: row.rprsDbtrCd }))}
      lookup
    />
  );
}
