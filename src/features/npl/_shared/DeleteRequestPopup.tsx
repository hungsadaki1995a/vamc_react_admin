import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { search as searchIcon } from '@/assets/images';
import { approverStepOf } from '@/api/common/approval-api';
import ProgressStepper from '@/components/common/progress-stepper/ProgressStepper';
import TextArea from '@/components/inputs/TextArea';
import TextInput from '@/components/inputs/TextInput';
import { SysField, SysFieldGrid, SysFormModal } from '@/components/common/sys-ui/SysFormUi';
import EmployeeSearchPopup from '@/features/approval/_shared/EmployeeSearchPopup';
import type { PickedEmployee } from '@/features/approval/_shared/EmployeeSearchPopup';
import { useNotify } from '@/hooks/use-notify';
import styles from './npl-popups.module.scss';

// Delete Request (VPA040200P03, Figma 4268:33262), shared by NPL Management and Collateral Asset Management.
// The caller checks first whether the item can be deleted (E04 / E05).

const REASON_MAX = 500;
const STEP_KEYS = [
  'approval.management.steps.requestDeletion',
  'approval.management.steps.approveReject',
  'npl.shared.deleteRequest.step',
] as const;

export interface DeleteRequest {
  reason: string;
  approverEmpNo: string;
}

interface DeleteRequestPopupProps {
  /** "Request NPL Deletion" / "Request Collateral Asset Deletion". */
  title: string;
  /** C03 (NPL) / C02 (collateral asset) wording. */
  confirmMessage: string;
  /**
   * Approval process of the deletion, e.g. PROC_CLTR_DEL: Staff Search then lists its approver candidates
   * (GET /api/v1/approvals/candidates). Omitted: every employed staff (GET /api/v1/employees/lookup).
   */
  approvalProcess?: string;
  /** Runs after the confirmation. */
  onSubmit: (request: DeleteRequest) => void | Promise<void>;
  onClose: () => void;
}

export default function DeleteRequestPopup({
  title,
  confirmMessage,
  approvalProcess,
  onSubmit,
  onClose,
}: DeleteRequestPopupProps) {
  const { t } = useTranslation();
  const { dialog } = useNotify();
  const [reason, setReason] = useState('');
  const [approver, setApprover] = useState<PickedEmployee | null>(null);
  const [searching, setSearching] = useState(false);
  const [checked, setChecked] = useState(false);

  const required = (item: string) => t('messages.npl.cicRequired', { item });
  const reasonError =
    checked && !reason.trim()
      ? required(t('approval.management.fields.deletionReason'))
      : undefined;
  const approverError =
    checked && !approver ? required(t('approval.management.fields.approver')) : undefined;

  const handleSubmit = () => {
    setChecked(true);
    if (!reason.trim() || !approver) return;
    dialog.confirm({
      content: confirmMessage,
      okText: t('approval.management.steps.requestDeletion'),
      cancelText: t('common.cancel'),
      onOk: () => onSubmit({ reason: reason.trim(), approverEmpNo: approver.empNo }),
    });
  };

  return (
    <SysFormModal
      open
      width={700}
      title={title}
      barTitle={t('approval.management.steps.requestDeletion')}
      submitText={t('approval.management.steps.requestDeletion')}
      submitDanger
      onSubmit={handleSubmit}
      onCancel={onClose}
    >
      <ProgressStepper
        steps={STEP_KEYS.map((key) => ({ label: t(key) }))}
        current={0}
        className={styles.stepper}
      />
      <p className={styles.guide}>{t('messages.npl.nplDeleteGuide')}</p>
      <SysFieldGrid columns={1}>
        <SysField
          label={t('approval.management.fields.deletionReason')}
          required
          error={reasonError}
        >
          <div className={styles.reason}>
            <TextArea
              value={reason}
              maxLength={REASON_MAX}
              placeholder={t('npl.shared.deleteRequest.reasonPlaceholder')}
              style={{ height: 138, resize: 'none' }}
              onChange={(e) => setReason(e.target.value)}
            />
            <div className={styles.reasonCount}>
              {reason.length} / {REASON_MAX}
            </div>
          </div>
        </SysField>
        <SysField label={t('approval.management.fields.approver')} required error={approverError}>
          <div className={styles.approver}>
            <TextInput
              readOnly
              className={styles.approverInput}
              value={approver ? `${approver.empNm} (${approver.empNo})` : ''}
              placeholder={t('npl.shared.deleteRequest.approverPlaceholder')}
              onClick={() => setSearching(true)}
              suffix={
                <button
                  type="button"
                  className={styles.approverSearch}
                  aria-label={t('approval.picker.employeeSearch')}
                  onClick={() => setSearching(true)}
                >
                  <img src={searchIcon} alt="" width={16} height={16} />
                </button>
              }
            />
          </div>
        </SysField>
      </SysFieldGrid>
      {searching && (
        <EmployeeSearchPopup
          source={
            approvalProcess
              ? {
                  type: 'candidates',
                  atrzProcCd: approvalProcess,
                  stpNo: approverStepOf(approvalProcess),
                }
              : { type: 'employees' }
          }
          title={t('approval.picker.employeeSearch')}
          onClose={() => setSearching(false)}
          onSelect={(employee) => {
            setApprover(employee);
            setSearching(false);
          }}
        />
      )}
    </SysFormModal>
  );
}
