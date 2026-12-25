import NplDetailModal from '@/features/npl/npl-management/NplDetailModal';
import CollateralDetailModal from '@/features/npl/collateral-asset-management/CollateralDetailModal';
import { useState, type ReactNode } from 'react';
import { getNpl, getNplLot, getNplLotNpls } from '@/api/npl/npl-api';
import type { TradeApplicationDetail, TradeNpl, TradeCollateral } from '@/api/trade/trade-api';
import { useApiQuery } from '@/hooks/use-api-query';
import { useCommonCodes } from '@/hooks/use-common-codes';
import { formatAmount } from '@/utils/system-utils';
import StatusBadge from '@/components/common/badge/StatusBadge';
import type { ConsultingTarget } from '@/api/trade/trade-api';
import s from './targets.module.scss';

const money = (value?: number, currency?: string) =>
  value == null ? '-' : [formatAmount(value), currency].filter(Boolean).join(' ');
function listing(n: TradeNpl) {
  if (n.expsrSttsCd) return n.expsrSttsCd === 'ON' ? 'Listed' : 'Not Listed';
  return n.expsrYn ? (n.expsrYn === 'Y' ? 'Listed' : 'Not Listed') : '-';
}
function DetailLink({
  code,
  asset = false,
  children,
}: {
  code?: string;
  asset?: boolean;
  children: ReactNode;
}) {
  const [open, setOpen] = useState(false);
  if (!code) return <strong>{children}</strong>;
  const props = { canWrite: false, onEdit: () => {}, onClose: () => setOpen(false) };
  return (
    <>
      <button type="button" className={s.link} onClick={() => setOpen(true)}>
        {children}
      </button>
      {open &&
        (asset ? (
          <CollateralDetailModal {...props} cltrAstCd={code} />
        ) : (
          <NplDetailModal {...props} bndCd={code} findRow={() => undefined} />
        ))}
    </>
  );
}
function Collaterals({ items }: { items: TradeCollateral[] }) {
  const categories = useCommonCodes('CLTR_AST_LCLSF_CD');
  const types = useCommonCodes('CLTR_AST_TYPE_CD');
  const legal = useCommonCodes('CLTR_AST_LGL_STTS_CD');
  return (
    <div className={s.assets}>
      {items.length} {items.length === 1 ? 'Collateral' : 'Collaterals'}
      {items.map((c, i) => (
        <div className={s.asset} key={c.cltrAstCd ?? i}>
          <DetailLink asset code={c.cltrAstCd}>
            {c.cltrAstCd} {c.cltrAstNm}
          </DetailLink>
          <span>
            {[
              categories.find((o) => o.value === c.cltrAstLclsfCd)?.label || c.cltrAstLclsfCd,
              types.find((o) => o.value === c.cltrAstTypeCd)?.label || c.cltrAstTypeCd,
            ]
              .filter(Boolean)
              .join(' > ') || '-'}
          </span>
          <span>
            <small>Latest Appraised Value</small> {money(c.rcntCltrWrthAmt, c.crncCd)}
          </span>
          <span>
            <small>Legal Status</small>{' '}
            {c.cltrAstLglSttsEtcCn ||
              legal.find((o) => o.value === c.cltrAstLglSttsCd)?.label ||
              c.cltrAstLglSttsCd ||
              '-'}
          </span>
        </div>
      ))}
    </div>
  );
}
function Loan({ row, lookup }: { row: TradeNpl; lookup: boolean }) {
  const code = row.bndCd;
  const { data, isLoading } = useApiQuery(['consulting', 'linked-npl', code], () => getNpl(code!), {
    enabled: lookup && !!code,
  });
  const loan = lookup ? { ...row, ...data } : row;
  const assets = loan.collaterals ?? [];
  return (
    <div className={s.loan}>
      <div className={s.line}>
        <DetailLink code={code}>{code || row.cnsltTrgtNplId || '-'}</DetailLink>
        {loan.bndNm}
        {loan.cltrAstCnt != null && <small>{loan.cltrAstCnt} Collaterals</small>}
        <small>{row.dbtrNm || (lookup && data?.rprsDbtrCd)}</small>
        <span className={s.balance}>{money(loan.prnBlnc, loan.crncCd)}</span>
        <small>{listing(loan)}</small>
      </div>
      {assets.length ? (
        <Collaterals items={assets} />
      ) : (
        <small>
          {isLoading
            ? 'Loading…'
            : loan.cltrAstCnt
              ? loan.cltrAstCnt + ' Collaterals'
              : loan.cltrAstCnt === 0 || loan.collaterals
                ? 'Unsecured'
                : '-'}
        </small>
      )}
    </div>
  );
}
type Props = Pick<TradeApplicationDetail, 'lot' | 'npls' | 'collaterals'> & {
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
  const count = lot?.nplCnt ?? npls.length;
  return (
    <div className={s.targets}>
      <div className={s.bar}>
        Linked NPLs ({lot ? '1 LOT, ' : ''}
        {count} {count === 1 ? 'NPL' : 'NPLs'}){actions}
      </div>
      <div className={s.panel}>
        {lot && (
          <div className={s.line}>
            <StatusBadge color="blue">LOT</StatusBadge>
            <strong>{lot.bndLotNo}</strong>
            {lot.bndLotNm}
            <small>{count} NPLs</small>
            <span className={s.balance}>
              <small>Outstanding Principal Balance</small> {money(lot.prnBlncSum, lot.crncCd)}
            </span>
            {!!npls.length && npls.every((n) => listing(n) === listing(npls[0])) && (
              <small>{listing(npls[0])}</small>
            )}
          </div>
        )}
        <div className={s.loans}>
          {!count && <small>No linked NPLs.</small>}
          {npls.map((n, i) => (
            <Loan
              row={n}
              key={n.bndCd || n.cnsltTrgtNplId || i}
              lookup={lookup && (!lot || n.cltrAstCnt !== 0)}
            />
          ))}
          {!!collaterals.length && <Collaterals items={collaterals} />}
        </div>
      </div>
    </div>
  );
}
export function LinkedTarget({
  target,
  actions,
}: {
  target: ConsultingTarget;
  actions: ReactNode;
}) {
  const id = target.bndLotId || '';
  const lot = useApiQuery(['consulting', 'linked-lot', id], () => getNplLot(id), { enabled: !!id });
  const loans = useApiQuery(['consulting', 'lot-npls', id], () => getNplLotNpls(id), {
    enabled: !!id,
  });
  if (target.trgtTypeCd === 'NPL')
    return (
      <ConsultingTargets npls={[{ ...target, bndNm: target.trgtNm }]} lookup actions={actions} />
    );
  if (!lot.data || !loans.data)
    return (
      <div className={s.bar}>
        {target.trgtCd} {target.trgtNm}{' '}
        {lot.isError || loans.isError ? 'Details unavailable' : 'Loading…'}
        {actions}
      </div>
    );
  return <ConsultingTargets lot={lot.data} npls={loans.data} lookup actions={actions} />;
}
