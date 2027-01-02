import { useState, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { paperclip } from '@/assets/images';
import ActionButton from '@/components/common/actions/ActionButton';
import AppTooltip from '@/components/common/tooltip/AppTooltip';
import LoadingSpinner from '@/components/common/loading/LoadingSpinner';
import Popup from '@/components/common/popup/Popup';
import TextArea from '@/components/inputs/TextArea';
import dayjs from 'dayjs';
import { useMenuPermission } from '@/hooks/use-menu-permission';
import { useNotify } from '@/hooks/use-notify';
import { errorMessage, roleName } from '@/utils/system-utils';
import { buildFeeHistoryRows } from './member-fee-history';
import { useMemberFeePayments } from './use-member-fee';
import type {
  MemberAddressDto,
  MemberAttachmentDto,
  PendingRequest,
} from '@/api/generated/types.gen';
import type { ApprovalCandidate } from '@/api/member/member-approval-api';
import { DELETION_BLOCK_REASONS } from '@/api/member/member-deletion-api';

import type { MemberGrade, MemberItem, MemberStatus, MemberType } from './member.types';
import {
  memberDetailStatus,
  useMemberDetail,
  useMemberSuspension,
  useUnlockMember,
  useResendTempPassword,
  useOpenAttachment,
} from './use-members';
import AppSelect from '@/components/inputs/AppSelect';
import {
  useDecideMemberRequest,
  useDeletionApprovers,
  useRequestMemberDeletion,
  useRequestMemberRestoration,
  useRestorationApprovers,
} from './use-member-deletion';
import styles from './member-detail-view.module.scss';

interface MemberDetailModalProps {
  visible: boolean;
  member: MemberItem | null;
  onClose: () => void;
  onStatusChange?: (memberId: string, newAccountStatus: MemberItem['accountStatus']) => void;
  onApprovalChange?: (memberId: string, newApprovalStatus: MemberItem['approvalStatus']) => void;
  /** Suspended or unsuspended: the reloaded list shows the new status. */
  onSuspensionChange?: (memberId: string) => void;
  onEdit?: (member: MemberItem) => void;
  /** View only (opened from Approval Management): no write actions, the footer shows [Close] only. */
  readOnly?: boolean;
}

function formatDateHyphen(val?: string, fallback = '-'): string {
  if (!val || val === '-') return fallback;
  if (/^\d{2}-\d{2}-\d{4}$/.test(val)) return val;
  if (/^\d{2}\/\d{2}\/\d{4}$/.test(val)) return val.replace(/\//g, '-');
  const d = dayjs(val);
  return d.isValid() ? d.format('DD-MM-YYYY') : val;
}

function formatDeadline(val?: string): { text: string; isDanger: boolean; isOverdue: boolean } {
  const formatted = formatDateHyphen(val);
  if (formatted === '-') return { text: '-', isDanger: false, isOverdue: false };
  const [d, m, y] = formatted.split('-');
  const target = dayjs(`${y}-${m}-${d}`);
  if (!target.isValid()) return { text: formatted, isDanger: false, isOverdue: false };
  const diffDays = target.startOf('day').diff(dayjs().startOf('day'), 'day');
  const label = diffDays >= 0 ? `D-${diffDays}` : `D+${Math.abs(diffDays)}`;
  return { text: `${formatted} (${label})`, isDanger: diffDays <= 3, isOverdue: diffDays < 0 };
}

function approverOptions(approvers: ApprovalCandidate[]) {
  return approvers.map((a) => ({
    value: a.empNo,
    label: `${a.empNm} (${a.empNo})${a.roleNm ? ` · ${roleName(a.roleNm)}` : ''}`,
  }));
}

/** Pending deletion / restoration request; its approver approves or rejects it here (no approval inbox screen). */
function PendingRequestPanel({
  title,
  request,
  canDecide,
  approveText,
  deciding,
  onDecide,
}: {
  title: string;
  request: PendingRequest;
  canDecide: boolean;
  approveText: string;
  deciding: boolean;
  onDecide: (approve: boolean, text: string) => Promise<boolean>;
}) {
  const { t } = useTranslation();
  const [text, setText] = useState('');
  const decide = async (approve: boolean) => {
    if (await onDecide(approve, text.trim())) setText('');
  };
  return (
    <div className={styles.restorePanel}>
      <div>
        <strong>{title}</strong>
        {` ${t('member.detail.requestedBy', { name: request.requesterNm || request.requesterEmpNo || '-' })}`}
        {request.requestedAt
          ? ` ${t('member.detail.requestedOn', { date: dayjs(request.requestedAt).format('DD-MM-YYYY HH:mm') })}`
          : ''}
        {` · ${t('member.detail.requestApprover', { name: request.approverNm || request.approverEmpNo || '-' })}`}
      </div>
      {canDecide && (
        <div className={styles.restoreDecision}>
          <TextArea
            rows={2}
            maxLength={500}
            placeholder={t('member.detail.decisionPlaceholder')}
            value={text}
            onChange={(e) => setText(e.target.value)}
          />
          <div className={styles.restoreDecisionButtons}>
            <ActionButton action="cancel" disabled={deciding} onClick={() => void decide(false)}>
              {t('member.detail.reject')}
            </ActionButton>
            <ActionButton
              intent="primary"
              appearance="filled"
              disabled={deciding}
              onClick={() => void decide(true)}
            >
              {approveText}
            </ActionButton>
          </div>
        </div>
      )}
    </div>
  );
}

function getStatusClass(status?: MemberStatus): string {
  if (!status) return '';
  if (status === 'Active') return styles.statusActive;
  if (status === 'Pending Approval') return styles.statusPending;
  if (status === 'Rejected') return styles.statusRejected;
  if (status === 'Suspended') return styles.statusSuspended;
  if (status === 'Deleted') return styles.statusDeleted;
  return styles.statusLocked;
}

/** Shared 6-column grid, so the borders line up across every section. */
function DetailColumns() {
  return (
    <colgroup>
      <col className={styles.labelCol} />
      <col />
      <col className={styles.labelCol} />
      <col />
      <col className={styles.labelCol} />
      <col />
    </colgroup>
  );
}

function SectionHeader({ no, title, extra }: { no: number; title: string; extra?: ReactNode }) {
  return (
    <div className={styles.sectionHeader}>
      <div className={styles.sectionHeaderTitle}>
        <span className={styles.sectionBadge}>{no}</span>
        <span className={styles.sectionTitle}>{title}</span>
      </div>
      {extra}
    </div>
  );
}

function AttachmentRows({
  files,
  onPreview,
}: {
  files?: MemberAttachmentDto[];
  onPreview: (file: MemberAttachmentDto) => void;
}) {
  const { t } = useTranslation();
  if (!files || files.length === 0) return null;
  return (
    <tr>
      <td className={styles.labelCell}>{t('member.form.attachments')}</td>
      <td className={styles.valueCell} colSpan={5}>
        <div className={styles.attachmentsList}>
          {files.map((file, idx) => (
            <a
              key={file.fileUnqId || idx}
              href={file.previewUrl || file.downloadUrl || '#'}
              className={styles.attachmentItem}
              onClick={(e) => {
                e.preventDefault();
                onPreview(file);
              }}
            >
              <img
                src={paperclip}
                alt=""
                width={16}
                height={16}
                className={styles.attachmentIcon}
              />
              <span>{file.fileNm || t('member.form.attachment')}</span>
            </a>
          ))}
        </div>
      </td>
    </tr>
  );
}

function AddressTable({
  title,
  address,
  files,
  onPreview,
}: {
  title: string;
  address?: MemberAddressDto;
  files?: MemberAttachmentDto[];
  onPreview?: (file: MemberAttachmentDto) => void;
}) {
  const { t } = useTranslation();
  return (
    <div className={styles.subSectionBlock}>
      <div className={styles.subSectionTitle}>{title}</div>
      <div className={styles.tableContainer}>
        <table className={styles.detailTable}>
          <DetailColumns />
          <tbody>
            <tr>
              <td className={styles.labelCell}>{t('member.form.provinceCity')}</td>
              <td className={styles.valueCell}>{address?.mctpvNm || '-'}</td>
              <td className={styles.labelCell}>{t('member.form.district')}</td>
              <td className={styles.valueCell} colSpan={3}>
                {address?.distNm || '-'}
              </td>
            </tr>
            <tr>
              <td className={styles.labelCell}>{t('member.form.detailedAddress')}</td>
              <td className={styles.valueCell} colSpan={5}>
                {address?.daddr || '-'}
              </td>
            </tr>
            {onPreview && <AttachmentRows files={files} onPreview={onPreview} />}
          </tbody>
        </table>
      </div>
    </div>
  );
}

export default function MemberDetailModal({
  visible,
  member,
  onClose,
  onStatusChange,
  onSuspensionChange,
  onEdit,
  readOnly = false,
}: MemberDetailModalProps) {
  const { t } = useTranslation();
  const { toast, dialog } = useNotify();
  const { canWrite } = useMenuPermission();
  const editable = !readOnly && canWrite;

  // Sub-modals state
  const [suspendModalOpen, setSuspendModalOpen] = useState(false);
  const [suspendReason, setSuspendReason] = useState('');
  const [suspendReasonError, setSuspendReasonError] = useState('');
  const suspension = useMemberSuspension();
  const [deleteModalOpen, setDeleteModalOpen] = useState(false);
  const [deleteReason, setDeleteReason] = useState('');
  const [deleteApprover, setDeleteApprover] = useState<string | undefined>();

  const { data: apiDetail, isLoading } = useMemberDetail(member?.memberCode, visible);
  const { mutate: unlockMember, isPending: isUnlocking } = useUnlockMember();
  const { mutate: openAttachment } = useOpenAttachment();
  const { mutate: resendPassword, isPending: isResending } = useResendTempPassword();
  // Decided 2026-11-23: the Staff in Charge requests the deletion, the chosen approver decides
  const deletion = useRequestMemberDeletion();
  const { data: deleteApprovers = [], isFetching: isLoadingDeleteApprovers } =
    useDeletionApprovers(deleteModalOpen);
  // Decided 2026-11-23: restore within one year of the deletion, through the chosen approver (C05)
  const [restoreModalOpen, setRestoreModalOpen] = useState(false);
  const [restoreApprover, setRestoreApprover] = useState<string | undefined>();
  const restoration = useRequestMemberRestoration();
  const { data: restoreApprovers = [], isFetching: isLoadingApprovers } =
    useRestorationApprovers(restoreModalOpen);
  // The approver decides a pending deletion / restoration here: there is no separate approval inbox screen
  const decideRequest = useDecideMemberRequest();
  // Every payment, newest first (Q-M7); one row from the current period while the server keeps no history
  const { data: feePayments } = useMemberFeePayments(visible && member ? member.memberCode : null);

  if (!member) return null;

  const mbrNo = apiDetail?.basic?.mbrNo || apiDetail?.mbrNo || member.memberCode;
  const sgdnMbrCode = apiDetail?.basic?.sgdnMbrCd || member.sgdnMemberCode || '-';

  const typeCd = (apiDetail?.basic?.mbrTypeCd || apiDetail?.mbrTypeCd || '').toUpperCase();
  const memberType: MemberType =
    typeCd === 'O' || member.memberType === 'Organization'
      ? 'Organization'
      : typeCd === 'F' || member.memberType === 'Foreigner'
        ? 'Foreigner'
        : 'General';
  const isOrganization = memberType === 'Organization';
  const isForeigner = memberType === 'Foreigner';

  const grdCd = (apiDetail?.basic?.mbrGrdCd || '').toUpperCase();
  const memberGrade: MemberGrade =
    grdCd === 'F' || member.memberGrade === 'Full'
      ? 'Full'
      : grdCd === 'G' || member.memberGrade === 'General'
        ? 'General'
        : 'Temporary';
  const isTemporary = memberGrade === 'Temporary';

  // The detail decides; the opening screen may not know the status (approval and trade popups)
  const statusValue: MemberStatus | undefined =
    member.memberGrade === 'Deleted' ? 'Deleted' : (memberDetailStatus(apiDetail) ?? member.status);
  const isDeleted = statusValue === 'Deleted';
  // Restore: until the retention end (deleted + 1 year), unless a request already waits for approval
  const retentionEnd = apiDetail?.deletion?.rtnEndDt || member.retentionEndDate;
  const withinRetention =
    !!retentionEnd && !dayjs(retentionEnd).isBefore(dayjs().startOf('day'), 'day');
  const restoreState: 'restorable' | 'pending' | 'expired' = apiDetail?.deletion?.restorable
    ? 'restorable'
    : withinRetention
      ? 'pending'
      : 'expired';
  const isLocked = statusValue === 'Locked';
  const isRejected = statusValue === 'Rejected';
  const memberSttsCd = (apiDetail?.basic?.mbrSttsCd || apiDetail?.mbrSttsCd || '').toUpperCase();
  const isSuspended = !isDeleted && memberSttsCd === 'B';
  const canSuspend = editable && statusValue === 'Active' && memberSttsCd === 'S';

  const channelCd = apiDetail?.basic?.mbrJoinChnlCd;
  const signUpChannel =
    channelCd === 'ON' ? 'Online' : channelCd === 'OFF' ? 'Offline' : member.signUpChannel || '-';

  const approvalDate = isTemporary
    ? '-'
    : formatDateHyphen(apiDetail?.basic?.aprvDt || member.approvalDate);
  const termsAgreementDate = formatDateHyphen(
    apiDetail?.basic?.trmsAgreDt || apiDetail?.basic?.aplyDt || member.applicationDate,
  );
  const staffInCharge = apiDetail?.basic?.officerNm || member.assignee || '-';
  const rejectionReason = apiDetail?.basic?.splmntRqstCn || '-';
  const paymentDeadline = formatDeadline(
    member.paymentDeadline || apiDetail?.basic?.mbrshpPayDueDt,
  );
  // Payment deadline (decided 2026-11-23): sign-up / re-application + 15 days, applications in Pending Approval only
  const hasPaymentDeadline =
    isTemporary && statusValue === 'Pending Approval' && paymentDeadline.text !== '-';

  const paymentHistoryRows = buildFeeHistoryRows(feePayments, apiDetail?.basic);

  // Account Info
  const loginId = apiDetail?.account?.lgnId || member.loginId || '-';
  const phonePrefix = apiDetail?.account?.intlTelnoNtnNo
    ? `${apiDetail.account.intlTelnoNtnNo} `
    : '';
  const phoneNumber = apiDetail?.account?.telno
    ? `${phonePrefix}${apiDetail.account.telno}`
    : member.phone || '-';
  const emailAddress = apiDetail?.account?.emlAddr || member.email || '-';
  // Not in the generated types yet (regenerate with `pnpm api:generate`)
  const faxNumber = (apiDetail?.account as { faxNo?: string } | undefined)?.faxNo || '-';

  // Individual / Foreigner ID Info
  const idType = apiDetail?.identity?.uiiSeNm || apiDetail?.identity?.uiiSeCd || '-';
  const isCmnd = (apiDetail?.identity?.uiiSeCd || '').toUpperCase() === 'CMND';
  const isPassport = (apiDetail?.identity?.uiiSeCd || '').toUpperCase() === 'PSPT';
  const idFiles =
    apiDetail?.identity?.files ||
    apiDetail?.files?.filter((f) =>
      ['ID_CARD_FRONT', 'ID_CARD_BACK', 'PASSPORT'].includes((f.docType || '').toUpperCase()),
    );

  // Organization Info
  const corp = apiDetail?.corporate;
  const legalRep = apiDetail?.legalRepresentative;
  const agent = apiDetail?.authorizedAgent;
  const poaFiles = apiDetail?.files?.filter(
    (f) => (f.docType || '').toUpperCase() === 'POWER_OF_ATTORNEY',
  );

  const handlePreviewFile = (file: MemberAttachmentDto) => {
    const url = file.previewUrl || file.downloadUrl;
    const fileName = file.fileNm || t('messages.member.detail.defaultFileName');
    if (url) {
      // The attachment API needs the bearer token: a plain window.open(url) is answered 401
      openAttachment(url, {
        onError: () => toast.error(t('messages.member.detail.openFileFailed', { fileName })),
      });
    } else {
      toast.info(t('messages.member.detail.previewUnavailable', { fileName }));
    }
  };

  const handleUnlock = () => {
    unlockMember(mbrNo, {
      onSuccess: () => {
        toast.success(t('messages.member.detail.unlocked'));
        onStatusChange?.(member.id, 'Active');
      },
      onError: () => {
        toast.error(t('messages.member.detail.unlockFailed'));
      },
    });
  };

  const handleSubmitSuspend = async () => {
    const reason = suspendReason.trim();
    if (!reason) {
      setSuspendReasonError(t('messages.member.detail.suspensionReasonRequired'));
      return;
    }
    try {
      await suspension.mutateAsync({ mbrNo, reason });
      toast.success(t('messages.member.detail.suspended'));
      setSuspendModalOpen(false);
      onSuspensionChange?.(member.id);
    } catch (error) {
      toast.error(errorMessage(error));
    }
  };

  const handleUnsuspend = () =>
    dialog.confirm({
      title: t('member.suspension.unsuspend'),
      content: t('messages.member.detail.unsuspendConfirm'),
      okText: t('member.suspension.unsuspend'),
      onOk: async () => {
        try {
          await suspension.mutateAsync({ mbrNo });
          toast.success(t('messages.member.detail.unsuspended'));
          onSuspensionChange?.(member.id);
        } catch (error) {
          toast.error(errorMessage(error));
        }
      },
    });

  const handleResendTempPassword = () => {
    resendPassword(mbrNo, {
      onSuccess: () => {
        toast.success(t('messages.member.detail.tempPasswordSent'));
      },
      onError: () => {
        toast.error(t('messages.member.detail.tempPasswordFailed'));
      },
    });
  };

  const handleOpenDelete = () => {
    setDeleteReason(
      hasPaymentDeadline && paymentDeadline.isOverdue
        ? t('messages.member.detail.deadlinePassedReason')
        : '',
    );
    setDeleteApprover(undefined);
    setDeleteModalOpen(true);
  };

  const handleSubmitDelete = async () => {
    if (!deleteReason.trim()) {
      toast.error(t('messages.member.detail.deleteReasonRequired'));
      return;
    }
    if (!deleteApprover) {
      toast.error(t('messages.member.detail.approverRequired'));
      return;
    }
    try {
      await deletion.mutateAsync({
        mbrNo,
        reason: deleteReason.trim(),
        approverEmpNo: deleteApprover,
      });
      toast.success(t('messages.member.detail.deletionRequested'));
      setDeleteModalOpen(false);
    } catch (error) {
      // MBR017 / MBR018 / E09 / request pending (409), MBR014 (not the officer in charge): the server says which
      toast.error(errorMessage(error));
    }
  };

  const handleOpenRestore = () => {
    setRestoreApprover(undefined);
    setRestoreModalOpen(true);
  };

  const handleSubmitRestore = async () => {
    if (!restoreApprover) {
      toast.error(t('messages.member.detail.approverRequired'));
      return;
    }
    try {
      await restoration.mutateAsync({ mbrNo, approverEmpNo: restoreApprover });
      toast.success(t('messages.member.detail.restorationRequested'));
      setRestoreModalOpen(false);
    } catch (error) {
      // Past one year, request already open, contact or Login ID (MBR019) reused, MBR014: the server says which
      toast.error(errorMessage(error));
    }
  };

  const pendingRestoration = apiDetail?.deletion?.pendingRestoration ?? null;
  const canDecideRestoration =
    !!pendingRestoration && apiDetail?.deletion?.canDecideRestoration === true;
  const deletionRequest = isDeleted ? null : (apiDetail?.deletionRequest ?? null);
  const canDecideDeletion = !!deletionRequest && apiDetail?.canDecideDeletion === true;
  // Until the detail loads the server has not said whether the member is deletable
  const deletable = apiDetail?.deletable === true;
  const deleteBlockedReason = deletable
    ? undefined
    : !apiDetail
      ? t('messages.member.detail.loadingDetails')
      : (apiDetail.deletionBlockCd && DELETION_BLOCK_REASONS[apiDetail.deletionBlockCd]) ||
        t('messages.member.detail.cannotDelete');

  /** Returns true once decided; the popup then closes so the refreshed list shows the new status. */
  const handleDecide = async (
    request: PendingRequest,
    approve: boolean,
    text: string,
    done: { approved: string; rejected: string },
  ): Promise<boolean> => {
    if (!request.atrzHstryId) return false;
    if (!approve && !text) {
      toast.error(t('messages.member.detail.rejectionReasonRequired'));
      return false;
    }
    try {
      await decideRequest.mutateAsync({
        atrzHstryId: request.atrzHstryId,
        approve,
        text,
      });
      toast.success(approve ? done.approved : done.rejected);
      // The popup shows the list row it was opened with: close it so the refreshed list shows the new status
      onClose();
      return true;
    } catch (error) {
      // e.g. past one year of the deletion the restoration is refused and nothing changes
      toast.error(errorMessage(error));
      return false;
    }
  };

  const sectionAccountNum = 3;
  const sectionNextNum = 4;

  return (
    <>
      <Popup
        open={visible}
        onCancel={onClose}
        width={1200}
        title={t('member.detail.title')}
        footer={null}
        className={styles.detailPopup}
      >
        <div className={styles.modalContent}>
          {/* Header */}
          <div className={styles.modalHeaderRow}>
            <h1 className={styles.modalTitle}>{t('member.detail.title')}</h1>
            {editable && isDeleted && restoreState === 'restorable' && (
              <ActionButton intent="secondary" appearance="filled" onClick={handleOpenRestore}>
                {t('member.detail.restore')}
              </ActionButton>
            )}
            {editable && isDeleted && restoreState !== 'restorable' && (
              <span className={styles.restoreHint}>
                {restoreState === 'pending'
                  ? t('messages.member.detail.restorePendingHint')
                  : t('messages.member.detail.restoreExpiredHint')}
              </span>
            )}
          </div>

          {isDeleted && pendingRestoration && (
            <PendingRequestPanel
              title={t('member.detail.restorationRequested')}
              request={pendingRestoration}
              canDecide={!readOnly && canDecideRestoration}
              approveText={t('member.detail.approveRestoration')}
              deciding={decideRequest.isPending}
              onDecide={(approve, text) =>
                handleDecide(pendingRestoration, approve, text, {
                  approved: t('messages.member.detail.memberRestored'),
                  rejected: t('messages.member.detail.restorationRejected'),
                })
              }
            />
          )}

          {deletionRequest && (
            <PendingRequestPanel
              title={t('member.detail.deletionRequested')}
              request={deletionRequest}
              canDecide={!readOnly && canDecideDeletion}
              approveText={t('member.detail.approveDeletion')}
              deciding={decideRequest.isPending}
              onDecide={(approve, text) =>
                handleDecide(deletionRequest, approve, text, {
                  approved: t('messages.member.detail.memberDeleted'),
                  rejected: t('messages.member.detail.deletionRejected'),
                })
              }
            />
          )}

          <LoadingSpinner spinning={isLoading}>
            <div className={styles.modalBodyScroll}>
              {/* ── 1. Basic Information ────────────────────────────────────── */}
              <div className={styles.section}>
                <SectionHeader no={1} title={t('member.form.basicInformation')} />
                <div className={styles.tableContainer}>
                  <table className={styles.detailTable}>
                    <DetailColumns />
                    <tbody>
                      <tr>
                        <td className={styles.labelCell}>{t('member.columns.memberCode')}</td>
                        <td className={styles.valueCell}>{mbrNo}</td>
                        <td className={styles.labelCell}>{t('member.columns.sgdnMemberCode')}</td>
                        <td className={styles.valueCell}>{sgdnMbrCode}</td>
                        <td className={styles.labelCell}>{t('member.columns.memberType')}</td>
                        <td className={styles.valueCell}>{t(`member.types.${memberType}`)}</td>
                      </tr>
                      <tr>
                        <td className={styles.labelCell}>{t('member.columns.memberGrade')}</td>
                        <td className={styles.valueCell}>{t(`member.grades.${memberGrade}`)}</td>
                        <td className={styles.labelCell}>{t('member.columns.status')}</td>
                        <td className={styles.valueCell}>
                          <div className={styles.inlineGroup}>
                            <span
                              className={`${styles.statusLabel} ${getStatusClass(statusValue)}`}
                            >
                              {statusValue ? t(`member.statuses.${statusValue}`) : '-'}
                            </span>
                            {editable && isLocked && (
                              <ActionButton
                                intent="quaternary"
                                appearance="outlined"
                                className={styles.statusActionBtn}
                                loading={isUnlocking}
                                onClick={handleUnlock}
                              >
                                {t('member.detail.unlock')}
                              </ActionButton>
                            )}
                            {canSuspend && (
                              <ActionButton
                                intent="quaternary"
                                appearance="outlined"
                                className={styles.statusActionBtn}
                                onClick={() => {
                                  setSuspendReason('');
                                  setSuspendReasonError('');
                                  setSuspendModalOpen(true);
                                }}
                              >
                                {t('member.suspension.suspend')}
                              </ActionButton>
                            )}
                            {editable && isSuspended && (
                              <ActionButton
                                intent="quaternary"
                                appearance="outlined"
                                className={styles.statusActionBtn}
                                loading={suspension.isPending}
                                onClick={handleUnsuspend}
                              >
                                {t('member.suspension.unsuspend')}
                              </ActionButton>
                            )}
                          </div>
                        </td>
                        <td className={styles.labelCell}>{t('member.columns.signUpChannel')}</td>
                        <td className={styles.valueCell}>
                          {signUpChannel === '-' ? '-' : t(`member.list.channels.${signUpChannel}`)}
                        </td>
                      </tr>
                      <tr>
                        <td className={styles.labelCell}>{t('member.columns.approvalDate')}</td>
                        <td className={styles.valueCell}>{approvalDate}</td>
                        <td className={styles.labelCell}>{t('member.form.termsAgreementDate')}</td>
                        <td className={styles.valueCell}>{termsAgreementDate}</td>
                        <td className={styles.labelCell}>{t('member.columns.staffInCharge')}</td>
                        <td className={styles.valueCell}>{staffInCharge}</td>
                      </tr>
                      {isRejected && (
                        <tr>
                          <td className={styles.labelCell}>{t('member.form.rejectionReason')}</td>
                          <td className={styles.valueCell} colSpan={5}>
                            {rejectionReason}
                          </td>
                        </tr>
                      )}
                      {isSuspended && (
                        <>
                          <tr>
                            <td className={styles.labelCell}>
                              {t('member.suspension.suspendedDate')}
                            </td>
                            <td className={styles.valueCell} colSpan={5}>
                              {apiDetail?.basic?.sspnDt
                                ? dayjs(apiDetail.basic.sspnDt).format('DD-MM-YYYY HH:mm')
                                : '-'}
                            </td>
                          </tr>
                          <tr>
                            <td className={styles.labelCell}>{t('member.suspension.reason')}</td>
                            <td className={styles.valueCell} colSpan={5}>
                              {apiDetail?.basic?.sspnRsn || '-'}
                            </td>
                          </tr>
                          <tr>
                            <td className={styles.labelCell}>
                              {t('member.suspension.processedBy')}
                            </td>
                            <td className={styles.valueCell} colSpan={5}>
                              {apiDetail?.basic?.sspnEmpNm || '-'}
                            </td>
                          </tr>
                        </>
                      )}
                      {hasPaymentDeadline && (
                        <tr>
                          <td className={styles.labelCell}>{t('member.detail.paymentDeadline')}</td>
                          <td className={styles.valueCell} colSpan={5}>
                            <span
                              className={
                                paymentDeadline.isDanger ? styles.deadlineDanger : undefined
                              }
                            >
                              {paymentDeadline.text}
                            </span>
                          </td>
                        </tr>
                      )}
                      {isDeleted && (
                        <>
                          <tr>
                            <td className={styles.labelCell}>
                              {t('member.detail.deletedRetentionDate')}
                            </td>
                            <td className={styles.valueCell} colSpan={5}>
                              {`${formatDateHyphen(apiDetail?.deletion?.delDt || member.deletedDate)} / ${formatDateHyphen(apiDetail?.deletion?.rtnEndDt || member.retentionEndDate)}`}
                            </td>
                          </tr>
                          <tr>
                            <td className={styles.labelCell}>
                              {t('member.detail.deletionReason')}
                            </td>
                            <td className={styles.valueCell} colSpan={5}>
                              {apiDetail?.deletion?.delRsn || '-'}
                            </td>
                          </tr>
                          <tr>
                            {/* Deletions since 2026-11-22 have no approver; the requester is the deleting officer */}
                            <td className={styles.labelCell}>
                              {t('member.detail.requesterApprover')}
                            </td>
                            <td className={styles.valueCell} colSpan={5}>
                              {`${apiDetail?.deletion?.requesterNm || '-'} / ${apiDetail?.deletion?.approverNm || '-'}`}
                            </td>
                          </tr>
                        </>
                      )}
                    </tbody>
                  </table>
                </div>
              </div>

              {/* ── 2. Membership Information ───────────────────────────────── */}
              <div className={styles.section}>
                <SectionHeader no={2} title={t('member.form.membershipInformation')} />
                <div className={styles.subSectionBlock}>
                  <div className={styles.subSectionTitle}>{t('member.form.paymentHistory')}</div>
                  <div className={styles.tableContainer}>
                    <table className={styles.historyTable}>
                      <colgroup>
                        <col className={styles.historyColNo} />
                        <col className={styles.historyColType} />
                        <col />
                        <col className={styles.historyColDate} />
                      </colgroup>
                      <thead>
                        <tr>
                          <th>{t('member.columns.no')}</th>
                          <th>{t('member.form.paymentType')}</th>
                          <th>{t('member.form.membershipPeriod')}</th>
                          <th>{t('member.form.paymentDate')}</th>
                        </tr>
                      </thead>
                      <tbody>
                        {paymentHistoryRows.map((row) => (
                          <tr key={row.no}>
                            <td className={styles.historyCellCenter}>{row.no}</td>
                            <td className={styles.historyCellLeft}>
                              {t(`member.memberships.${row.type}`)}
                            </td>
                            <td className={styles.historyCellLeft}>
                              <span className={styles.historyPeriodCell}>
                                <span
                                  className={
                                    row.isCurrent ? styles.historyPeriodCurrent : undefined
                                  }
                                >
                                  {`${row.startDate} ~ ${row.endDate}`}
                                </span>
                                {row.isCurrent && (
                                  <span className={styles.currentBadge}>
                                    {t('member.form.currentPeriod')}
                                  </span>
                                )}
                              </span>
                            </td>
                            <td className={styles.historyCellCenter}>{row.paymentDate}</td>
                          </tr>
                        ))}
                        {paymentHistoryRows.length === 0 && (
                          <tr>
                            <td colSpan={4} className={styles.emptyHistoryCell}>
                              {t('messages.member.form.noMembershipHistory')}
                            </td>
                          </tr>
                        )}
                      </tbody>
                    </table>
                  </div>
                </div>
              </div>

              {/* ── 3. Account Information ──────────────────────────────────── */}
              <div className={styles.section}>
                <SectionHeader
                  no={sectionAccountNum}
                  title={
                    isOrganization
                      ? t('member.form.accountInformationContact')
                      : t('member.form.accountInformation')
                  }
                  extra={
                    editable &&
                    apiDetail?.basic?.tempPasswordResendable && (
                      <ActionButton
                        intent="quaternary"
                        appearance="outlined"
                        className={styles.sectionActionBtn}
                        loading={isResending}
                        onClick={handleResendTempPassword}
                      >
                        {t('member.form.resendTempPassword')}
                      </ActionButton>
                    )
                  }
                />
                <div className={styles.tableContainer}>
                  <table className={styles.detailTable}>
                    <DetailColumns />
                    <tbody>
                      <tr>
                        <td className={styles.labelCell}>{t('member.columns.loginId')}</td>
                        <td className={styles.valueCell}>{loginId}</td>
                        <td className={styles.labelCell}>{t('member.columns.phone')}</td>
                        <td className={styles.valueCell}>{phoneNumber}</td>
                        <td className={styles.labelCell}>{t('member.form.emailAddress')}</td>
                        <td className={styles.valueCell}>{emailAddress}</td>
                      </tr>
                      <tr>
                        <td className={styles.labelCell}>{t('member.form.faxNumber')}</td>
                        <td className={styles.valueCell}>{faxNumber}</td>
                        <td className={styles.labelCell} />
                        <td className={styles.valueCell} />
                        <td className={styles.labelCell} />
                        <td className={styles.valueCell} />
                      </tr>
                    </tbody>
                  </table>
                </div>
              </div>

              {/* ── Individual / Foreigner Sections ─────────────────────────── */}
              {!isOrganization ? (
                <>
                  <div className={styles.section}>
                    <SectionHeader no={sectionNextNum} title={t('member.form.idCardInformation')} />
                    <div className={styles.tableContainer}>
                      <table className={styles.detailTable}>
                        <DetailColumns />
                        <tbody>
                          <tr>
                            <td className={styles.labelCell}>{t('member.form.fullName')}</td>
                            <td className={styles.valueCell}>
                              {apiDetail?.identity?.fullNm || member.memberName || '-'}
                            </td>
                            <td className={styles.labelCell}>{t('member.form.dateOfBirth')}</td>
                            <td className={styles.valueCell}>
                              {formatDateHyphen(apiDetail?.identity?.brdt)}
                            </td>
                            <td className={styles.labelCell}>{t('member.form.gender')}</td>
                            <td className={styles.valueCell}>
                              {apiDetail?.identity?.gndrCd === 'F'
                                ? t('member.form.female')
                                : apiDetail?.identity?.gndrCd === 'M'
                                  ? t('member.form.male')
                                  : '-'}
                            </td>
                          </tr>
                          <tr>
                            <td className={styles.labelCell}>{t('member.form.nationality')}</td>
                            <td className={styles.valueCell}>
                              {apiDetail?.identity?.ntnCd === 'VNM'
                                ? t('member.form.vietnamese')
                                : apiDetail?.identity?.ntnCd || '-'}
                            </td>
                            <td className={styles.labelCell}>{t('member.form.idCardType')}</td>
                            <td className={styles.valueCell}>{idType}</td>
                            <td className={styles.labelCell}>{t('member.form.idCardNumber')}</td>
                            <td className={styles.valueCell}>
                              {apiDetail?.identity?.uiiNo || apiDetail?.identity?.rawUiiNo || '-'}
                            </td>
                          </tr>
                          <tr>
                            <td className={styles.labelCell}>
                              {t('member.form.issuingAuthority')}
                            </td>
                            <td className={styles.valueCell}>
                              {apiDetail?.identity?.uiiIssuInstNm || '-'}
                            </td>
                            <td className={styles.labelCell}>{t('member.form.issueDate')}</td>
                            <td className={styles.valueCell}>
                              {formatDateHyphen(apiDetail?.identity?.uiiIssuDt)}
                            </td>
                            {!isCmnd ? (
                              <>
                                <td className={styles.labelCell}>{t('member.form.expiryDate')}</td>
                                <td className={styles.valueCell}>
                                  {formatDateHyphen(apiDetail?.identity?.uiiExpryDt)}
                                </td>
                              </>
                            ) : (
                              <td className={styles.valueCell} colSpan={2} />
                            )}
                          </tr>
                          <AttachmentRows files={idFiles} onPreview={handlePreviewFile} />
                        </tbody>
                      </table>
                    </div>
                  </div>

                  <div className={styles.section}>
                    <SectionHeader
                      no={sectionNextNum + 1}
                      title={t('member.form.addressInformation')}
                    />
                    <div className={styles.sectionBody}>
                      {isForeigner && isPassport ? (
                        apiDetail?.currentAddress?.mctpvNm ? (
                          <AddressTable
                            title={t('member.form.vietnamAddress')}
                            address={apiDetail.currentAddress}
                          />
                        ) : (
                          <div className={styles.subSectionBlock}>
                            <div className={styles.subSectionTitle}>
                              {t('member.form.overseasAddress')}
                            </div>
                            <div className={styles.tableContainer}>
                              <table className={styles.detailTable}>
                                <DetailColumns />
                                <tbody>
                                  <tr>
                                    <td className={styles.labelCell}>{t('member.form.address')}</td>
                                    <td className={styles.valueCell} colSpan={5}>
                                      {apiDetail?.permanentAddress?.daddr ||
                                        apiDetail?.currentAddress?.daddr ||
                                        '-'}
                                    </td>
                                  </tr>
                                </tbody>
                              </table>
                            </div>
                          </div>
                        )
                      ) : isPassport ? (
                        <AddressTable
                          title={t('member.form.placeOfOrigin')}
                          address={apiDetail?.originAddress}
                        />
                      ) : (
                        <>
                          <AddressTable
                            title={t('member.form.placeOfResidence')}
                            address={apiDetail?.currentAddress}
                          />
                          <AddressTable
                            title={t('member.form.placeOfOrigin')}
                            address={apiDetail?.originAddress}
                          />
                        </>
                      )}
                    </div>
                  </div>
                </>
              ) : (
                /* ── Organization Sections ───────────────────────────────────── */
                <>
                  <div className={styles.section}>
                    <SectionHeader no={4} title={t('member.form.companyInformation')} />
                    <div className={styles.sectionBody}>
                      <div className={styles.tableContainer}>
                        <table className={styles.detailTable}>
                          <DetailColumns />
                          <tbody>
                            <tr>
                              <td className={styles.labelCell}>
                                {t('member.columns.companyName')}
                              </td>
                              <td className={styles.valueCell}>
                                {corp?.orgnzNm || member.companyName || '-'}
                              </td>
                              <td className={styles.labelCell}>
                                {t('member.form.charterCapital')}
                              </td>
                              <td className={styles.valueCell}>
                                {corp?.chrtrCptlAmt !== undefined
                                  ? `${corp.chrtrCptlAmt.toLocaleString('vi-VN')} VND`
                                  : '-'}
                              </td>
                              <td className={styles.labelCell}>
                                {t('member.form.legalDocumentType')}
                              </td>
                              <td className={styles.valueCell}>
                                {corp?.lglDcmntSeNm || corp?.lglDcmntSeCd || '-'}
                              </td>
                            </tr>
                            <tr>
                              <td className={styles.labelCell}>
                                {t('member.form.enterpriseCode')}
                              </td>
                              <td className={styles.valueCell}>
                                {corp?.mstNo || corp?.rawMstNo || '-'}
                              </td>
                              <td className={styles.labelCell}>
                                {t('member.form.issuingAuthority')}
                              </td>
                              <td className={styles.valueCell}>{corp?.issuInstNm || '-'}</td>
                              <td className={styles.labelCell}>{t('member.form.issueDate')}</td>
                              <td className={styles.valueCell}>{formatDateHyphen(corp?.issuDt)}</td>
                            </tr>
                            {corp?.lglDcmntSeCd === 'I' && (
                              <tr>
                                <td className={styles.labelCell}>{t('member.form.projectCode')}</td>
                                <td className={styles.valueCell} colSpan={5}>
                                  {corp?.orgnzBrno || '-'}
                                </td>
                              </tr>
                            )}
                          </tbody>
                        </table>
                      </div>
                      <AddressTable
                        title={t('member.form.companyAddress')}
                        address={corp?.headOfficeAddress}
                        files={corp?.files}
                        onPreview={handlePreviewFile}
                      />
                    </div>
                  </div>

                  <div className={styles.section}>
                    <SectionHeader no={5} title={t('member.form.legalRepInformation')} />
                    <div className={styles.sectionBody}>
                      <div className={styles.tableContainer}>
                        <table className={styles.detailTable}>
                          <DetailColumns />
                          <tbody>
                            <tr>
                              <td className={styles.labelCell}>{t('member.form.fullName')}</td>
                              <td className={styles.valueCell}>{legalRep?.fullNm || '-'}</td>
                              <td className={styles.labelCell}>{t('member.form.position')}</td>
                              <td className={styles.valueCell} colSpan={3}>
                                {legalRep?.jbpsNm || '-'}
                              </td>
                            </tr>
                            <tr>
                              <td className={styles.labelCell}>{t('member.form.idCardType')}</td>
                              <td className={styles.valueCell}>{legalRep?.uiiSeCd || '-'}</td>
                              <td className={styles.labelCell}>{t('member.form.idCardNumber')}</td>
                              <td className={styles.valueCell}>
                                {legalRep?.uiiNo || legalRep?.rawUiiNo || '-'}
                              </td>
                              <td className={styles.labelCell}>
                                {t('member.form.issuingAuthority')}
                              </td>
                              <td className={styles.valueCell}>{legalRep?.issuInstNm || '-'}</td>
                            </tr>
                            <tr>
                              <td className={styles.labelCell}>{t('member.form.issueDate')}</td>
                              <td
                                className={styles.valueCell}
                                colSpan={(legalRep?.uiiSeCd || '').toUpperCase() === 'CMND' ? 5 : 1}
                              >
                                {formatDateHyphen(legalRep?.issuDt)}
                              </td>
                              {(legalRep?.uiiSeCd || '').toUpperCase() !== 'CMND' && (
                                <>
                                  <td className={styles.labelCell}>
                                    {t('member.form.expiryDate')}
                                  </td>
                                  <td className={styles.valueCell} colSpan={3}>
                                    {formatDateHyphen(legalRep?.expryDt)}
                                  </td>
                                </>
                              )}
                            </tr>
                            <AttachmentRows files={legalRep?.files} onPreview={handlePreviewFile} />
                          </tbody>
                        </table>
                      </div>
                      <AddressTable
                        title={t('member.form.legalRepAddress')}
                        address={legalRep?.address}
                      />
                    </div>
                  </div>

                  <div className={styles.section}>
                    <SectionHeader no={6} title={t('member.form.contactPersonInformation')} />
                    <div className={styles.sectionBody}>
                      <div className={styles.tableContainer}>
                        <table className={styles.detailTable}>
                          <DetailColumns />
                          <tbody>
                            <tr>
                              <td className={styles.labelCell}>
                                {t('member.form.appliedByLegalRep')}
                              </td>
                              <td className={styles.valueCell} colSpan={agent ? 1 : 5}>
                                {apiDetail?.selfApplyYn === 'Y' || apiDetail?.selfApplyYn === 'N'
                                  ? t(`member.form.appliedValues.${apiDetail.selfApplyYn}`)
                                  : apiDetail?.selfApplyYn || '-'}
                              </td>
                              {agent && (
                                <>
                                  <td className={styles.labelCell}>{t('member.form.fullName')}</td>
                                  <td className={styles.valueCell} colSpan={3}>
                                    {agent.fullNm || '-'}
                                  </td>
                                </>
                              )}
                            </tr>
                            {agent && (
                              <>
                                <tr>
                                  <td className={styles.labelCell}>
                                    {t('member.form.idCardType')}
                                  </td>
                                  <td className={styles.valueCell}>{agent.uiiSeCd || '-'}</td>
                                  <td className={styles.labelCell}>
                                    {t('member.form.idCardNumber')}
                                  </td>
                                  <td className={styles.valueCell}>
                                    {agent.uiiNo || agent.rawUiiNo || '-'}
                                  </td>
                                  <td className={styles.labelCell}>
                                    {t('member.form.issuingAuthority')}
                                  </td>
                                  <td className={styles.valueCell}>{agent.issuInstNm || '-'}</td>
                                </tr>
                                <tr>
                                  <td className={styles.labelCell}>{t('member.form.issueDate')}</td>
                                  <td className={styles.valueCell}>
                                    {formatDateHyphen(agent.issuDt)}
                                  </td>
                                  <td className={styles.labelCell}>
                                    {t('member.form.expiryDate')}
                                  </td>
                                  <td className={styles.valueCell} colSpan={3}>
                                    {formatDateHyphen(agent.expryDt)}
                                  </td>
                                </tr>
                              </>
                            )}
                          </tbody>
                        </table>
                      </div>
                      {(agent?.address || (agent?.files && agent.files.length > 0)) && (
                        <AddressTable
                          title={t('member.form.contactPersonAddress')}
                          address={agent?.address}
                          files={agent?.files}
                          onPreview={handlePreviewFile}
                        />
                      )}
                    </div>
                  </div>

                  {poaFiles && poaFiles.length > 0 && (
                    <div className={styles.section}>
                      <SectionHeader no={7} title={t('member.form.powerOfAttorney')} />
                      <div className={styles.tableContainer}>
                        <table className={styles.detailTable}>
                          <DetailColumns />
                          <tbody>
                            <AttachmentRows files={poaFiles} onPreview={handlePreviewFile} />
                          </tbody>
                        </table>
                      </div>
                    </div>
                  )}
                </>
              )}
            </div>
          </LoadingSpinner>

          {/* Fixed Bottom Footer */}
          <div className={styles.footerActions}>
            {editable && !isDeleted && (
              <AppTooltip variant="default" description={deleteBlockedReason}>
                {/* A disabled button fires no mouse events: the wrapper keeps the tooltip working */}
                <span className={styles.deleteTrigger}>
                  <ActionButton
                    intent="danger"
                    appearance="filled"

                    disabled={!deletable}
                    onClick={handleOpenDelete}
                  >
                    {t('common.delete')}
                  </ActionButton>
                </span>
              </AppTooltip>
            )}
            <div className={styles.footerRight}>
              <ActionButton intent="primary" appearance="outlined" onClick={onClose}>
                {readOnly ? t('messages.dialog.close') : t('common.cancel')}
              </ActionButton>
              {editable && !isDeleted && (
                <ActionButton
                  intent="primary"
                  appearance="filled"

                  onClick={() => onEdit?.({ ...member, status: statusValue ?? member.status })}
                >
                  {t('common.edit')}
                </ActionButton>
              )}
            </div>
          </div>
        </div>
      </Popup>

      {/* Suspend Member (VPA030100P04): applies at once, without approval */}
      <Popup
        open={suspendModalOpen}
        width={700}
        title={t('member.suspension.title')}
        onCancel={() => setSuspendModalOpen(false)}
        footer={null}
        className={styles.actionPopup}
      >
        <div className={styles.actionModalContent}>
          <h1 className={styles.actionModalTitle}>{t('member.suspension.title')}</h1>
          <div className={`${styles.actionDescription} whitespace-pre-line`}>
            {t('messages.member.detail.suspendNotice')}
          </div>
          <div className={styles.tableContainer}>
            <table className={styles.detailTable}>
              <colgroup>
                <col className={styles.actionLabelCol} />
                <col />
              </colgroup>
              <tbody>
                <tr>
                  <td className={styles.actionLabelCell}>{t('member.suspension.reason')} *</td>
                  <td className={styles.actionValueCell}>
                    <div className={styles.reasonFieldWrap}>
                      <TextArea
                        maxLength={500}
                        status={suspendReasonError ? 'error' : undefined}
                        placeholder={t('member.suspension.reasonPlaceholder')}
                        className={styles.reasonTextarea}
                        value={suspendReason}
                        onChange={(e) => {
                          setSuspendReason(e.target.value);
                          setSuspendReasonError('');
                        }}
                      />
                      <div className={styles.charCounter}>
                        <strong>{suspendReason.length}</strong> / 500
                      </div>
                      {suspendReasonError && (
                        <div className={styles.fieldError}>{suspendReasonError}</div>
                      )}
                    </div>
                  </td>
                </tr>
              </tbody>
            </table>
          </div>
          <div className={styles.actionModalFooter}>
            <ActionButton
              intent="primary"
              appearance="outlined"
              onClick={() => setSuspendModalOpen(false)}
            >
              {t('messages.dialog.cancel')}
            </ActionButton>
            <ActionButton
              intent="danger"
              appearance="filled"
              loading={suspension.isPending}
              onClick={() => void handleSubmitSuspend()}
            >
              {t('member.suspension.suspend')}
            </ActionButton>
          </div>
        </div>
      </Popup>

      {/* Deletion Request Popup (C04): the chosen approver deletes; soft delete, the data is kept for reporting */}
      <Popup
        open={deleteModalOpen}
        title={t('member.detail.requestDeletionTitle')}
        onCancel={() => setDeleteModalOpen(false)}
        onConfirm={handleSubmitDelete}
        confirmText={t('member.detail.requestDeletion')}
        cancelText={t('common.cancel')}
        confirmLoading={deletion.isPending}
        confirmDanger
        footerAlign="right"
      >
        <div className="flex flex-col gap-3">
          <div>
            <div className="mb-1 font-medium">{t('member.detail.deletionReason')} *</div>
            <TextArea
              rows={3}
              maxLength={500}
              showCount
              placeholder={t('member.detail.deletionReasonPlaceholder')}
              value={deleteReason}
              onChange={(e) => setDeleteReason(e.target.value)}
            />
          </div>
          <div>
            <div className="mb-1 font-medium">{t('member.detail.approver')} *</div>
            <AppSelect<string>
              className="w-full"
              placeholder={t('member.detail.selectApprover')}
              loading={isLoadingDeleteApprovers}
              value={deleteApprover}
              onChange={setDeleteApprover}
              options={approverOptions(deleteApprovers)}
            />
          </div>
          <div className={styles.deleteNotice}>{t('messages.member.detail.deleteNotice')}</div>
        </div>
      </Popup>

      {/* Restoration Request Popup (C05): approved by the chosen approver, within one year of the deletion */}
      <Popup
        open={restoreModalOpen}
        title={t('member.detail.requestRestorationTitle')}
        onCancel={() => setRestoreModalOpen(false)}
        onConfirm={handleSubmitRestore}
        confirmText={t('member.detail.requestRestoration')}
        cancelText={t('common.cancel')}
        confirmLoading={restoration.isPending}
        footerAlign="right"
      >
        <div className="flex flex-col gap-3">
          <div className={styles.deleteNotice}>
            {t('messages.member.detail.restoreNotice', {
              date: formatDateHyphen(apiDetail?.deletion?.rtnEndDt || member.retentionEndDate),
            })}
          </div>
          <div>
            <div className="mb-1 font-medium">{t('member.detail.approver')} *</div>
            <AppSelect<string>
              className="w-full"
              placeholder={t('member.detail.selectApprover')}
              loading={isLoadingApprovers}
              value={restoreApprover}
              onChange={setRestoreApprover}
              options={approverOptions(restoreApprovers)}
            />
          </div>
        </div>
      </Popup>
    </>
  );
}
