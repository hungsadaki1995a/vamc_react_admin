import Popup from '@/components/common/popup/Popup';
import ApprovalRequestPopup from '@/features/approval/_shared/ApprovalRequestPopup';
import { useApiQuery } from '@/hooks/use-api-query';
import { useNotify } from '@/hooks/use-notify';
import { getConsultingApprovalInfo, tradeProcessCode } from '@/api/trade/trade-api';
import { useRequestTradeApplicationApproval } from '../_shared/use-trade-applications';

export default function ConsultingApproval({
  id,
  onClose,
  onSent,
}: {
  id: string;
  onClose: () => void;
  onSent: () => void;
}) {
  const { data, isLoading } = useApiQuery(
    ['trade', 'applications', 'detail', id, 'approval-request'],
    () => getConsultingApprovalInfo(id),
    { gcTime: 0 },
  );
  const send = useRequestTradeApplicationApproval();
  const { toast } = useNotify();
  if (!data?.approverEmpNo || data.requestableYn !== 'Y')
    return (
      <Popup open title="Request Approval" width={480} onCancel={onClose} cancelText="Close">
        {isLoading
          ? 'Loading…'
          : !data
            ? 'Unable to load approval details.'
            : !data.approverEmpNo
              ? 'Select an approver and save the application first.'
              : 'Approval cannot be requested at this step.'}
      </Popup>
    );
  return (
    <ApprovalRequestPopup
      title="Request Approval"
      atrzProcCd={tradeProcessCode('consulting', 'RCPT')}
      storedApprover={{ empNo: data.approverEmpNo, name: data.approverEmpNm || data.approverEmpNo }}
      details={[
        { label: 'Application No.', value: data.srvcAplyNo },
        { label: 'Staff in Charge', value: data.tkcgEmpNm },
        { label: 'Consulting Item', value: data.feeArtclNm },
        { label: 'Approval Round', value: data.atrzRound ?? 1 },
      ]}
      onClose={onClose}
      onSubmit={async (body) => {
        await send.mutateAsync({ kind: 'consulting', id, body });
        toast.success('Approval requested.');
        onSent();
      }}
    />
  );
}
