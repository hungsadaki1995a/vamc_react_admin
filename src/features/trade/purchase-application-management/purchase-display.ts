import type {
  ApplicationTarget,
  SaveTradeApplicationRequest,
  TradeApplicationDetail,
} from '@/api/trade/trade-api';
import { formatMoney } from '@/features/npl/npl-management/npl-utils';
import { targetText, text } from '../_shared/application-display';

// Texts and values only Debt Purchase Brokerage Application shows; the rest is in `_shared/application-display`.

export const purchase = (key: string, options?: Record<string, unknown>) =>
  text(`trade.purchaseApplication.${key}`, options);

export type Currency = 'VND' | 'USD';

/** Countries with a translated name; another nationality shows its code. */
const COUNTRIES = ['VNM', 'KOR', 'JPN', 'SGP', 'USA', 'CHN'];

export const nationalityText = (code?: string | null) => {
  if (!code) return '-';
  return COUNTRIES.includes(code) ? purchase(`countries.${code}`) : code;
};

/** "1 NPL, 1 collateral" / "3 NPLs, 2 collateral items" of the Linked NPLs heading. */
export const linkedSummary = (npls: number, collaterals: number) =>
  [
    targetText(npls === 1 ? 'countNpl' : 'countNpls', { count: npls }),
    collaterals > 0 &&
      (collaterals === 1
        ? targetText('countCollateral', { count: collaterals })
        : purchase('targets.countCollaterals', { count: collaterals })),
  ]
    .filter(Boolean)
    .join(', ');

/** Typed amount shown with separators, keeping a decimal part still being typed. */
export function typedMoneyText(typed: string, currency: Currency): string {
  if (typed === '') return '';
  if (currency === 'VND') return formatMoney(typed, 'VND');
  const [whole, decimals] = typed.split('.');
  return `${Number(whole).toLocaleString('en-US')}${decimals === undefined ? '' : `.${decimals}`}`;
}

/** The listing a save links: one NPL or one LOT, never both. */
export const targetBody = (
  target: ApplicationTarget,
): Pick<SaveTradeApplicationRequest, 'bndCd' | 'bndLotId'> =>
  target.trgtTypeCd === 'LOT' ? { bndLotId: target.bndLotId } : { bndCd: target.bndCd };

export const isLotApplication = (detail: TradeApplicationDetail) =>
  !!detail.lot || detail.bndLotYn === 'Y';

/** A picked listing that is the one already linked changes nothing. */
export function isLinkedTarget(detail: TradeApplicationDetail, target: ApplicationTarget) {
  if (target.trgtTypeCd === 'LOT')
    return !!target.bndLotId && target.bndLotId === (detail.lot?.bndLotId ?? detail.bndLotId);
  return (
    !isLotApplication(detail) &&
    !!target.bndCd &&
    target.bndCd === (detail.bndCd ?? detail.npls?.[0]?.bndCd)
  );
}
