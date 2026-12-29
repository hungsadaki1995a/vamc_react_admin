import { useState } from "react";
import { useTranslation } from "react-i18next";
import dayjs from "dayjs";
import { paperclip } from "@/assets/images";
import ActionButton from "@/components/common/actions/ActionButton";
import AppTooltip from "@/components/common/tooltip/AppTooltip";
import LoadingSpinner from "@/components/common/loading/LoadingSpinner";
import Popup from "@/components/common/popup/Popup";
import AppSelect from "@/components/inputs/AppSelect";
import TextArea from "@/components/inputs/TextArea";
import { useNotify } from "@/hooks/use-notify";
import { useMenuPermission } from "@/hooks/use-menu-permission";
import { errorMessage } from "@/utils/system-utils";
import type {
  MemberAddressDto,
  MemberAttachmentDto,
  MemberDetailResponse,
  PendingRequest,
} from "@/api/generated/types.gen";
import type { ApprovalCandidate } from "@/api/member/member-approval-api";
import { DELETION_BLOCK_REASONS } from "@/api/member/member-deletion-api";

import type { MemberItem, MemberStatus } from "./member.types";
import { buildFeeHistoryRows } from "./member-fee-history";
import { useMemberFeePayments } from "./use-member-fee";
import {
  useMemberDetail,
  useUnlockMember,
  useSuspendMember,
  useUnsuspendMember,
  useResendTempPassword,
  useOpenAttachment,
} from "./use-members";
import {
  useDecideMemberRequest,
  useDeletionApprovers,
  useRequestMemberDeletion,
  useRequestMemberRestoration,
  useRestorationApprovers,
} from "./use-member-deletion";
import { useSuspendMember, useUnsuspendMember } from "./use-member-suspension";
import styles from "./member-detail-modal.module.scss";

interface MemberDetailModalProps {
  visible: boolean;
  member: MemberItem | null;
  canWrite?: boolean;
  onClose: () => void;
  onStatusChange?: (
    memberId: string,
    newAccountStatus: MemberItem["accountStatus"],
  ) => void;
  onMemberStatusChange?: (memberId: string, nextStatus: MemberStatus) => void;
  onApprovalChange?: (
    memberId: string,
    newApprovalStatus: MemberItem["approvalStatus"],
  ) => void;
  onEdit?: (member: MemberItem) => void;
}

