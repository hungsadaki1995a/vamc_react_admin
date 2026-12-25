import { useState } from 'react';
import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import StatusBadge from '@/components/common/badge/StatusBadge';
import type { ConsultingTarget, TradeApplicationDetail } from '@/api/trade/trade-api';
import type { TradeCollateral, TradeNpl } from '@/api/trade/trade-api';
import { useCommonCodes } from '@/hooks/use-common-codes';
import CollateralDetailModal from '@/features/npl/collateral-asset-management/CollateralDetailModal';
import DebtorDetailModal from '@/features/npl/debtor-management/DebtorDetailModal';
import NplDetailModal from '@/features/npl/npl-management/NplDetailModal';
import { common, consulting, moneyText } from './consulting-display';
import { useLinkedLot, useLinkedNpl } from './use-consulting';
import styles from './consulting.module.scss';

// Target NPLs/Collateral of a consulting application: LOT header, its NPL cards and their collaterals.

const detail = (key: string, options?: Record<string, unknown>) =>
  common(`detail.details.${key}`, options);

function listing(npl: TradeNpl) {
  const code = npl.expsrSttsCd ? npl.expsrSttsCd === 'ON' : npl.expsrYn && npl.expsrYn === 'Y';
  if (!npl.expsrSttsCd && !npl.expsrYn) return '';
  return detail(code ? 'listed' : 'notListed');
}

type Record_ = 'npl' | 'collateral' | 'debtor';

/** A code or name opening its details on top of the popup; plain text when the key is missing or masked. */
function RecordLink({
  kind,
  id,
  className,
  children,
}: {
  kind: Record_;
  id?: string;
  className?: string;
  children: ReactNode;
}) {
  const [open, setOpen] = useState(false);
  if (!id || id.includes('*')) return <span className={className}>{children}</span>;
  const props = { canWrite: false, onEdit: () => {}, onClose: () => setOpen(false) };
  return (
    <>
      <button
        type="button"
        className={`${styles.link} ${className ?? ''}`}
        onClick={() => setOpen(true)}
      >
        {children}
      </button>
      {open && kind === 'npl' && <NplDetailModal {...props} bndCd={id} findRow={() => undefined} />}
      {open && kind === 'collateral' && <CollateralDetailModal {...props} cltrAstCd={id} />}
      {open && kind === 'debtor' && <DebtorDetailModal {...props} dbtrCd={id} />}
    </>
  );
}

function Collaterals({ items }: { items: TradeCollateral[] }) {
  const categories = useCommonCodes('CLTR_AST_LCLSF_CD');
  const types = useCommonCodes('CLTR_AST_TYPE_CD');
  const legal = useCommonCodes('CLTR_AST_LGL_STTS_CD');
  const label = (options: { value: string; label: string }[], code?: string) =>
    options.find((o) => o.value === code)?.label || code;

  return (
    <div className={styles.collaterals}>
      <span className={styles.sub}>
        {consulting(`targets.${items.length === 1 ? 'collateral' : 'collaterals'}`, {
          count: items.length,
        })}
      </span>
      {items.map((item, index) => (
        <div className={styles.collateral} key={item.cltrAstCd ?? index}>
          <span>
            <RecordLink kind="collateral" id={item.cltrAstCd}>
              {[item.cltrAstCd, item.cltrAstNm].filter(Boolean).join(' ')}
            </RecordLink>
          </span>
          <span>
            {[label(categories, item.cltrAstLclsfCd), label(types, item.cltrAstTypeCd)]
              .filter(Boolean)
              .join(' > ') || '-'}
          </span>
          <span>
            <span className={styles.sub}>{detail('latestAppraisedValue')}</span>{' '}
            {moneyText(item.rcntCltrWrthAmt, item.crncCd)}
          </span>
          <span>
            <span className={styles.sub}>{detail('legalStatus')}</span>{' '}
            {item.cltrAstLglSttsEtcCn || label(legal, item.cltrAstLglSttsCd) || '-'}
          </span>
        </div>
      ))}
    </div>
  );
}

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
          <RecordLink kind="debtor" id={(row as { dbtrCd?: string }).dbtrCd}>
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
};

export function ConsultingTargets({
  lot,
  npls = [],
  collaterals = [],
  actions,
  lookup = false,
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
        <span>{detail('linkedNpls', { summary })}</span>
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
  target: ConsultingTarget;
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
