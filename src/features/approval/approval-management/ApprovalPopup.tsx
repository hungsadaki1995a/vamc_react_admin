import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import ActionButton from '@/components/common/actions/ActionButton';
import LoadingSpinner from '@/components/common/loading/LoadingSpinner';
import Popup from '@/components/common/popup/Popup';
import ProgressStepper from '@/components/common/progress-stepper/ProgressStepper';
import TextArea from '@/components/inputs/TextArea';
import { useNotify } from '@/hooks/use-notify';
import { approverStepOf } from '@/api/common/approval-api';
import { useAuthStore } from '@/stores/auth-store';
import { errorMessage } from '@/utils/system-utils';
import { useApprovalDetail, useApproveApproval, useRejectApproval } from '../_shared/use-approval';
import { approvalDate, ordinal } from './approval-documents';
import ApprovalDetails from './ApprovalDetails';
import ApprovalTargetViewer from './ApprovalTargetViewer';
import type { ApprovalView } from './ApprovalTargetViewer';
import InfoGrid from '../_shared/InfoGrid';
import type { InfoCell } from '../_shared/InfoGrid';
import type { ApprovalListItem } from './use-approval-list';
import { useApprovalRound } from './use-approval-round';
import styles from './approval-popup.module.scss';

// Approver Approval popup (VPA020200P01) of the Approval Management list, and the view-only Approval Information
// popup (VPA020400P01) when the employee cannot decide or the session is already decided.

/** Steps of the stepper per document; the other documents use Approval Request → Approve / Reject → Completed. */
const STEPS = {
  memberDeletion: ['requestDeletion', 'approveReject', 'delete'],
  memberRestoration: ['requestRestoration', 'approveReject', 'restore'],
  default: ['approvalRequest', 'approveReject', 'completed'],
} as const;

/** `n` for locales that write "Lần 1", `ordinal` (`1st`) for English. */
const roundParams = (n: number) => ({ n, ordinal: ordinal(n) });

