import { formatAmount } from '@/utils/system-utils';
import type { ConsultingFee, TradeApplicationDetail } from '@/api/trade/trade-api';

export const memberTypes: Record<string, string> = {
  P: 'Individual',
  O: 'Organization',
  F: 'Foreigner',
};
export const itemName = (name: string) => name.replace(/^\s*(?:\d+\s*[.)\-:]\s*|\d+\s+)/, '');
export function feeText(f?: ConsultingFee) {
  if (!f) return '-';
  if (f.feeRt != null)
    return (
      f.feeRt +
      '%' +
      (f.feeMinAmt != null
        ? ' (minimum ' + formatAmount(f.feeMinAmt) + ' ' + (f.feeMinAmtCrncCd || '') + ')'
        : '')
    );
  const amount = f.estmtdFeeAmt ?? f.fxdFeeAmt;
  return amount == null ? '-' : formatAmount(amount) + ' ' + (f.fxdFeeCrncCd || f.crncCd || '');
}

export function approvalLabel(d: TradeApplicationDetail) {
  const stage = d.approvalStage;
  const status =
    stage === 'REJECTED'
      ? 'Rejected'
      : stage === 'IN_APPROVAL'
        ? 'In Approval'
        : stage === 'APPROVED'
          ? 'Approved'
          : '-';
  const n = d.atrzRound;
  if (status === '-' || !n) return status;
  const suffix =
    n % 100 >= 11 && n % 100 <= 13
      ? 'th'
      : (({ 1: 'st', 2: 'nd', 3: 'rd' } as Record<number, string>)[n % 10] ?? 'th');
  return status + ' (' + n + suffix + ')';
}
