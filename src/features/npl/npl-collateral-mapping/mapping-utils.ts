import type { BadgeTone } from '@/components/common/sys-ui/SysListUi';
import type { LinkChange, NplMappingCollateral, NplMappingSearch } from '@/api/npl/npl-api';
import { ALL } from '@/config/sys-constants';
import { collateralTypeText } from '../_shared/collateral-type';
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
  BROKERAGE: { label: 'Not Allowed (Brokerage)', tone: 'red' },
};

const MILLION = 1_000_000;

/** The column is in VND million; a value in another currency is shown in full with its currency. */
export function appraisedValue({ rcntCltrWrthAmt: value, crncCd }: NplMappingCollateral): string {
  if (value == null) return '-';
  if (crncCd && crncCd !== 'VND') return `${formatMoney(value, crncCd)} ${crncCd}`;
  return (value / MILLION).toLocaleString('vi-VN', { maximumFractionDigits: 2 });
}

/** Older collateral assets have no Credit Collateral Code: their asset code identifies them. */
export const collateralCode = (row: NplMappingCollateral) => row.crdCltCd || row.cltrAstCd;
/** Category > Type. */
export const collateralType = (row: NplMappingCollateral) =>
  collateralTypeText(row.cltrAstLclsfNm, row.cltrAstTypeNm || row.cltrAstTypeCd);
