import type { ConsultingFee } from '@/api/trade/trade-api';
import { consulting, moneyText } from '../_shared/application-display';

// Texts only Consulting Application shows; the rest is in `_shared/application-display`.

export const typeText = (code?: string, name?: string) =>
  code === 'SALE' || code === 'PUR' ? consulting(`types.${code}`) : name || '-';

/** Fee item name without its leading number ("1. Package Consulting"). */
export const itemName = (name: string) => name.replace(/^\s*(?:\d+\s*[.)\-:]\s*|\d+\s+)/, '');

export function feeText(fee?: ConsultingFee) {
  if (!fee) return '-';
  if (fee.feeRt != null)
    return fee.feeMinAmt == null
      ? consulting('fee.rate', { rate: fee.feeRt })
      : consulting('fee.rateWithMinimum', {
          rate: fee.feeRt,
          amount: moneyText(fee.feeMinAmt, fee.feeMinAmtCrncCd || 'VND'),
        });
  return moneyText(fee.estmtdFeeAmt ?? fee.fxdFeeAmt, fee.fxdFeeCrncCd || fee.crncCd);
}
