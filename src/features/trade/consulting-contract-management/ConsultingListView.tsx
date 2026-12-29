import { storedTermination } from '../_shared/sale-contract-display';
import { useBrokerageMember } from '../_shared/use-brokerage-contracts';
import { useTradeApplication } from '../_shared/use-trade-applications';
import ConsultingContractView from './ConsultingContractView';
import { useConsultingContract } from './use-consulting-contracts';

/** View Contract from the contract icon of the list, or its termination record (Approval Management). */
export default function ConsultingListView({
  id,
  termination,
  onClose,
}: {
  id: string;
  termination?: boolean;
  onClose: () => void;
}) {
  const detail = useConsultingContract(id).data;
  const member = useBrokerageMember('consulting', id);
  const application = useTradeApplication('consulting', detail?.srvcAplyId ?? null);
  // The sheet names the counterparty and the target: wait for both.
  if (!detail || member.isFetching || application.isFetching) return null;
  return (
    <ConsultingContractView
      detail={detail}
      member={member.data ?? undefined}
      application={application.data ?? undefined}
      termination={termination ? storedTermination(detail) : undefined}
      onClose={onClose}
    />
  );
}
