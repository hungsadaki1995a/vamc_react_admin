import { useState } from 'react';
import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import Popup from '@/components/common/popup/Popup';
import ProgressStepper from '@/components/common/progress-stepper/ProgressStepper';
import { useNotify } from '@/hooks/use-notify';
import { useAuthStore } from '@/stores/auth-store';
import { approvalStageOf, approverStepOf } from '@/api/common/approval-api';
import type { ApprovalRequestBody } from '@/api/common/approval-api';
import { errorMessage } from '@/utils/system-utils';
import { EmployeePickField } from './ApprovalParts';
import type { ApprovalDetailRow } from './ApprovalParts';
import InfoGrid from './InfoGrid';
import styles from './approval-popups.module.scss';

// Staff Approval Request popup (VPA020100P01, Figma 5029:146507, policies 5029:146572). The calling screen owns the
// endpoint (POST …/approval of an application, contract, annex, termination or report), passes it as `onSubmit` and
// gives the Approval Details of its menu.

/** The request, then what the approver does with it in Approval Management. */
const STEPS = ['approvalRequest', 'approveReject', 'completed'] as const;

export interface ApprovalRequestPopupProps {
  /** Approver assigned in Register / Edit, only shown; records without one let it be picked here. */
  storedApprover?: { empNo: string; name: string };
  /** Process of the request, e.g. PROC_DSPSL_MDT_RCPT; decides the title and the approver step. */
  atrzProcCd: string;
  /** Session already open for the target (application approvals), so candidates follow its role snapshot. */
  atrzHstryId?: string;
  /** Approval Details of the target (number, type, member, NPL, amount, …). */
  details?: ApprovalDetailRow[];
  /** Shown above the tables when the request is expected to be refused (e.g. a purchase contract still running). */
  warning?: ReactNode;
  /** Sends the request; resolve on success (the caller shows the toast and closes), reject to keep the popup. */
  onSubmit: (body: ApprovalRequestBody) => Promise<unknown>;
  onClose: () => void;
}

export default function ApprovalRequestPopup({
  storedApprover,
  atrzProcCd,
  atrzHstryId,
  details = [],
  warning,
  onSubmit,
  onClose,
}: ApprovalRequestPopupProps) {
  const { t } = useTranslation();
  const { toast } = useNotify();
  const me = useAuthStore((s) => s.user);
  const [pickedEmpNo, setPickedEmpNo] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const approverEmpNo = storedApprover?.empNo ?? pickedEmpNo;

  // "Document name + Approval Request".
  const stage = approvalStageOf(atrzProcCd);
  const title = t('approval.request.title', {
    document: t(`approval.request.documents.${stage}` as never),
  });

  const handleSubmit = async () => {
    setSubmitting(true);
    try {
      await onSubmit({ approverEmpNo });
    } catch (error) {
      toast.error(errorMessage(error));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Popup
      open
      width={700}
      className={styles.request}
      title={title}
      footerAlign="right"
      onCancel={onClose}
      cancelText={t('messages.dialog.cancel')}
      onConfirm={() => void handleSubmit()}
      confirmText={t('approval.request.submit')}
      confirmLoading={submitting}
      confirmDisabled={!approverEmpNo}
    >
      <h2 className={styles.requestHeading}>{title}</h2>
      <ProgressStepper
        variant="waiting"
        className={styles.requestSteps}
        current={1}
        steps={STEPS.map((key) => ({ key, label: t(`approval.management.steps.${key}`) }))}
      />
      {warning && <div className={`${styles.rejection} ${styles.requestWarning}`}>{warning}</div>}
      <InfoGrid
        cells={[
          {
            label: t('approval.management.fields.staff'),
            value: me?.usrNm || me?.usrId,
            // The picker needs a whole line.
            full: !storedApprover,
          },
          {
            label: t('approval.management.fields.approver'),
            value: storedApprover?.name ?? (
              <div className={styles.requestPicker}>
                <EmployeePickField
                  value={pickedEmpNo}
                  onChange={setPickedEmpNo}
                  source={{
                    type: 'candidates',
                    atrzProcCd,
                    stpNo: approverStepOf(atrzProcCd),
                    atrzHstryId,
                  }}
                  placeholder={t('approval.request.selectApprover')}
                  searchTitle={t('approval.request.approverSearch')}
                />
              </div>
            ),
            full: !storedApprover,
          },
        ]}
      />
      {details.length > 0 && (
        <>
          <h3 className={styles.requestSubheading}>{t('approval.management.popup.details')}</h3>
          <InfoGrid
            cells={details.map((row, index) => ({
              ...row,
              // A pair alone on the last line takes the whole line.
              full: details.length % 2 === 1 && index === details.length - 1,
            }))}
          />
        </>
      )}
    </Popup>
  );
}
