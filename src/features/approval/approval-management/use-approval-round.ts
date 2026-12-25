import type { TradeAppKind, TradeContractKind } from '@/api/trade/trade-api';
import { useTradeApplication } from '@/features/trade/_shared/use-trade-applications';
import { useContractApprovalHistories } from '@/features/trade/_shared/use-trade-contract-actions';
import type { ApprovalListItem } from './use-approval-list';

const CONTRACT_PATHS: Record<TradeAppKind, TradeContractKind> = {
  sale: 'sale-brokerage-contracts',
  purchase: 'purchase-brokerage-contracts',
  consulting: 'consulting-contracts',
};

/**
 * Approval Round (1 + the rejections before this request) and the last rejection reason. Known for applications
 * and contract documents only.
 * TODO(schema): member, NPL, collateral and auction approvals keep no history to count from.
 */
export function useApprovalRound({ item, business, document }: ApprovalListItem): {
  round?: number;
  previousReason?: string;
} {
  const trade = business === 'sale' || business === 'purchase' || business === 'consulting';
  const kind: TradeAppKind = trade ? business : 'sale';
  const receipt = document === 'applicationReceipt';
  const { data: application } = useTradeApplication(
    kind,
    receipt ? (item.srvcAplyId ?? null) : null,
  );
  const { data: histories } = useContractApprovalHistories(
    CONTRACT_PATHS[kind],
    trade && !receipt ? (item.srvcCtrtCd ?? null) : null,
  );

  if (receipt) {
    if (application?.atrzHstryId !== item.atrzHstryId) return {};
    const round = application.atrzRound;
    return { round, previousReason: round && round > 1 ? application.rjctRsnCn : undefined };
  }

  const sessions = (histories ?? [])
    .filter((history) => history.atrzProcCd === item.atrzProcCd)
    .sort((a, b) => (a.requestedAt ?? '').localeCompare(b.requestedAt ?? ''));
  const current = sessions.findIndex((history) => history.atrzHstryId === item.atrzHstryId);
  if (current < 0) return {};

  let first = current;
  while (first > 0 && sessions[first - 1].atrzSttsCd === 'REJECTED') first--;
  return {
    round: current - first + 1,
    previousReason: first < current ? sessions[current - 1].comment : undefined,
  };
}
