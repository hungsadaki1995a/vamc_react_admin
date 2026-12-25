import { useTranslation } from 'react-i18next';
import LoadingSpinner from '@/components/common/loading/LoadingSpinner';
import Popup from '@/components/common/popup/Popup';
import { useNotify } from '@/hooks/use-notify';
import type { ConsultingContractRow } from '@/api/trade/consulting-contract-api';
import { tradeProcessCode } from '@/api/trade/trade-api';
import { CONSULTING_REPORT_PROCESS } from '@/api/trade/trade-contract-api';
import ApprovalRequestPopup from '@/features/approval/_shared/ApprovalRequestPopup';
import { moneyText } from '../_shared/application-display';
import { bc } from '../_shared/brokerage-contract-display';
import { useRequestBrokerageApproval } from '../_shared/use-brokerage-contracts';
import { useRequestReportApproval } from '../_shared/use-trade-contract-actions';
import { cc } from './consulting-contract-display';
import { useConsultingContract } from './use-consulting-contracts';

/**
 * [Request Approval] of a list row: the draft contract, the consulting report or the termination confirmation,
 * sent to the approver saved with it.
 */
export default function ConsultingListApproval({
  row,
  onClose,
}: {
  row: ConsultingContractRow;
  onClose: () => void;
}) {
  const { t } = useTranslation();
  const { toast } = useNotify();
  const request = useRequestBrokerageApproval();
  const requestReport = useRequestReportApproval();
  const report = row.documentCd === 'CONSULTING_REPORT';
  const termination = row.documentCd === 'TERMINATION';
  const id = row.srvcCtrtCd;
  const { data: d, isError } = useConsultingContract(id);

  const approver = report
    ? { empNo: d?.rptpAtrzEmpNo, name: d?.rptpAtrzEmpNm }
    : termination
      ? { empNo: d?.termination?.atrzEmpNo, name: d?.termination?.atrzEmpNm }
      : { empNo: d?.atrzEmpNo, name: d?.atrzEmpNm };
  const missing = !d
    ? isError && bc('loadFailed')
    : !report && !termination && !d.ctrDocNum
      ? bc('errors.saveDocumentNoFirst')
      : !approver.empNo && bc('errors.saveApproverFirst');

  if (!d || missing) {
    return (
      <Popup
        open
        width={640}
        title={t('trade.common.requestApproval')}
        onCancel={onClose}
        cancelText={t('messages.dialog.close')}
      >
        <LoadingSpinner spinning={!d && !isError}>
          <div style={{ minHeight: 80 }}>{missing || null}</div>
        </LoadingSpinner>
      </Popup>
    );
  }

  return (
    <ApprovalRequestPopup
      atrzProcCd={
        report
          ? CONSULTING_REPORT_PROCESS
          : tradeProcessCode('consulting', termination ? 'END' : 'CTRT')
      }
      storedApprover={{ empNo: approver.empNo!, name: approver.name || approver.empNo! }}
      details={[
        { label: bc('contractNo'), value: row.srvcCtrtNo || row.srvcCtrtCd },
        { label: bc('counterparty'), value: d.mbrNm || d.companyNm || '-' },
        { label: cc('consultingFee'), value: moneyText(d.feeAmt, d.crncCd) },
      ]}
      hideComment
      onSubmit={async () => {
        if (report) await requestReport.mutateAsync({ ctrtCd: id });
        else
          await request.mutateAsync({
            kind: 'consulting',
            id,
            target: termination ? 'termination' : 'draft',
          });
        toast.success(bc('messages.requested'));
        onClose();
      }}
      onClose={onClose}
    />
  );
}