function formatDateHyphen(val?: string, fallback = "-"): string {
  if (!val || val === "-") return fallback;
  if (/^\d{2}-\d{2}-\d{4}$/.test(val)) return val;
  if (/^\d{2}\/\d{2}\/\d{4}$/.test(val)) return val.replace(/\//g, "-");
  const d = dayjs(val);
  return d.isValid() ? d.format("DD-MM-YYYY") : val;
}

function formatDateTimeHyphen(val?: string, fallback = "-"): string {
  if (!val || val === "-") return fallback;
  if (/^\d{2}-\d{2}-\d{4} \d{2}:\d{2}/.test(val)) return val.slice(0, 16);
  if (/^\d{2}\/\d{2}\/\d{4} \d{2}:\d{2}/.test(val))
    return val.slice(0, 16).replace(/\//g, "-");
  const d = dayjs(val);
  return d.isValid() ? d.format("DD-MM-YYYY HH:mm") : val;
}

function formatDeadline(val?: string): { text: string; isDanger: boolean } {
  const formatted = formatDateHyphen(val);
  if (formatted === "-") return { text: "-", isDanger: false };
  const [d, m, y] = formatted.split("-");
  const target = dayjs(`${y}-${m}-${d}`);
  if (!target.isValid()) return { text: formatted, isDanger: false };
  const diffDays = target.startOf("day").diff(dayjs().startOf("day"), "day");
  const label = diffDays >= 0 ? `D-${diffDays}` : `D+${Math.abs(diffDays)}`;
  return { text: `${formatted} (${label})`, isDanger: diffDays <= 3 };
}

function resolveMemberStatus(
  apiDetail: MemberDetailResponse | null | undefined,
  member: MemberItem,
): MemberStatus {
  if (apiDetail?.deletion) return "Deleted";
  const mbrSttsCd = (
    apiDetail?.basic?.mbrSttsCd ||
    apiDetail?.mbrSttsCd ||
    ""
  ).toUpperCase();
  const acntSttsCd = (
    apiDetail?.basic?.acntSttsCd ||
    apiDetail?.acntSttsCd ||
    ""
  ).toUpperCase();
  if (mbrSttsCd === "D") return "Deleted";
  if (mbrSttsCd === "B" || acntSttsCd === "SUSPENDED") return "Suspended";
  if (mbrSttsCd === "L" || acntSttsCd === "LOCKED") return "Locked";
  if (mbrSttsCd === "R") return "Rejected";
  if (mbrSttsCd === "U") return "Supplement Requested";
  if (mbrSttsCd === "P") return "Pending Approval";
  if (mbrSttsCd === "S" || acntSttsCd === "ACTIVE") return "Active";
  if (member.memberGrade === "Deleted" || member.status === "Deleted")
    return "Deleted";
  return member.status || "Active";
}

function approverOptions(approvers: ApprovalCandidate[]) {
  return approvers.map((a) => ({
    value: a.empNo,
    label: `${a.empNm} (${a.empNo})${a.roleNm ? ` · ${a.roleNm}` : ""}`,
  }));
}

function getStatusClass(status: MemberStatus): string {
  if (status === "Active") return styles.statusActive;
  if (status === "Pending Approval" || status === "Supplement Requested")
    return styles.statusPending;
  if (status === "Rejected") return styles.statusRejected;
  if (status === "Suspended") return styles.statusSuspended;
  if (status === "Deleted") return styles.statusDeleted;
  return styles.statusLocked;
}

/** Shared 6-column grid so label/value borders align across every section table (Figma 1:3789). */
function DetailTableColGroup() {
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
  const [text, setText] = useState("");
  const decide = async (approve: boolean) => {
    if (await onDecide(approve, text.trim())) setText("");
  };
  return (
    <div className={styles.restorePanel}>
      <div>
        <strong>{title}</strong>
        {` by ${request.requesterNm || request.requesterEmpNo || "-"}`}
        {request.requestedAt
          ? ` on ${dayjs(request.requestedAt).format("DD-MM-YYYY HH:mm")}`
          : ""}
        {` · approver ${request.approverNm || request.approverEmpNo || "-"}`}
      </div>
      {canDecide && (
        <div className={styles.restoreDecision}>
          <TextArea
            rows={2}
            maxLength={500}
            placeholder="Comment (required to reject)"
            value={text}
            onChange={(e) => setText(e.target.value)}
          />
          <div className={styles.restoreDecisionButtons}>
            <ActionButton
              action="cancel"
              disabled={deciding}
              onClick={() => void decide(false)}
            >
              Reject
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

function AttachmentList({
  files,
  onPreview,
}: {
  files: MemberAttachmentDto[];
  onPreview: (file: MemberAttachmentDto) => void;
}) {
  return (
    <div className={styles.attachmentsList}>
      {files.map((file, idx) => (
        <a
          key={file.fileUnqId || idx}
          href={file.previewUrl || file.downloadUrl || "#"}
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
          <span>{file.fileNm || "Attachment"}</span>
        </a>
      ))}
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
  if (!files || files.length === 0) return null;
  return (
    <tr>
      <td className={styles.labelCell}>Attachments</td>
      <td className={styles.valueCell} colSpan={5}>
        <AttachmentList files={files} onPreview={onPreview} />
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
  return (
    <div className={styles.subSectionBlock}>
      <div className={styles.subSectionTitle}>{title}</div>
      <div className={styles.tableContainer}>
        <table className={styles.detailTable}>
          <DetailTableColGroup />
          <tbody>
            <tr>
              <td className={styles.labelCell}>Province / City</td>
              <td className={styles.valueCell}>{address?.mctpvNm || "-"}</td>
              <td className={styles.labelCell}>District</td>
              <td className={styles.valueCell} colSpan={3}>
                {address?.distNm || "-"}
              </td>
            </tr>
            <tr>
              <td className={styles.labelCell}>Detailed Address</td>
              <td className={styles.valueCell} colSpan={5}>
                {address?.daddr || "-"}
              </td>
            </tr>
            {files && files.length > 0 && onPreview && (
              <AttachmentRows files={files} onPreview={onPreview} />
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}

export default function MemberDetailModal({
  visible,
  member,
  canWrite = true,
  onClose,
  onStatusChange,
  onMemberStatusChange,
  onEdit,
}: MemberDetailModalProps) {
  const { t } = useTranslation();
  const { toast, dialog } = useNotify();
  const { canWrite } = useMenuPermission();

  // Sub-modals state
  const [deleteModalOpen, setDeleteModalOpen] = useState(false);
  const [deleteReason, setDeleteReason] = useState("");
  const [deleteApprover, setDeleteApprover] = useState<string | undefined>();

  const [restoreModalOpen, setRestoreModalOpen] = useState(false);
  const [restoreApprover, setRestoreApprover] = useState<string | undefined>();

  // Suspend (VPA030100P04 / I03) & Unsuspend (C06 / I04)
  const [suspendModalOpen, setSuspendModalOpen] = useState(false);
  const [suspendReason, setSuspendReason] = useState("");
  const [suspendReasonError, setSuspendReasonError] = useState("");
  const [unsuspendModalOpen, setUnsuspendModalOpen] = useState(false);

  const { data: apiDetail, isLoading } = useMemberDetail(
    member?.memberCode,
    visible,
  );
  const { mutate: unlockMember, isPending: isUnlocking } = useUnlockMember();
  const { mutateAsync: suspendMember, isPending: isSuspending } =
    useSuspendMember();
  const { mutateAsync: unsuspendMember, isPending: isUnsuspending } =
    useUnsuspendMember();
  const { mutate: openAttachment } = useOpenAttachment();
  const { mutate: resendPassword, isPending: isResending } =
    useResendTempPassword();
  const suspend = useSuspendMember();
  const unsuspend = useUnsuspendMember();
  // Decided 2026-11-23: the Staff in Charge requests the deletion, the chosen approver decides
  const deletion = useRequestMemberDeletion();
  const { data: deleteApprovers = [], isFetching: isLoadingDeleteApprovers } =
    useDeletionApprovers(deleteModalOpen);
  // Decided 2026-11-23: restore within one year of the deletion, through the chosen approver (C05)
  const restoration = useRequestMemberRestoration();
  const { data: restoreApprovers = [], isFetching: isLoadingApprovers } =
    useRestorationApprovers(restoreModalOpen);
  // The approver decides a pending deletion / restoration here: there is no separate approval inbox screen
  const decideRequest = useDecideMemberRequest();
  // Every payment, newest first (Q-M7); one row from the current period while the server keeps no history
  const { data: feePayments } = useMemberFeePayments(
    visible && member ? member.memberCode : null,
  );

  if (!member) return null;

  const mbrNo =
    apiDetail?.basic?.mbrNo || apiDetail?.mbrNo || member.memberCode;
  const sgdnMbrCode =
    apiDetail?.basic?.sgdnMbrCd || member.sgdnMemberCode || "-";

  const typeCd = (
    apiDetail?.basic?.mbrTypeCd ||
    apiDetail?.mbrTypeCd ||
    ""
  ).toUpperCase();
  const memberTypeLabel =
    typeCd === "O" || member.memberType === "Organization"
      ? "Organization"
      : typeCd === "F" || member.memberType === "Foreigner"
        ? "Foreigner"
        : "Individual";
  const isOrganization = memberTypeLabel === "Organization";
  const isForeigner = memberTypeLabel === "Foreigner";

  const grdCd = (apiDetail?.basic?.mbrGrdCd || "").toUpperCase();
  const memberGradeLabel =
    grdCd === "F" || member.memberGrade === "Full"
      ? "Full Member"
      : grdCd === "G" || member.memberGrade === "General"
        ? "General Member"
        : "Temporary Member";
  const isTemporary = memberGradeLabel === "Temporary Member";

  const statusValue = resolveMemberStatus(apiDetail, member);
  const isActive = statusValue === "Active";
  const isLocked = statusValue === "Locked";
  const isSuspended = statusValue === "Suspended";
  const isRejected = statusValue === "Rejected";
  const isDeleted = statusValue === "Deleted";

  // Restore: until the retention end (deleted + 1 year), unless a request already waits for approval
  const retentionEnd = apiDetail?.deletion?.rtnEndDt || member.retentionEndDate;
  const withinRetention =
    !!retentionEnd &&
    !dayjs(retentionEnd).isBefore(dayjs().startOf("day"), "day");
  const restoreState: "restorable" | "pending" | "expired" = apiDetail?.deletion
    ?.restorable
    ? "restorable"
    : withinRetention
      ? "pending"
      : "expired";

  const signUpChannel = member.signUpChannel || "-";
  const isOffline = signUpChannel === "Offline";

  const approvalDate = isTemporary
    ? "-"
    : formatDateHyphen(apiDetail?.basic?.aprvDt || member.approvalDate);
  const termsAgreementDate = formatDateHyphen(
    apiDetail?.basic?.aplyDt || member.applicationDate,
  );
  const staffInCharge = apiDetail?.basic?.officerNm || member.assignee || "-";
  const rejectionReason = apiDetail?.basic?.splmntRqstCn || "-";
  const paymentDeadline = formatDeadline(
    member.paymentDeadline || apiDetail?.basic?.mbrshpPayDueDt,
  );
  // Payment deadline (decided 2026-11-23): sign-up / re-application + 15 days, applications in Pending Approval only
  const hasPaymentDeadline =
    isTemporary &&
    statusValue === "Pending Approval" &&
    paymentDeadline.text !== "-";

  const paymentHistoryRows = buildFeeHistoryRows(feePayments, apiDetail?.basic);

  // Account Info
  const loginId = apiDetail?.account?.lgnId || member.loginId || "-";
  const phonePrefix = apiDetail?.account?.intlTelnoNtnNo
    ? `${apiDetail.account.intlTelnoNtnNo} `
    : "";
  const phoneNumber = apiDetail?.account?.telno
    ? `${phonePrefix}${apiDetail.account.telno}`
    : member.phone || "-";
  const emailAddress = apiDetail?.account?.emlAddr || member.email || "-";

  // Individual / Foreigner ID Info
  const idType =
    apiDetail?.identity?.uiiSeNm || apiDetail?.identity?.uiiSeCd || "-";
  const isCmnd = (apiDetail?.identity?.uiiSeCd || "").toUpperCase() === "CMND";
  const isPassport =
    (apiDetail?.identity?.uiiSeCd || "").toUpperCase() === "PSPT";
  const idFiles =
    apiDetail?.identity?.files ||
    apiDetail?.files?.filter((f) =>
      ["ID_CARD_FRONT", "ID_CARD_BACK", "PASSPORT"].includes(
        (f.docType || "").toUpperCase(),
      ),
    );

  // Organization Info
  const corp = apiDetail?.corporate;
  const legalRep = apiDetail?.legalRepresentative;
  const agent = apiDetail?.authorizedAgent;
  const poaFiles = apiDetail?.files?.filter(
    (f) => (f.docType || "").toUpperCase() === "POWER_OF_ATTORNEY",
  );

  const charterCapitalText =
    corp?.chrtrCptlAmt !== undefined
      ? `${corp.chrtrCptlAmt.toLocaleString("vi-VN")} ${corp.crncCd || "VND"}`
      : "-";

  const handlePreviewFile = (file: MemberAttachmentDto) => {
    const url = file.previewUrl || file.downloadUrl;
    const fileName = file.fileNm || t("messages.member.detail.defaultFileName");
    if (url) {
      // The attachment API needs the bearer token: a plain window.open(url) is answered 401
      openAttachment(url, {
        onError: () =>
          toast.error(t("messages.member.detail.openFileFailed", { fileName })),
      });
    } else {
      toast.info(t("messages.member.detail.previewUnavailable", { fileName }));
    }
  };

  const handleUnlock = () => {
    unlockMember(mbrNo, {
      onSuccess: () => {
        toast.success(t("messages.member.detail.unlocked"));
        onStatusChange?.(member.id, "Active");
        onMemberStatusChange?.(member.id, "Active");
      },
      onError: () => {
        toast.error(t("messages.member.detail.unlockFailed"));
      },
    });
  };

  const handleOpenSuspend = () => {
    setSuspendReason("");
    setSuspendReasonError("");
    setSuspendModalOpen(true);
  };

  const handleSubmitSuspend = async () => {
    const trimmed = suspendReason.trim();
    if (!trimmed) {
      setSuspendReasonError(t("messages.member.detail.suspendReasonRequired"));
      return;
    }
    try {
      await suspendMember({ mbrNo, reason: trimmed });
      toast.success(t("messages.member.detail.suspended"));
      onMemberStatusChange?.(member.id, "Suspended");
      setSuspendModalOpen(false);
    } catch (error) {
      toast.error(errorMessage(error));
    }
  };

  const handleConfirmUnsuspend = async () => {
    try {
      await unsuspendMember(mbrNo);
      toast.success(t("messages.member.detail.unsuspended"));
      onMemberStatusChange?.(member.id, "Active");
      setUnsuspendModalOpen(false);
    } catch (error) {
      toast.error(errorMessage(error));
    }
  };

  const handleResendTempPassword = () => {
    resendPassword(mbrNo, {
      onSuccess: () => {
        toast.success(t("messages.member.detail.tempPasswordSent"));
      },
      onError: () => {
        toast.error(t("messages.member.detail.tempPasswordFailed"));
      },
    });
  };

  const handleOpenSuspend = () => {
    setSuspendReason("");
    setSuspendModalOpen(true);
  };

  const handleSubmitSuspend = async () => {
    if (!suspendReason.trim()) {
      toast.error(t("messages.member.detail.suspendReasonRequired"));
      return;
    }
    try {
      await suspend.mutateAsync({ mbrNo, reason: suspendReason.trim() });
      toast.success(t("messages.member.detail.memberSuspended"));
      setSuspendModalOpen(false);
    } catch (error) {
      toast.error(errorMessage(error));
    }
  };

  const handleUnsuspend = () => {
    dialog.confirm({
      content: t("messages.member.detail.unsuspendConfirm"),
      onOk: async () => {
        try {
          await unsuspend.mutateAsync(mbrNo);
          toast.success(t("messages.member.detail.memberUnsuspended"));
          onStatusChange?.(member.id, "Active");
        } catch (error) {
          toast.error(errorMessage(error));
        }
      },
    });
  };

  const handleOpenDelete = () => {
    setDeleteReason("");
    setDeleteApprover(undefined);
    setDeleteModalOpen(true);
  };

  const handleSubmitDelete = async () => {
    if (!deleteReason.trim()) {
      toast.error(t("messages.member.detail.deleteReasonRequired"));
      return;
    }
    if (!deleteApprover) {
      toast.error(t("messages.member.detail.approverRequired"));
      return;
    }
    try {
      await deletion.mutateAsync({
        mbrNo,
        reason: deleteReason.trim(),
        approverEmpNo: deleteApprover,
      });
      toast.success(t("messages.member.detail.deletionRequested"));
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
      toast.error(t("messages.member.detail.approverRequired"));
      return;
    }
    try {
      await restoration.mutateAsync({ mbrNo, approverEmpNo: restoreApprover });
      toast.success(t("messages.member.detail.restorationRequested"));
      setRestoreModalOpen(false);
    } catch (error) {
      // Past one year, request already open, contact or Login ID (MBR019) reused, MBR014: the server says which
      toast.error(errorMessage(error));
    }
  };

  const pendingRestoration = apiDetail?.deletion?.pendingRestoration ?? null;
  const canDecideRestoration =
    !!pendingRestoration && apiDetail?.deletion?.canDecideRestoration === true;
  const deletionRequest = isDeleted
    ? null
    : (apiDetail?.deletionRequest ?? null);
  const canDecideDeletion =
    !!deletionRequest && apiDetail?.canDecideDeletion === true;
  // Until the detail loads the server has not said whether the member is deletable
  const deletable = apiDetail?.deletable === true;
  const deleteBlockedReason = deletable
    ? undefined
    : !apiDetail
      ? t("messages.member.detail.loadingDetails")
      : (apiDetail.deletionBlockCd &&
          DELETION_BLOCK_REASONS[apiDetail.deletionBlockCd]) ||
        t("messages.member.detail.cannotDelete");

  /** Returns true once decided; the popup then closes so the refreshed list shows the new status. */
  const handleDecide = async (
    request: PendingRequest,
    approve: boolean,
    text: string,
    done: { approved: string; rejected: string },
  ): Promise<boolean> => {
    if (!request.atrzHstryId) return false;
    if (!approve && !text) {
      toast.error(t("messages.member.detail.rejectionReasonRequired"));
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
        title="Member Details"
        footer={null}
        className={styles.detailPopup}
      >
        <div className={styles.modalContent}>
          {/* Header */}
          <div className={styles.modalHeaderRow}>
            <h1 className={styles.modalTitle}>Member Details</h1>
          </div>

          {isDeleted && pendingRestoration && (
            <PendingRequestPanel
              title="Restoration requested"
              request={pendingRestoration}
              canDecide={canDecideRestoration}
              approveText="Approve Restoration"
              deciding={decideRequest.isPending}
              onDecide={(approve, text) =>
                handleDecide(pendingRestoration, approve, text, {
                  approved: t("messages.member.detail.memberRestored"),
                  rejected: t("messages.member.detail.restorationRejected"),
                })
              }
            />
          )}

          {deletionRequest && (
            <PendingRequestPanel
              title="Deletion requested"
              request={deletionRequest}
              canDecide={canDecideDeletion}
              approveText="Approve Deletion"
              deciding={decideRequest.isPending}
              onDecide={(approve, text) =>
                handleDecide(deletionRequest, approve, text, {
                  approved: t("messages.member.detail.memberDeleted"),
                  rejected: t("messages.member.detail.deletionRejected"),
                })
              }
            />
          )}

          <LoadingSpinner spinning={isLoading}>
            <div className={styles.modalBodyScroll}>
              {/* ── 1. Basic Information ────────────────────────────────────── */}
              <div className={styles.section}>
                <div className={styles.sectionHeader}>
                  <div className={styles.sectionHeaderTitle}>
                    <span className={styles.sectionBadge}>1</span>
                    <span className={styles.sectionTitle}>
                      Basic Information
                    </span>
                  </div>
                </div>
                <div className={styles.tableContainer}>
                  <table className={styles.detailTable}>
                    <DetailTableColGroup />
                    <tbody>
                      <tr>
                        <td className={styles.labelCell}>Member Code</td>
                        <td className={styles.valueCell}>{mbrNo}</td>
                        <td className={styles.labelCell}>SGDN Member Code</td>
                        <td className={styles.valueCell}>{sgdnMbrCode}</td>
                        <td className={styles.labelCell}>Member Type</td>
                        <td className={styles.valueCell}>{memberTypeLabel}</td>
                      </tr>
                      <tr>
                        <td className={styles.labelCell}>Member Grade</td>
                        <td className={styles.valueCell}>{memberGradeLabel}</td>
                        <td className={styles.labelCell}>Status</td>
                        <td className={styles.valueCell}>
                          <div className={styles.inlineGroup}>
                            <span
                              className={`${styles.statusLabel} ${getStatusClass(statusValue)}`}
                            >
                              {statusValue}
                            </span>
                            {canWrite && isActive && (
                              <ActionButton
                                intent="quaternary"
                                appearance="outlined"
                                className={styles.statusActionBtn}
                                onClick={handleOpenSuspend}
                              >
                                Suspend
                              </ActionButton>
                            )}
                            {canWrite && isLocked && (
                              <ActionButton
                                intent="quaternary"
                                appearance="outlined"
                                className={styles.statusActionBtn}
                                loading={isUnlocking}
                                onClick={handleUnlock}
                              >
                                Unlock
                              </ActionButton>
                            )}
                            {canWrite && isSuspended && (
                              <ActionButton
                                intent="quaternary"
                                appearance="outlined"
                                className={styles.statusActionBtn}
                                loading={isUnsuspending}
                                onClick={() => setUnsuspendModalOpen(true)}
                              >
                                Unsuspend
                              </ActionButton>
                            )}
                          </div>
                        </td>
                        <td className={styles.labelCell}>Sign-up Channel</td>
                        <td className={styles.valueCell}>{signUpChannel}</td>
                      </tr>
                      <tr>
                        <td className={styles.labelCell}>Approval Date</td>
                        <td className={styles.valueCell}>{approvalDate}</td>
                        <td className={styles.labelCell}>
                          Terms Agreement Date
                        </td>
                        <td className={styles.valueCell}>
                          {termsAgreementDate}
                        </td>
                        <td className={styles.labelCell}>Staff in Charge</td>
                        <td className={styles.valueCell}>{staffInCharge}</td>
                      </tr>
                      {isRejected && (
                        <tr>
                          <td className={styles.labelCell}>Rejection Reason</td>
                          <td className={styles.valueCell} colSpan={5}>
                            {rejectionReason}
                          </td>
                        </tr>
                      )}
                      {hasPaymentDeadline && (
                        <tr>
                          <td className={styles.labelCell}>
                            Membership Payment Deadline
                          </td>
                          <td className={styles.valueCell} colSpan={5}>
                            <span
                              className={
                                paymentDeadline.isDanger
                                  ? styles.deadlineDanger
                                  : undefined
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
                              Deleted Date / Retention End Date
                            </td>
                            <td className={styles.valueCell} colSpan={5}>
                              {`${formatDateHyphen(apiDetail?.deletion?.delDt || member.deletedDate)} / ${formatDateHyphen(apiDetail?.deletion?.rtnEndDt || member.retentionEndDate)}`}
                            </td>
                          </tr>
                          <tr>
                            <td className={styles.labelCell}>
                              Deletion Reason
                            </td>
                            <td className={styles.valueCell} colSpan={5}>
                              {apiDetail?.deletion?.delRsn || "-"}
                            </td>
                          </tr>
                          <tr>
                            <td className={styles.labelCell}>
                              Requester / Approver
                            </td>
                            <td className={styles.valueCell} colSpan={5}>
                              {`${apiDetail?.deletion?.requesterNm || "-"} / ${apiDetail?.deletion?.approverNm || "-"}`}
                            </td>
                          </tr>
                        </>
                      )}
                      {isSuspended && (
                        <>
                          <tr>
                            <td className={styles.labelCell}>
                              Suspended Date/Time
                            </td>
                            <td className={styles.valueCell} colSpan={5}>
                              {formatDateTimeHyphen(apiDetail?.basic?.sspnDt)}
                            </td>
                          </tr>
                          <tr>
                            <td className={styles.labelCell}>
                              Suspension Reason
                            </td>
                            <td className={styles.valueCell} colSpan={5}>
                              {apiDetail?.basic?.sspnRsn || "-"}
                            </td>
                          </tr>
                          <tr>
                            <td className={styles.labelCell}>Processed By</td>
                            <td className={styles.valueCell} colSpan={5}>
                              {apiDetail?.basic?.sspnEmpNm || "-"}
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
                <div className={styles.sectionHeader}>
                  <div className={styles.sectionHeaderTitle}>
                    <span className={styles.sectionBadge}>2</span>
                    <span className={styles.sectionTitle}>
                      Membership Information
                    </span>
                  </div>
                </div>
                <div className={styles.subSectionBlock}>
                  <div className={styles.subSectionTitle}>Payment History</div>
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
                          <th>No</th>
                          <th>Type</th>
                          <th>Membership Period</th>
                          <th>Payment Date</th>
                        </tr>
                      </thead>
                      <tbody>
                        {paymentHistoryRows.length > 0 ? (
                          paymentHistoryRows.map((row) => (
                            <tr key={row.no}>
                              <td className={styles.historyCellCenter}>
                                {row.no}
                              </td>
                              <td className={styles.historyCellLeft}>
                                {row.type}
                              </td>
                              <td className={styles.historyCellLeft}>
                                <span className={styles.historyPeriodCell}>
                                  <span
                                    className={
                                      row.isCurrent
                                        ? styles.historyPeriodCurrent
                                        : undefined
                                    }
                                  >
                                    {`${row.startDate} ~ ${row.endDate}`}
                                  </span>
                                  {row.isCurrent && (
                                    <span className={styles.currentBadge}>
                                      Current
                                    </span>
                                  )}
                                </span>
                              </td>
                              <td className={styles.historyCellCenter}>
                                {row.paymentDate}
                              </td>
                            </tr>
                          ))
                        ) : (
                          <tr>
                            <td colSpan={4} className={styles.emptyHistoryCell}>
                              No membership history.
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
                <div className={styles.sectionHeader}>
                  <div className={styles.sectionHeaderTitle}>
                    <span className={styles.sectionBadge}>
                      {sectionAccountNum}
                    </span>
                    <span className={styles.sectionTitle}>
                      {isOrganization
                        ? "Account Information (Contact Person)"
                        : "Account Information"}
                    </span>
                  </div>
                  {canWrite && isOffline && !isDeleted && (
                    <ActionButton
                      intent="quaternary"
                      appearance="outlined"
                      className={styles.sectionActionBtn}
                      loading={isResending}
                      onClick={handleResendTempPassword}
                    >
                      Resend Temporary Password
                    </ActionButton>
                  )}
                </div>
                <div className={styles.tableContainer}>
                  <table className={styles.detailTable}>
                    <DetailTableColGroup />
                    <tbody>
                      <tr>
                        <td className={styles.labelCell}>Login ID</td>
                        <td className={styles.valueCell}>{loginId}</td>
                        <td className={styles.labelCell}>Phone Number</td>
                        <td className={styles.valueCell}>{phoneNumber}</td>
                        <td className={styles.labelCell}>Email Address</td>
                        <td className={styles.valueCell}>{emailAddress}</td>
                      </tr>
                    </tbody>
                  </table>
                </div>
              </div>

              {/* ── Individual / Foreigner Sections ─────────────────────────── */}
              {!isOrganization ? (
                <>
                  <div className={styles.section}>
                    <div className={styles.sectionHeader}>
                      <div className={styles.sectionHeaderTitle}>
                        <span className={styles.sectionBadge}>
                          {sectionNextNum}
                        </span>
                        <span className={styles.sectionTitle}>
                          ID Card Information
                        </span>
                      </div>
                    </div>
                    <div className={styles.tableContainer}>
                      <table className={styles.detailTable}>
                        <DetailTableColGroup />
                        <tbody>
                          <tr>
                            <td className={styles.labelCell}>Full Name</td>
                            <td className={styles.valueCell}>
                              {apiDetail?.identity?.fullNm ||
                                member.memberName ||
                                "-"}
                            </td>
                            <td className={styles.labelCell}>Date of Birth</td>
                            <td className={styles.valueCell}>
                              {formatDateHyphen(apiDetail?.identity?.brdt)}
                            </td>
                            <td className={styles.labelCell}>Gender</td>
                            <td className={styles.valueCell}>
                              {apiDetail?.identity?.gndrCd === "F"
                                ? "Female"
                                : apiDetail?.identity?.gndrCd === "M"
                                  ? "Male"
                                  : "-"}
                            </td>
                          </tr>
                          <tr>
                            <td className={styles.labelCell}>Nationality</td>
                            <td className={styles.valueCell}>
                              {apiDetail?.identity?.ntnCd || "-"}
                            </td>
                            <td className={styles.labelCell}>ID Card Type</td>
                            <td className={styles.valueCell}>{idType}</td>
                            <td className={styles.labelCell}>ID Card Number</td>
                            <td className={styles.valueCell}>
                              {apiDetail?.identity?.uiiNo ||
                                apiDetail?.identity?.rawUiiNo ||
                                "-"}
                            </td>
                          </tr>
                          <tr>
                            <td className={styles.labelCell}>
                              Issuing Authority
                            </td>
                            <td className={styles.valueCell}>
                              {apiDetail?.identity?.uiiIssuInstNm || "-"}
                            </td>
                            <td className={styles.labelCell}>Issue Date</td>
                            <td className={styles.valueCell}>
                              {formatDateHyphen(apiDetail?.identity?.uiiIssuDt)}
                            </td>
                            {!isCmnd ? (
                              <>
                                <td className={styles.labelCell}>
                                  Expiry Date
                                </td>
                                <td className={styles.valueCell}>
                                  {formatDateHyphen(
                                    apiDetail?.identity?.uiiExpryDt,
                                  )}
                                </td>
                              </>
                            ) : (
                              <td className={styles.valueCell} colSpan={2} />
                            )}
                          </tr>
                          <AttachmentRows
                            files={idFiles}
                            onPreview={handlePreviewFile}
                          />
                        </tbody>
                      </table>
                    </div>
                  </div>

                  <div className={styles.section}>
                    <div className={styles.sectionHeader}>
                      <div className={styles.sectionHeaderTitle}>
                        <span className={styles.sectionBadge}>
                          {sectionNextNum + 1}
                        </span>
                        <span className={styles.sectionTitle}>
                          Address Information
                        </span>
                      </div>
                    </div>
                    <div className={styles.sectionBody}>
                      {isForeigner && isPassport ? (
                        apiDetail?.currentAddress?.mctpvNm ? (
                          <AddressTable
                            title="Vietnam Address"
                            address={apiDetail.currentAddress}
                          />
                        ) : (
                          <div className={styles.subSectionBlock}>
                            <div className={styles.subSectionTitle}>
                              Overseas Address
                            </div>
                            <div className={styles.tableContainer}>
                              <table className={styles.detailTable}>
                                <DetailTableColGroup />
                                <tbody>
                                  <tr>
                                    <td className={styles.labelCell}>
                                      Address
                                    </td>
                                    <td
                                      className={styles.valueCell}
                                      colSpan={5}
                                    >
                                      {apiDetail?.permanentAddress?.daddr ||
                                        apiDetail?.currentAddress?.daddr ||
                                        "-"}
                                    </td>
                                  </tr>
                                </tbody>
                              </table>
                            </div>
                          </div>
                        )
                      ) : isPassport ? (
                        <AddressTable
                          title="Place of Origin"
                          address={apiDetail?.permanentAddress}
                        />
                      ) : (
                        <>
                          <AddressTable
                            title="Place of Residence"
                            address={apiDetail?.currentAddress}
                          />
                          <AddressTable
                            title="Place of Origin"
                            address={apiDetail?.permanentAddress}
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
                    <div className={styles.sectionHeader}>
                      <div className={styles.sectionHeaderTitle}>
                        <span className={styles.sectionBadge}>4</span>
                        <span className={styles.sectionTitle}>
                          Company Information
                        </span>
                      </div>
                    </div>
                    <div className={styles.sectionBody}>
                      <div className={styles.tableContainer}>
                        <table className={styles.detailTable}>
                          <DetailTableColGroup />
                          <tbody>
                            <tr>
                              <td className={styles.labelCell}>Company Name</td>
                              <td className={styles.valueCell}>
                                {corp?.orgnzNm || member.companyName || "-"}
                              </td>
                              <td className={styles.labelCell}>
                                Charter Capital
                              </td>
                              <td className={styles.valueCell}>
                                {charterCapitalText}
                              </td>
                              <td className={styles.labelCell}>
                                Legal Document Type
                              </td>
                              <td className={styles.valueCell}>
                                {corp?.lglDcmntSeNm ||
                                  corp?.lglDcmntSeCd ||
                                  "-"}
                              </td>
                            </tr>
                            <tr>
                              <td className={styles.labelCell}>
                                Enterprise Code (MST)
                              </td>
                              <td className={styles.valueCell}>
                                {corp?.mstNo || corp?.rawMstNo || "-"}
                              </td>
                              <td className={styles.labelCell}>
                                Issuing Authority
                              </td>
                              <td className={styles.valueCell}>
                                {corp?.issuInstNm || "-"}
                              </td>
                              <td className={styles.labelCell}>Issue Date</td>
                              <td className={styles.valueCell}>
                                {formatDateHyphen(corp?.issuDt)}
                              </td>
                            </tr>
                            {corp?.lglDcmntSeCd === "I" && (
                              <tr>
                                <td className={styles.labelCell}>
                                  Project Code
                                </td>
                                <td className={styles.valueCell} colSpan={5}>
                                  {corp?.invPrjCd || corp?.orgnzBrno || "-"}
                                </td>
                              </tr>
                            )}
                          </tbody>
                        </table>
                      </div>
                      <AddressTable
                        title="Company Address"
                        address={corp?.headOfficeAddress}
                        files={corp?.files}
                        onPreview={handlePreviewFile}
                      />
                    </div>
                  </div>

                  <div className={styles.section}>
                    <div className={styles.sectionHeader}>
                      <div className={styles.sectionHeaderTitle}>
                        <span className={styles.sectionBadge}>5</span>
                        <span className={styles.sectionTitle}>
                          Legal Representative Information
                        </span>
                      </div>
                    </div>
                    <div className={styles.sectionBody}>
                      <div className={styles.tableContainer}>
                        <table className={styles.detailTable}>
                          <DetailTableColGroup />
                          <tbody>
                            <tr>
                              <td className={styles.labelCell}>Full Name</td>
                              <td className={styles.valueCell}>
                                {legalRep?.fullNm || "-"}
                              </td>
                              <td className={styles.labelCell}>Position</td>
                              <td className={styles.valueCell} colSpan={3}>
                                {legalRep?.jbpsNm || "-"}
                              </td>
                            </tr>
                            <tr>
                              <td className={styles.labelCell}>ID Card Type</td>
                              <td className={styles.valueCell}>
                                {legalRep?.uiiSeCd || "-"}
                              </td>
                              <td className={styles.labelCell}>
                                ID Card Number
                              </td>
                              <td className={styles.valueCell}>
                                {legalRep?.uiiNo || legalRep?.rawUiiNo || "-"}
                              </td>
                              <td className={styles.labelCell}>
                                Issuing Authority
                              </td>
                              <td className={styles.valueCell}>
                                {legalRep?.issuInstNm || "-"}
                              </td>
                            </tr>
                            <tr>
                              <td className={styles.labelCell}>Issue Date</td>
                              <td
                                className={styles.valueCell}
                                colSpan={
                                  (legalRep?.uiiSeCd || "").toUpperCase() ===
                                  "CMND"
                                    ? 5
                                    : 1
                                }
                              >
                                {formatDateHyphen(legalRep?.issuDt)}
                              </td>
                              {(legalRep?.uiiSeCd || "").toUpperCase() !==
                                "CMND" && (
                                <>
                                  <td className={styles.labelCell}>
                                    Expiry Date
                                  </td>
                                  <td className={styles.valueCell} colSpan={3}>
                                    {formatDateHyphen(legalRep?.expryDt)}
                                  </td>
                                </>
                              )}
                            </tr>
                            <AttachmentRows
                              files={legalRep?.files}
                              onPreview={handlePreviewFile}
                            />
                          </tbody>
                        </table>
                      </div>
                      <AddressTable
                        title="Legal Representative Address"
                        address={legalRep?.address}
                      />
                    </div>
                  </div>

                  <div className={styles.section}>
                    <div className={styles.sectionHeader}>
                      <div className={styles.sectionHeaderTitle}>
                        <span className={styles.sectionBadge}>6</span>
                        <span className={styles.sectionTitle}>
                          Contact Person (Authorized Representative) Information
                        </span>
                      </div>
                    </div>
                    <div className={styles.sectionBody}>
                      <div className={styles.tableContainer}>
                        <table className={styles.detailTable}>
                          <DetailTableColGroup />
                          <tbody>
                            <tr>
                              <td className={styles.labelCell}>
                                Applied by Legal Representative
                              </td>
                              <td
                                className={styles.valueCell}
                                colSpan={agent ? 1 : 5}
                              >
                                {apiDetail?.selfApplyYn || "-"}
                              </td>
                              {agent && (
                                <>
                                  <td className={styles.labelCell}>
                                    Full Name
                                  </td>
                                  <td className={styles.valueCell} colSpan={3}>
                                    {agent.fullNm || "-"}
                                  </td>
                                </>
                              )}
                            </tr>
                            {agent && (
                              <>
                                <tr>
                                  <td className={styles.labelCell}>
                                    ID Card Type
                                  </td>
                                  <td className={styles.valueCell}>
                                    {agent.uiiSeCd || "-"}
                                  </td>
                                  <td className={styles.labelCell}>
                                    ID Card Number
                                  </td>
                                  <td className={styles.valueCell}>
                                    {agent.uiiNo || agent.rawUiiNo || "-"}
                                  </td>
                                  <td className={styles.labelCell}>
                                    Issuing Authority
                                  </td>
                                  <td className={styles.valueCell}>
                                    {agent.issuInstNm || "-"}
                                  </td>
                                </tr>
                                <tr>
                                  <td className={styles.labelCell}>
                                    Issue Date
                                  </td>
                                  <td className={styles.valueCell}>
                                    {formatDateHyphen(agent.issuDt)}
                                  </td>
                                  <td className={styles.labelCell}>
                                    Expiry Date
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
                      {(agent?.address ||
                        (agent?.files && agent.files.length > 0)) && (
                        <AddressTable
                          title="Contact Person Address"
                          address={agent?.address}
                          files={agent?.files}
                          onPreview={handlePreviewFile}
                        />
                      )}
                    </div>
                  </div>

                  {poaFiles && poaFiles.length > 0 && (
                    <div className={styles.section}>
                      <div className={styles.sectionHeader}>
                        <div className={styles.sectionHeaderTitle}>
                          <span className={styles.sectionBadge}>7</span>
                          <span className={styles.sectionTitle}>
                            Power of Attorney
                          </span>
                        </div>
                      </div>
                      <div className={styles.tableContainer}>
                        <table className={styles.detailTable}>
                          <DetailTableColGroup />
                          <tbody>
                            <AttachmentRows
                              files={poaFiles}
                              onPreview={handlePreviewFile}
                            />
                          </tbody>
                        </table>
                      </div>
                    </div>
                  )}
                </>
              )}
            </div>
          </LoadingSpinner>

          {/* Fixed Bottom Footer (Popup CTA) */}
          <div className={styles.footerActions}>
            {!isDeleted && canWrite && (
              <AppTooltip variant="default" description={deleteBlockedReason}>
                {/* A disabled button fires no mouse events: the wrapper keeps the tooltip working */}
                <span className={styles.deleteTrigger}>
                  <ActionButton
                    intent="danger"
                    appearance="filled"
                    disabled={!deletable}
                    onClick={handleOpenDelete}
                  >
                    Delete
                  </ActionButton>
                </span>
              </AppTooltip>
            )}
            {isDeleted && restoreState !== "restorable" && (
              <span className={styles.restoreHint}>
                {restoreState === "pending"
                  ? t("messages.member.detail.restorePendingHint")
                  : t("messages.member.detail.restoreExpiredHint")}
              </span>
            )}
            <div className={styles.footerRight}>
              <ActionButton
                intent="primary"
                appearance="outlined"
                onClick={onClose}
              >
                Cancel
              </ActionButton>
              {!isDeleted && canWrite && onEdit && (
                <ActionButton
                  intent="primary"
                  appearance="filled"
                  onClick={() => onEdit(member)}
                >
                  Edit
                </ActionButton>
              )}
              {isDeleted && canWrite && restoreState === "restorable" && (
                <ActionButton
                  intent="danger"
                  appearance="filled"
                  onClick={handleOpenRestore}
                >
                  Restore
                </ActionButton>
              )}
            </div>
          </div>
        </div>
      </Popup>

      {/* Suspend Member Popup (VPA030100P04 / Figma 1:7281): immediate suspension without approval */}
      <Popup
        open={suspendModalOpen}
        width={700}
        title="Suspend Member"
        footer={null}
        onCancel={() => setSuspendModalOpen(false)}
        className={styles.actionPopup}
      >
        <div className={styles.actionModalContent}>
          <h1 className={styles.actionModalTitle}>Suspend Member</h1>

          <div className={styles.actionDescription}>
            <p>
              Once suspended, the member is logged out immediately and cannot
              log in.
            </p>
            <p>Ongoing applications and contracts are kept.</p>
          </div>

          <div className={styles.tableContainer}>
            <table className={styles.detailTable}>
              <colgroup>
                <col className={styles.actionLabelCol} />
                <col />
              </colgroup>
              <tbody>
                <tr>
                  <td className={styles.actionLabelCell}>
                    Suspension Reason *
                  </td>
                  <td className={styles.actionValueCell}>
                    <div className={styles.reasonFieldWrap}>
                      <TextArea
                        maxLength={500}
                        status={suspendReasonError ? "error" : undefined}
                        placeholder="Enter the suspension reason."
                        className={styles.reasonTextarea}
                        value={suspendReason}
                        onChange={(e) => {
                          setSuspendReason(e.target.value);
                          if (suspendReasonError) setSuspendReasonError("");
                        }}
                      />
                      <div className={styles.charCounter}>
                        <strong>{suspendReason.length}</strong> / 500
                      </div>
                      {suspendReasonError && (
                        <div className={styles.fieldError}>
                          {suspendReasonError}
                        </div>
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
              Cancel
            </ActionButton>
            <ActionButton
              intent="danger"
              appearance="filled"
              loading={isSuspending}
              onClick={() => void handleSubmitSuspend()}
            >
              Suspend
            </ActionButton>
          </div>
        </div>
      </Popup>

      {/* Unsuspend Confirmation Popup (C06 / I04) */}
      <Popup
        open={unsuspendModalOpen}
        status="confirm"
        title="Unsuspend Member"
        onCancel={() => setUnsuspendModalOpen(false)}
        onConfirm={() => void handleConfirmUnsuspend()}
        confirmText="Unsuspend"
        cancelText="Cancel"
        confirmLoading={isUnsuspending}
      >
        {t("messages.member.detail.unsuspendConfirm")}
      </Popup>

      {/* Deletion Request Popup (C04): the chosen approver deletes; soft delete, the data is kept for reporting */}
      <Popup
        open={deleteModalOpen}
        title="Request Member Deletion"
        onCancel={() => setDeleteModalOpen(false)}
        onConfirm={() => void handleSubmitDelete()}
        confirmText="Request Deletion"
        confirmLoading={deletion.isPending}
        confirmDanger
        footerAlign="right"
      >
        <div className={styles.dialogForm}>
          <div>
            <div className={styles.dialogFieldLabel}>
              Deletion Reason<span className={styles.requiredMark}>*</span>
            </div>
            <TextArea
              rows={3}
              maxLength={500}
              showCount
              placeholder="Enter deletion reason (up to 500 characters)"
              value={deleteReason}
              onChange={(e) => setDeleteReason(e.target.value)}
            />
          </div>
          <div>
            <div className={styles.dialogFieldLabel}>
              Approver<span className={styles.requiredMark}>*</span>
            </div>
            <AppSelect<string>
              className="w-full"
              placeholder="Select an approver"
              loading={isLoadingDeleteApprovers}
              value={deleteApprover}
              onChange={setDeleteApprover}
              options={approverOptions(deleteApprovers)}
            />
          </div>
          <div className={styles.deleteNotice}>
            {t("messages.member.detail.deleteNotice")}
          </div>
        </div>
      </Popup>

      {/* Restoration Request Popup (C05): approved by the chosen approver, within one year of the deletion */}
      <Popup
        open={restoreModalOpen}
        title="Request Member Restoration"
        onCancel={() => setRestoreModalOpen(false)}
        onConfirm={() => void handleSubmitRestore()}
        confirmText="Request Restoration"
        confirmLoading={restoration.isPending}
        footerAlign="right"
      >
        <div className={styles.dialogForm}>
          <div className={styles.deleteNotice}>
            {t("messages.member.detail.restoreNotice", {
              date: formatDateHyphen(
                apiDetail?.deletion?.rtnEndDt || member.retentionEndDate,
              ),
            })}
          </div>
          <div>
            <div className={styles.dialogFieldLabel}>
              Approver<span className={styles.requiredMark}>*</span>
            </div>
            <AppSelect<string>
              className="w-full"
              placeholder="Select an approver"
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
