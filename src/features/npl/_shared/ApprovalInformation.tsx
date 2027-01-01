import { useTranslation } from 'react-i18next';
import { SysField, SysFieldGrid, SysFormSection } from '@/components/common/sys-ui/SysFormUi';
import type { DeletionApproval } from '@/api/npl/npl-api';
import { formatSysDateTime } from '@/utils/system-utils';
import { NPL_LABEL_WIDTH } from '../npl-management/npl-utils';

const DOCUMENT_KEYS = {
  NPL_DEL: 'approval.management.documents.PROC_NPL_DEL',
  CLTR_DEL: 'approval.management.documents.PROC_CLTR_DEL',
} as const;
const STATUS_KEYS = {
  INPROGRESS: 'approval.management.status.INPROGRESS',
  COMPLETED: 'approval.management.status.COMPLETED',
  REJECTED: 'approval.management.status.REJECTED',
} as const;

interface ApprovalInformationProps {
  approval?: DeletionApproval | null;
}

/** "Approval Information" of NPL Details and Collateral Asset Details: the latest deletion approval, if any. */
export default function ApprovalInformation({ approval }: ApprovalInformationProps) {
  const { t } = useTranslation();
  if (!approval) return null;
  const { atrzTrgtSeCd: document, atrzSttsCd: status } = approval;
  const decided = status === 'COMPLETED' || status === 'REJECTED';
  return (
    <SysFormSection title={t('approval.info.title')}>
      <SysFieldGrid labelWidth={NPL_LABEL_WIDTH}>
        <SysField label={t('approval.management.fields.approvalDocument')}>
          {document ? t(DOCUMENT_KEYS[document]) : '-'}
        </SysField>
        <SysField label={t('approval.management.fields.status')}>
          {status ? t(STATUS_KEYS[status]) : '-'}
        </SysField>
        <SysField label={t('approval.management.columns.approvalNo')}>
          {approval.atrzNo || '-'}
        </SysField>
        <SysField label={t('approval.management.fields.approver')}>
          {approval.approverNm || '-'}
        </SysField>
        <SysField label={t('approval.management.fields.requestDate')} span={decided ? 1 : 'full'}>
          {formatSysDateTime(approval.requestedAt, { dateOnly: true })}
        </SysField>
        {decided && (
          <SysField
            label={t(
              status === 'REJECTED'
                ? 'approval.management.fields.rejectionDate'
                : 'approval.management.fields.approvalDate',
            )}
          >
            {formatSysDateTime(approval.decidedAt, { dateOnly: true })}
          </SysField>
        )}
        {status === 'REJECTED' && (
          <SysField label={t('approval.management.fields.rejectionReason')} span="full">
            {approval.rejectReason || '-'}
          </SysField>
        )}
      </SysFieldGrid>
    </SysFormSection>
  );
}