export default function ApprovalPopup({
  row,
  canDecide,
  onClose,
}: {
  row: ApprovalListItem;
  /** The signed-in employee may write on the target's menu, as approving and rejecting require. */
  canDecide: boolean;
  onClose: () => void;
}) {
  const { t } = useTranslation();
  const { toast } = useNotify();
  const me = useAuthStore((s) => s.user);
  const { item } = row;
  const { data: session, isFetching } = useApprovalDetail(item.atrzHstryId);
  const approve = useApproveApproval();
  const reject = useRejectApproval();
  const [rejecting, setRejecting] = useState(false);
  const [reason, setReason] = useState('');
  const [view, setView] = useState<ApprovalView | null>(null);
  const { round, previousReason } = useApprovalRound(row);

  const step = approverStepOf(item.atrzProcCd);
  const status = session?.atrzSttsCd ?? 'INPROGRESS';
  const inApproval = status === 'INPROGRESS';
  const approverStepRow = session?.steps?.find((s) => s.stpNo === step);
  const staffStepRow = session?.steps?.find((s) => s.stpNo === step - 1);

  // Only the assigned approver decides, and the session may have moved on since the list was read.
  const isApprover = (approverStepRow?.empNo ?? row.approverEmpNo) === me?.usrId;
  const stillAtApprover = !session?.nowStpNo || session.nowStpNo === step;
  const deciding = canDecide && isApprover && inApproval && stillAtApprover;
  const pending = approve.isPending || reject.isPending;

  const name =
    row.business === 'npl' || row.business === 'auction'
      ? `${t(`approval.management.businessTypes.${row.business}`)} ${t(`approval.management.shortDocuments.${row.document}`)}`
      : (t(`approval.management.documents.${item.atrzProcCd}` as never) as unknown as string);
  const title = t(`approval.management.popup.${deciding ? 'approval' : 'information'}`, { name });

  const steps = STEPS[row.document as keyof typeof STEPS] ?? STEPS.default;

  const info: InfoCell[] = [
    {
      label: t('approval.management.fields.staff'),
      value: staffStepRow?.empNm || item.requesterEmpNm || item.requesterEmpNo,
    },
    {
      label: t('approval.management.fields.approver'),
      value: approverStepRow?.empNm || approverStepRow?.empNo,
    },
    {
      label: t('approval.management.fields.status'),
      value: t(`approval.management.status.${status}` as never),
    },
    {
      label: t('approval.management.fields.requestDate'),
      value: approvalDate(item.requestedAt ?? staffStepRow?.processedAt),
    },
    {
      label: t('approval.management.fields.round'),
      value: round && t('approval.management.fields.roundValue', roundParams(round)),
      full: !previousReason,
    },
  ];
  if (round && previousReason) {
    info.push({
      label: t('approval.management.fields.previousReason', roundParams(round - 1)),
      value: previousReason,
    });
  }
  if (!inApproval) {
    const rejected = status === 'REJECTED';
    info.push({
      label: t(`approval.management.fields.${rejected ? 'rejectionDate' : 'approvalDate'}`),
      value: approvalDate(session?.atrzCmptnDt),
      full: true,
    });
    if (rejected) {
      info.push({
        label: t('approval.management.fields.rejectionReason'),
        value: session?.steps?.find((s) => s.status === 'REJECTED')?.comment,
        full: true,
      });
    }
  }

  const decide = async (rejected: boolean) => {
    try {
      const response = rejected
        ? await reject.mutateAsync({ atrzHstryId: item.atrzHstryId, rjctRsn: reason })
        : await approve.mutateAsync({ atrzHstryId: item.atrzHstryId, cmntCn: '' });
      toast.success(
        response.message ||
          t(rejected ? 'messages.approval.rejected' : 'messages.approval.approved'),
      );
      onClose();
    } catch (error) {
      // e.g. restoring a member past the retention date: the request stays, to be rejected.
      toast.error(errorMessage(error));
    }
  };

  const close = (
    <ActionButton action="cancel" intent="primary" appearance="outlined" onClick={onClose}>
      {t(deciding ? 'messages.dialog.cancel' : 'messages.dialog.close')}
    </ActionButton>
  );

  const footer = (
    <div className={styles.footer}>
      {deciding && (
        <span className={styles.footerLeft}>
          <ActionButton
            intent="danger"
            appearance={rejecting ? 'outlined' : 'filled'}
            disabled={pending || !session}
            onClick={() => {
              setRejecting(!rejecting);
              setReason('');
            }}
          >
            {t(`approval.management.actions.${rejecting ? 'cancelRejection' : 'reject'}`)}
          </ActionButton>
        </span>
      )}
      {close}
      {deciding && (
        <ActionButton
          action="confirm"
          intent={rejecting ? 'danger' : 'primary'}
          appearance="filled"
          loading={pending}
          disabled={!session || (rejecting && !reason.trim())}
          onClick={() => void decide(rejecting)}
        >
          {t(`approval.management.actions.${rejecting ? 'reject' : 'approve'}`)}
        </ActionButton>
      )}
    </div>
  );

  return (
    <>
      <Popup
        open
        width={700}
        className={styles.popup}
        title={title}
        onCancel={onClose}
        footer={footer}
      >
        <h2 className={styles.heading}>{title}</h2>
        <ProgressStepper
          variant="navy"
          className={styles.stepper}
          current={status === 'COMPLETED' ? steps.length : 1}
          steps={steps.map((key) => ({ key, label: t(`approval.management.steps.${key}`) }))}
        />
        <LoadingSpinner spinning={isFetching && !session}>
          <InfoGrid cells={info} />
          <h3 className={styles.subheading}>{t('approval.management.popup.details')}</h3>
          <ApprovalDetails
            row={row}
            session={session}
            onView={setView}
            showNotice={deciding && !rejecting}
          />
        </LoadingSpinner>
        {deciding && rejecting && (
          <>
            <h3 className={styles.subheading}>{t('approval.management.fields.rejectionReason')}</h3>
            <TextArea
              aria-label={t('approval.management.fields.rejectionReason')}
              rows={5}
              required
              maxLength={row.business === 'member' ? 500 : 1000}
              placeholder={t('approval.management.popup.reasonPlaceholder')}
              value={reason}
              onChange={(e) => setReason(e.target.value)}
            />
          </>
        )}
      </Popup>
      {view && <ApprovalTargetViewer view={view} onClose={() => setView(null)} />}
    </>
  );
}
