import type { BrokerageKind } from '@/api/trade/brokerage-contract-api';
import BrokerageContractView from './BrokerageContractView';
import { storedTermination } from './sale-contract-display';
import { useBrokerageContract, useBrokerageMember } from './use-brokerage-contracts';

/** View Contract from the contract icon of the list, or its termination record (Approval Management). */
export default function BrokerageListView({
  kind,
  id,
  termination,
  onClose,
}: {
  kind: BrokerageKind;
  id: string;
  termination?: boolean;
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
      termination={termination ? storedTermination(detail, kind === 'sale') : undefined}
      onClose={onClose}
    />
  );
}
