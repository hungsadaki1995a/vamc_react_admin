import { useTranslation } from 'react-i18next';
import Popup from '@/components/common/popup/Popup';
import ApprovalRequestPopup from '@/features/approval/_shared/ApprovalRequestPopup';
import { useNotify } from '@/hooks/use-notify';
import { tradeProcessCode } from '@/api/trade/trade-api';
import { useRequestTradeApplicationApproval } from '../_shared/use-trade-applications';
import { consulting, itemName } from './consulting-display';
import { useConsultingApprovalInfo } from './use-consulting';

export default function ConsultingApproval({
  id,
  onClose,
  onSent,
}: {
  id: string;
  onClose: () => void;
  onSent: () => void;
}) {
  const { t } = useTranslation();
  const { data, isLoading } = useConsultingApprovalInfo(id);
  const send = useRequestTradeApplicationApproval();
  const { toast } = useNotify();
  const title = consulting('approval.title');

  if (!data?.approverEmpNo || data.requestableYn !== 'Y')
    return (
      <Popup
        open
        title={title}
        width={480}
        onCancel={onClose}
        cancelText={t('messages.dialog.close')}
      >
        {isLoading
          ? '…'
          : !data
            ? t('messages.trade.approvalLoadFailed')
            : !data.approverEmpNo
              ? t('messages.trade.approverMissing')
              : t('messages.trade.approvalUnavailable')}
      </Popup>
    );

  return (
    <ApprovalRequestPopup
      title={title}
      atrzProcCd={tradeProcessCode('consulting', 'RCPT')}
      storedApprover={{ empNo: data.approverEmpNo, name: data.approverEmpNm || data.approverEmpNo }}
      details={[
        { label: t('trade.common.applicationNo'), value: data.srvcAplyNo },
        { label: t('trade.saleApplication.detail.staffInCharge'), value: data.tkcgEmpNm },
        { label: consulting('form.item'), value: data.feeArtclNm && itemName(data.feeArtclNm) },
        { label: consulting('approval.round'), value: data.atrzRound ?? 1 },
      ]}
      onClose={onClose}
      onSubmit={async (body) => {
        const response = await send.mutateAsync({ kind: 'consulting', id, body });
        toast.success(response.message || t('messages.approval.requested'));
        onSent();
      }}
    />
  );
}
