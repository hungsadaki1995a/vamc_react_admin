import type { BrokerageKind } from '@/api/trade/brokerage-contract-api';
import BrokerageContractView from './BrokerageContractView';
import { useBrokerageContract, useBrokerageMember } from './use-brokerage-contracts';

/** View Contract from the contract icon of the list. */
export default function BrokerageListView({
  kind,
  id,
  onClose,
}: {
  kind: BrokerageKind;
  id: string;
  onClose: () => void;
}) {
  const detail = useBrokerageContract(kind, id).data;
  const member = useBrokerageMember(kind, id);
  // The sheet names the counterparty: wait for the member too.
  if (!detail || member.isFetching) return null;
  return (
    <BrokerageContractView
      kind={kind}
      detail={detail}
      member={member.data ?? undefined}
      terms={detail.feeTerms}
      documentNo={detail.ctrDocNum}
      onClose={onClose}
    />
  );
}
