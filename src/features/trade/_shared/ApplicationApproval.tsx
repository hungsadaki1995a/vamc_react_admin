import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import Popup from '@/components/common/popup/Popup';
import ApprovalRequestPopup from '@/features/approval/_shared/ApprovalRequestPopup';
import type { ApprovalDetailRow } from '@/features/approval/_shared/ApprovalParts';
import { useNotify } from '@/hooks/use-notify';
import { tradeProcessCode } from '@/api/trade/trade-api';
import type { ApplicationApprovalInfo, TradeAppKind } from '@/api/trade/trade-api';
import { consulting } from './application-display';
import { useApplicationApprovalInfo } from './use-application-details';
import { useRequestTradeApplicationApproval } from './use-trade-applications';

/**
 * [Request Approval] of an application (VPA020100P01). The approver is the one stored on the application, so the
 * popup only shows it; without one, or when the step does not allow a request, it says why.
 */
export default function ApplicationApproval({
  kind,
  id,
  details,
  warning,
  onClose,
  onSent,
}: {
  kind: TradeAppKind;
  id: string;
  /** Rows of the kind, between Staff in Charge and Approval Round. */
  details?: (info: ApplicationApprovalInfo) => ApprovalDetailRow[];
  /** Shown above the form when the request is expected to be refused. */
  warning?: ReactNode;
  onClose: () => void;
  onSent: () => void;
}) {
  const { t } = useTranslation();
  const { data, isLoading } = useApplicationApprovalInfo(kind, id);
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
      atrzProcCd={tradeProcessCode(kind, 'RCPT')}
      storedApprover={{ empNo: data.approverEmpNo, name: data.approverEmpNm || data.approverEmpNo }}
      warning={warning}
      details={[
        { label: t('trade.common.applicationNo'), value: data.srvcAplyNo },
        { label: t('trade.saleApplication.detail.staffInCharge'), value: data.tkcgEmpNm },
        ...(details?.(data) ?? []),
        { label: consulting('approval.round'), value: data.atrzRound ?? 1 },
      ]}
      onClose={onClose}
      onSubmit={async (body) => {
        const response = await send.mutateAsync({ kind, id, body });
        toast.success(response.message || t('messages.approval.requested'));
        onSent();
      }}
    />
  );
}
