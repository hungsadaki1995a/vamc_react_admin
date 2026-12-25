import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useNotify } from '@/hooks/use-notify';
import { applicationNo, tradeProcessCode } from '@/api/trade/trade-api';
import type { TradeApplicationDetail } from '@/api/trade/trade-api';
import ApprovalRequestPopup from '@/features/approval/_shared/ApprovalRequestPopup';
import MemberDetailModal from '@/features/member/member-list/MemberDetailModal';
import { memberItemFor } from '@/features/member/member-list/use-members';
import { RecordLink } from '../_shared/ApplicationTargetParts';
import { moneyText } from '../_shared/application-display';
import { useRequestTradeApplicationApproval } from '../_shared/use-trade-applications';
import parts from '../_shared/application-parts.module.scss';

/**
 * [Request Approval] of a sale brokerage application (list, Details, Register / Edit): the Approval Details of the
 * menu, the member and NPL codes opening their details.
 */
export default function SaleApprovalRequest({
  detail: d,
  onClose,
  onSent,
}: {
  detail: TradeApplicationDetail;
  onClose: () => void;
  onSent: () => void;
}) {
  const { t } = useTranslation();
  const { toast } = useNotify();
  const request = useRequestTradeApplicationApproval();
  const [viewingMember, setViewingMember] = useState(false);

  const isLot = d.bndLotYn === 'Y' || !!d.bndLotId;
  // A LOT shows its own number; NPL Details of one of its NPLs shows the whole LOT.
  const nplCode = d.npls?.[0]?.bndCd ?? d.bndCd;
  const shownCode = isLot ? d.lot?.bndLotNo || d.bndLotId : nplCode;

  return (
    <>
      <ApprovalRequestPopup
        atrzProcCd={tradeProcessCode('sale', 'RCPT')}
        atrzHstryId={d.atrzHstryId}
        storedApprover={
          d.approverEmpNo
            ? { empNo: d.approverEmpNo, name: d.approverEmpNm || d.approverEmpNo }
            : undefined
        }
        details={[
          { label: t('approval.management.fields.applicationNo'), value: applicationNo(d) },
          {
            label: t('approval.management.fields.type'),
            value: t('approval.management.businessTypes.sale'),
          },
          {
            label: t('approval.management.fields.applicantMemberCode'),
            value: d.mbrNo && (
              <button type="button" className={parts.link} onClick={() => setViewingMember(true)}>
                {d.mbrNo}
              </button>
            ),
          },
          {
            label: t('approval.management.fields.nplCode'),
            value: (
              <RecordLink kind="npl" id={nplCode}>
                {shownCode || '-'}
              </RecordLink>
            ),
          },
          {
            label: t('approval.management.fields.askingPrice'),
            value: moneyText(d.prpDsplPrc, d.crncCd),
          },
        ]}
        onSubmit={async (body) => {
          const response = await request.mutateAsync({ kind: 'sale', id: d.srvcAplyId, body });
          toast.success(response.message || t('messages.approval.requested'));
          onSent();
        }}
        onClose={onClose}
      />
      {viewingMember && d.mbrNo && (
        <MemberDetailModal
          visible
          readOnly
          member={memberItemFor(d.mbrNo, d.mbrNm)}
          onClose={() => setViewingMember(false)}
        />
      )}
    </>
  );
}
