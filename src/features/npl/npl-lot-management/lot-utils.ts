import type { NplLotNpl, NplLotSearch } from '@/api/npl/npl-api';
import { formatMoney } from '../npl-management/npl-utils';

export const LOT_TITLE = 'NPL LOT Change Management';

/** Limit of one LOT (server). */
export const LOT_NPL_MAX = 500;

// ── Search ───────────────────────────────────────────────────────────────────

export interface LotFilter {
  searchBy: 'bndLotNo' | 'bndLotNm';
  keyword: string;
}

export const INITIAL_FILTER: LotFilter = { searchBy: 'bndLotNo', keyword: '' };
/** Longest keyword the server takes. */
export const LOT_KEYWORD_MAX: Record<LotFilter['searchBy'], number> = {
  bndLotNo: 20,
  bndLotNm: 200,
};

export function toLotSearch({ searchBy, keyword }: LotFilter): NplLotSearch {
  const value = keyword.trim();
  return value ? { [searchBy]: value } : {};
}

// ── Component NPLs ───────────────────────────────────────────────────────────

/** Currency a LOT is bound to, undefined while it has no NPLs. */
export const lotCurrency = (npls: NplLotNpl[]): string | undefined =>
  npls.find((npl) => npl.crncCd)?.crncCd;

/** Total outstanding principal: one currency for a LOT, several only on old mixed LOTs. */
export function principalTotal(npls: NplLotNpl[]): string {
  const totals = new Map<string, number>();
  npls.forEach(({ crncCd, prnBlnc }) => {
    const currency = crncCd || 'VND';
    totals.set(currency, (totals.get(currency) ?? 0) + (prnBlnc ?? 0));
  });
  return (
    [...totals]
      .map(([currency, total]) => `${formatMoney(total, currency)} ${currency}`)
      .join(' / ') || '-'
  );
}
