import type { BadgeTone } from '@/components/common/sys-ui/SysListUi';
import type { LinkChange, NplMappingCollateral, NplMappingSearch } from '@/api/npl/npl-api';
import { ALL } from '@/config/sys-constants';
import { formatMoney } from '../npl-management/npl-utils';

export const MAPPING_TITLE = 'NPL-Collateral Mapping';

/** Limit of one NPL (server). */
export const LINK_MAX = 200;
/** Longest keyword the server takes. */
export const KEYWORD_MAX = 100;

export interface MappingFilter {
  searchType: NplMappingSearch['searchType'];
  keyword: string;
  linkedYn: string;
}

export const INITIAL_FILTER: MappingFilter = {
  searchType: 'LOAN_CTRT_NO',
  keyword: '',
  linkedYn: ALL,
};

export const toMappingSearch = ({
  searchType,
  keyword,
  linkedYn,
}: MappingFilter): NplMappingSearch => ({
  searchType,
  keyword: keyword.trim(),
  linkedYn,
});

export const LINK_CHANGE: Record<LinkChange, { label: string; tone: BadgeTone }> = {
  ALLOWED: { label: 'Allowed', tone: 'gray' },
  LOT: { label: 'Not Allowed (LOT)', tone: 'red' },
  BROKERAGE: { label: 'Not Allowed (In Transaction)', tone: 'red' },
};

const MILLION = 1_000_000;

/** The column is in VND million; preserve precision for small non-zero VND amounts. */
export function appraisedValue({ rcntCltrWrthAmt: value, crncCd }: NplMappingCollateral): string {
  if (value == null) return '-';
  if (crncCd && crncCd !== 'VND') return `${formatMoney(value, crncCd)} ${crncCd}`;
  const maxDigits = Math.abs(value) > 0 && Math.abs(value) < 10_000 ? 6 : 2;
  return (value / MILLION).toLocaleString('vi-VN', { maximumFractionDigits: maxDigits });
}

/** Older collateral assets have no Credit Collateral Code: their asset code identifies them. */
export const collateralCode = (row: NplMappingCollateral) => row.crdCltCd || row.cltrAstCd;
export const collateralType = (row: NplMappingCollateral) => row.cltrAstTypeNm || row.cltrAstTypeCd;
