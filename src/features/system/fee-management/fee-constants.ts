import i18n from '@/lib/i18n';
import { LEGACY_FEE_CATEGORY } from '@/api/system/fee-api';
import type { Fee, FeeCategory, FeeCurrency, FeeMethod } from '@/api/system/fee-api';

// Labels and formatting of Fee Management (v0.8 wording).

export const getFeeCategoryLabels = (): Record<FeeCategory, string> => ({
  ANFE: i18n.t('system.membershipFee'),
  PMDT: i18n.t('system.purchaseBrokerage'),
  DMDT: i18n.t('system.saleBrokerage'),
  CNSLT: i18n.t('system.consulting'),
});

export const getFeeMethodLabels = (): Record<FeeMethod, string> => ({
  FXAMT: i18n.t('system.fixed'),
  TRF: i18n.t('system.rate'),
});

export const getFeeMethodOptions = () =>
  (Object.keys(getFeeMethodLabels()) as FeeMethod[]).map((value) => ({
    value,
    label: getFeeMethodLabels()[value],
  }));

export const FEE_CURRENCY_OPTIONS: { value: FeeCurrency; label: string }[] = [
  { value: 'VND', label: 'VND' },
  { value: 'USD', label: 'USD' },
];

export const isLegacyFee = (category?: string) => category === LEGACY_FEE_CATEGORY;

/** Type label; a legacy `MDT` row keeps the server name. */
export function feeCategoryLabel(fee: Pick<Fee, 'category' | 'categoryNm'>): string {
  const label = getFeeCategoryLabels()[fee.category as FeeCategory];
  if (label) return label;
  const name = fee.categoryNm || fee.category;
  return isLegacyFee(fee.category) ? i18n.t('system.legacyFee', { name }) : name;
}

/** Design number format: `.` thousands, `,` decimals (e.g. 2.000.000); `-` when empty. */
export function formatFeeNumber(value?: number | null): string {
  if (value === undefined || value === null) return '-';
  return Number(value).toLocaleString('de-DE', { maximumFractionDigits: 2 });
}

/** Fee column: amount for Fixed, % for Rate. */
export function feeValueText(fee: Pick<Fee, 'method' | 'fee' | 'rate'>): string {
  if (fee.method === 'TRF')
    return fee.rate === undefined || fee.rate === null ? '-' : `${formatFeeNumber(fee.rate)}%`;
  return formatFeeNumber(fee.fee);
}

/** InputNumber display in the design format (20.000.000). */
export const amountFormatter = (value?: number | string) => {
  if (value === undefined || value === '') return '';
  const [int, dec] = `${value}`.split('.');
  const grouped = int.replace(/\B(?=(\d{3})+(?!\d))/g, '.');
  return dec === undefined ? grouped : `${grouped},${dec}`;
};
export const amountParser = (value?: string) =>
  Number((value ?? '').replace(/\./g, '').replace(',', '.'));
