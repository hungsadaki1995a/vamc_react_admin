import { useTranslation } from 'react-i18next';
import LoadingSpinner from '@/components/common/loading/LoadingSpinner';
import Popup from '@/components/common/popup/Popup';
import { useNotify } from '@/hooks/use-notify';
import type { BrokerageContractRow, BrokerageKind } from '@/api/trade/brokerage-contract-api';
import { tradeProcessCode } from '@/api/trade/trade-api';
import ApprovalRequestPopup from '@/features/approval/_shared/ApprovalRequestPopup';
import { moneyText } from './application-display';
import { bc, priceLabel } from './brokerage-contract-display';
import { useBrokerageContract, useRequestBrokerageApproval } from './use-brokerage-contracts';

/**
 * [Request Approval] of a list row: the draft contract, the termination confirmation or the extension annex being
 * prepared, sent to the approver saved with it.
 */
export default function BrokerageListApproval({
  kind,
  row,
  onClose,
}: {
  kind: BrokerageKind;
  row: BrokerageContractRow;
  onClose: () => void;
}) {
  const { t } = useTranslation();
  const { toast } = useNotify();
  const request = useRequestBrokerageApproval();
  const termination = row.documentCd === 'TERMINATION';
  const annex = row.documentCd === 'EXTENSION_ANNEX' && !!row.openAnnexCd;
  const id = annex ? row.openAnnexCd! : row.srvcCtrtCd;
  const { data: d, isError } = useBrokerageContract(kind, id);

  const approver = termination
    ? { empNo: d?.termination?.atrzEmpNo, name: d?.termination?.atrzEmpNm }
    : { empNo: d?.atrzEmpNo, name: d?.atrzEmpNm };
  const missing = !d
    ? isError && bc('loadFailed')
    : // An extension annex has no document number of its own.
      !termination && !annex && !d.ctrDocNum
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
      atrzProcCd={tradeProcessCode(kind, termination ? 'END' : annex ? 'ANX' : 'CTRT')}
      storedApprover={{ empNo: approver.empNo!, name: approver.name || approver.empNo! }}
      details={[
        { label: bc('contractNo'), value: row.srvcCtrtNo || row.srvcCtrtCd },
        { label: bc('counterparty'), value: d.mbrNm || '-' },
        { label: priceLabel(kind), value: moneyText(d.prpPrc, d.crncCd) },
      ]}
      onSubmit={async () => {
        await request.mutateAsync({ kind, id, target: termination ? 'termination' : 'draft' });
        toast.success(bc('messages.requested'));
        onClose();
      }}
      onClose={onClose}
    />
  );
}
