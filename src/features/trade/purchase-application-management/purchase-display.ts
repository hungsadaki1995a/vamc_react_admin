import type {
  ApplicationTarget,
  SaveTradeApplicationRequest,
  TradeApplicationDetail,
} from '@/api/trade/trade-api';
import { text } from '../_shared/application-display';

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
