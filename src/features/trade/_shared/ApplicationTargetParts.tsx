import { useState } from 'react';
import type { ReactNode } from 'react';
import type { TradeCollateral } from '@/api/trade/trade-api';
import { useCommonCodes } from '@/hooks/use-common-codes';
import CollateralDetailModal from '@/features/npl/collateral-asset-management/CollateralDetailModal';
import DebtorDetailModal from '@/features/npl/debtor-management/DebtorDetailModal';
import NplDetailModal from '@/features/npl/npl-management/NplDetailModal';
import { formatMoney } from '@/features/npl/npl-management/npl-utils';
import { consulting, moneyText, targetText } from './application-display';
import styles from './application-parts.module.scss';

// Parts of Target NPLs/Collateral that every application shows the same way.

/** A code or name opening its details on top of the popup; plain text when the key is missing or masked. */
export function RecordLink({
  kind,
  id,
  className,
  children,
}: {
  kind: 'npl' | 'collateral' | 'debtor';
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

/**
 * The grey box under an NPL: number of collaterals, then one row each. `heading` replaces the number; `plain`
 * shows the amounts without their currency.
 */
export function Collaterals({
  items,
  heading,
  plain,
}: {
  items: TradeCollateral[];
  heading?: string;
  plain?: boolean;
}) {
  const categories = useCommonCodes('CLTR_AST_LCLSF_CD');
  const types = useCommonCodes('CLTR_AST_TYPE_CD');
  const legal = useCommonCodes('CLTR_AST_LGL_STTS_CD');
  const label = (options: { value: string; label: string }[], code?: string) =>
    options.find((o) => o.value === code)?.label || code;

  return (
    <div className={styles.collaterals}>
      <span className={styles.sub}>
        {heading ??
          consulting(`targets.${items.length === 1 ? 'collateral' : 'collaterals'}`, {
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
            <span className={styles.sub}>{targetText('latestAppraisedValue')}</span>{' '}
            {plain
              ? formatMoney(item.rcntCltrWrthAmt, item.crncCd)
              : moneyText(item.rcntCltrWrthAmt, item.crncCd)}
          </span>
          <span>
            <span className={styles.sub}>{targetText('legalStatus')}</span>{' '}
            {item.cltrAstLglSttsEtcCn || label(legal, item.cltrAstLglSttsCd) || '-'}
          </span>
        </div>
      ))}
    </div>
  );
}
