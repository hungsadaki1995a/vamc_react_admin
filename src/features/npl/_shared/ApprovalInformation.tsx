import { SysField, SysFieldGrid, SysFormSection } from '@/components/common/sys-ui/SysFormUi';
import type { DeletionApproval } from '@/api/npl/npl-api';
import { formatSysDateTime } from '@/utils/system-utils';
import { NPL_LABEL_WIDTH } from '../npl-management/npl-utils';

const DOCUMENTS = { NPL_DEL: 'NPL Deletion', CLTR_DEL: 'Collateral Deletion' } as const;
const STATUSES = {
  INPROGRESS: 'In Approval',
  COMPLETED: 'Approved',
  REJECTED: 'Rejected',
} as const;

interface ApprovalInformationProps {
  approval?: DeletionApproval | null;
}

/** "Approval Information" of NPL Details and Collateral Asset Details: the latest deletion approval, if any. */
export default function ApprovalInformation({ approval }: ApprovalInformationProps) {
  if (!approval) return null;
  const { atrzTrgtSeCd: document, atrzSttsCd: status } = approval;
  const decided = status === 'COMPLETED' || status === 'REJECTED';
  return (
    <SysFormSection title="Approval Information">
      <SysFieldGrid labelWidth={NPL_LABEL_WIDTH}>
        <SysField label="Approval Document">{document ? DOCUMENTS[document] : '-'}</SysField>
        <SysField label="Approval Status">{status ? STATUSES[status] : '-'}</SysField>
        <SysField label="Approval No.">{approval.atrzNo || '-'}</SysField>
        <SysField label="Approver">{approval.approverNm || '-'}</SysField>
        <SysField label="Request Date" span={decided ? 1 : 'full'}>
          {formatSysDateTime(approval.requestedAt, { dateOnly: true })}
        </SysField>
        {decided && (
          <SysField label={status === 'REJECTED' ? 'Rejection Date' : 'Approval Date'}>
            {formatSysDateTime(approval.decidedAt, { dateOnly: true })}
          </SysField>
        )}
        {status === 'REJECTED' && (
          <SysField label="Rejection Reason" span="full">
            {approval.rejectReason || '-'}
          </SysField>
        )}
      </SysFieldGrid>
    </SysFormSection>
  );
}
