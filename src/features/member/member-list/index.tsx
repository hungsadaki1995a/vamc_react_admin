import { useMemo, useState } from "react";
import type { MouseEvent } from "react";
import { useTranslation } from "react-i18next";
import type { TableProps } from "antd";
import type { SortOrder } from "antd/es/table/interface";
import { navigationHome } from "@/assets/images";
import ActionButton from "@/components/common/actions/ActionButton";
import { SysPagination } from "@/components/common/sys-ui/SystemUi";
import DataTable from "@/components/common/table/DataTable";
import { useOwnPageTitle } from "@/components/layout/page-header-slot-context";
import { useApprovalTargetHandoff } from "@/features/approval/_shared/approval-navigation";
import { useMenuPermission } from "@/hooks/use-menu-permission";
import { useNotify } from "@/hooks/use-notify";
import { usePagedList } from "@/hooks/use-paged-list";
import { isSameQuery } from "@/utils/query-utils";
import MemberApprovalModal from "./MemberApprovalModal";
import MemberDetailModal from "./MemberDetailModal";
import MemberFilterCard from "./MemberFilterCard";
import NewMemberModal from "./NewMemberModal";
import { buildMemberColumns } from "./member-list-columns";
import {
  INITIAL_MEMBER_FILTER,
  MEMBER_PAGE_SIZE,
} from "./member-list-constants";
import type { MemberListFilter } from "./member-list-constants";
import type {
  AccountStatus,
  ApprovalStatus,
  MemberItem,
  MemberStatus,
} from "./member.types";
import {
  buildMemberQueryParams,
  memberItemFor,
  useExportMembers,
  useMembers,
} from "./use-members";
import styles from "./member-list.module.scss";

export default function MemberList() {
  useOwnPageTitle();

  const { t } = useTranslation();
  const { toast } = useNotify();
  const { canWrite } = useMenuPermission();

  // ── Filter, Pagination & Sort State ────────────────────────────────────────
  const list = usePagedList<MemberListFilter>(INITIAL_MEMBER_FILTER, {
    pageSize: MEMBER_PAGE_SIZE,
  });

  // ── Local State & Overrides ────────────────────────────────────────────────
  const [memberOverrides, setMemberOverrides] = useState<
    Record<string, Partial<MemberItem>>
  >({});

  // ── Modals State ───────────────────────────────────────────────────────────
  const [detailModalVisible, setDetailModalVisible] = useState(false);
  const [selectedMember, setSelectedMember] = useState<MemberItem | null>(null);

  const [approvalModalVisible, setApprovalModalVisible] = useState(false);
  const [approvalMember, setApprovalMember] = useState<MemberItem | null>(null);
  // Opened from Approval Management: show the sign-up approval of the inbox row.
  useApprovalTargetHandoff((item) => {
    if (!item.mbrNo) return;
    setApprovalMember(memberItemFor(item.mbrNo));
    setApprovalModalVisible(true);
  });

  const [newMemberModalVisible, setNewMemberModalVisible] = useState(false);
  const [memberFormMode, setMemberFormMode] = useState<"register" | "edit">(
    "register",
  );
  const [editMemberTarget, setEditMemberTarget] = useState<MemberItem | null>(
    null,
  );

  // ── API Member Query Hook ──────────────────────────────────────────────────
  const appliedQueryInput = {
    page: list.page,
    pageSize: MEMBER_PAGE_SIZE,
    sortBy: list.sort?.sortBy,
    sortDirection: list.sort?.sortDirection,
    ...list.applied,
  };

  const {
    data: memberResult,
    items: memberItems,
    isLoading,
    isFetching,
    refetch,
  } = useMembers(appliedQueryInput);

  const { mutate: exportMembers, isPending: isExporting } = useExportMembers();

  // ── Search & Reset ─────────────────────────────────────────────────────────
  const handleSearch = () => {
    const { dateRange } = list.draft;
    if (
      dateRange?.[0] &&
      dateRange?.[1] &&
      dateRange[0].startOf("day").isAfter(dateRange[1].startOf("day"))
    ) {
      toast.error(t("messages.member.list.invalidDateRange"));
      return;
    }

    const currentQuery = buildMemberQueryParams(appliedQueryInput);
    const nextQuery = buildMemberQueryParams({
      ...list.draft,
      page: 1,
      pageSize: MEMBER_PAGE_SIZE,
      sortBy: list.sort?.sortBy,
      sortDirection: list.sort?.sortDirection,
    });

    const changed = list.search();
    if (!changed || isSameQuery(currentQuery, nextQuery)) {
      void refetch();
    }
  };

  const handleReset = () => {
    const currentQuery = buildMemberQueryParams(appliedQueryInput);
    const initialQuery = buildMemberQueryParams({
      ...INITIAL_MEMBER_FILTER,
      page: 1,
      pageSize: MEMBER_PAGE_SIZE,
    });

    const changed = list.reset();
    if (!changed || isSameQuery(currentQuery, initialQuery)) {
      void refetch();
    }
  };

  // ── Combined Members Memo ──────────────────────────────────────────────────
  const filteredData = useMemo(
    () =>
      memberItems.map((item) => {
        const override = memberOverrides[item.id];
        return override ? { ...item, ...override } : item;
      }),
    [memberItems, memberOverrides],
  );

  // ── Actions ────────────────────────────────────────────────────────────────
  const handleOpenDetail = (member: MemberItem) => {
    setSelectedMember(member);
    setDetailModalVisible(true);
  };

  const handleOpenApproval = (member: MemberItem, e: MouseEvent) => {
    e.stopPropagation();
    setApprovalMember(member);
    setApprovalModalVisible(true);
  };

  const handleUpdateMemberStatus = (
    memberId: string,
    nextStatus: MemberStatus,
  ) => {
    const nextAccountStatus: AccountStatus =
      nextStatus === "Locked" ? "Locked" : "Active";
    setMemberOverrides((prev) => ({
      ...prev,
      [memberId]: {
        ...prev[memberId],
        accountStatus: nextAccountStatus,
        status: nextStatus,
      },
    }));
    if (selectedMember && selectedMember.id === memberId) {
      setSelectedMember({
        ...selectedMember,
        accountStatus: nextAccountStatus,
        status: nextStatus,
      });
    }
  };

  const handleUpdateApprovalStatus = (
    memberId: string,
    newApprovalStatus: ApprovalStatus,
    newAssignee?: string,
    _note?: string,
  ) => {
    const mappedStatus: MemberStatus | undefined =
      newApprovalStatus === "Approved"
        ? "Active"
        : newApprovalStatus === "Rejected"
          ? "Rejected"
          : undefined;

    setMemberOverrides((prev) => ({
      ...prev,
      [memberId]: {
        ...prev[memberId],
        approvalStatus: newApprovalStatus,
        ...(mappedStatus ? { status: mappedStatus } : {}),
        ...(newAssignee !== undefined ? { assignee: newAssignee } : {}),
      },
    }));
    if (selectedMember && selectedMember.id === memberId) {
      setSelectedMember({
        ...selectedMember,
        approvalStatus: newApprovalStatus,
        ...(mappedStatus ? { status: mappedStatus } : {}),
        assignee:
          newAssignee !== undefined ? newAssignee : selectedMember.assignee,
      });
    }
  };

  // ── Excel Export ───────────────────────────────────────────────────────────
  const handleExportExcel = () => {
    exportMembers(
      {
        ...list.applied,
        sortBy: list.sort?.sortBy,
        sortDirection: list.sort?.sortDirection,
      },
      {
        onSuccess: (fileName) => {
          toast.success(t("messages.member.list.exported", { fileName }));
        },
        onError: () => {
          toast.error(t("messages.member.list.exportFailed"));
        },
      },
    );
  };

  // ── Table Column Definitions ───────────────────────────────────────────────
  const showDeletedColumns =
    list.applied.selectedMemberGrades.includes("Deleted");

  const getSortOrder = (field: string): SortOrder =>
    list.sort?.sortBy === field
      ? list.sort.sortDirection === "ASC"
        ? "ascend"
        : "descend"
      : null;

  const columns = buildMemberColumns({
    showDeletedColumns,
    getSortOrder,
    onOpenDetail: handleOpenDetail,
    onOpenApproval: handleOpenApproval,
  });

  const handleTableChange: TableProps<MemberItem>["onChange"] = (
    _pagination,
    _filters,
    sorter,
  ) => {
    const singleSorter = Array.isArray(sorter) ? sorter[0] : sorter;
    if (singleSorter?.columnKey && singleSorter.order) {
      list.setSort({
        sortBy: String(singleSorter.columnKey),
        sortDirection: singleSorter.order === "ascend" ? "ASC" : "DESC",
      });
    } else {
      list.setSort(undefined);
    }
  };

  const totalCount = memberResult ? memberResult.total : filteredData.length;

  return (
    <div className={styles.memberPageContainer}>
      {/* ── Page Header / Breadcrumb (Figma 1:5111) ─────────────────────────── */}
      <div className={styles.pageHeader}>
        <h1 className={styles.pageTitle}>Member Management</h1>
        <nav className={styles.breadcrumb} aria-label="breadcrumb">
          <img
            src={navigationHome}
            alt=""
            width={16}
            height={16}
            className={styles.breadcrumbHomeIcon}
            aria-hidden="true"
          />
          <span className={styles.breadcrumbSeparator} aria-hidden="true" />
          <span className={styles.breadcrumbItem}>Member Management</span>
          <span className={styles.breadcrumbSeparator} aria-hidden="true" />
          <span className={styles.breadcrumbActive}>
            Active Member Management
          </span>
        </nav>
      </div>

      {/* ── Search Filter Card (Figma 1:5112) ───────────────────────────────── */}
      <MemberFilterCard
        draft={list.draft}
        onChange={list.setDraft}
        onSearch={handleSearch}
        onReset={handleReset}
      />

      {/* ── Search Results Toolbar (Figma 1:5180) ───────────────────────────── */}
      <div className={styles.resultsToolbar}>
        <div className={styles.resultsSummary}>
          <span className={styles.resultsTitle}>Search Results</span>
          <span className={styles.resultsDivider} aria-hidden="true" />
          <span className={styles.resultsCount}>
            Total{" "}
            <span className={styles.resultsCountNum}>
              {totalCount.toLocaleString("en-US")}
            </span>
          </span>
        </div>

        <div className={styles.resultsActions}>
          <ActionButton
            action="excelDownload"
            disabled={totalCount === 0}
            loading={isExporting}
            onClick={handleExportExcel}
          >
            Excel Download
          </ActionButton>
          {canWrite && (
            <>
              <span
                className={styles.toolbarActionDivider}
                aria-hidden="true"
              />
              <ActionButton
                intent="secondary"
                appearance="filled"
                onClick={() => {
                  setMemberFormMode("register");
                  setEditMemberTarget(null);
                  setNewMemberModalVisible(true);
                }}
              >
                New
              </ActionButton>
            </>
          )}
        </div>
      </div>

      {/* ── Main Data Table (Figma 1:5182) ──────────────────────────────────── */}
      <div className={styles.tableCard}>
        <DataTable<MemberItem>
          rowKey="id"
          columns={columns}
          dataSource={filteredData}
          loading={isLoading || isFetching}
          showSorterTooltip={false}
          sortDirections={["ascend", "descend"]}
          onChange={handleTableChange}
          locale={{ emptyText: t("messages.member.list.empty") }}
          scroll={{ x: "max-content" }}
        />
      </div>

      <div className={styles.paginationFooter}>
        <SysPagination
          page={list.page}
          pageSize={MEMBER_PAGE_SIZE}
          total={totalCount}
          onChange={list.setPage}
          hideOnSinglePage
        />
      </div>

      {/* ── Dialog Modals ───────────────────────────────────────────────────── */}
      <MemberDetailModal
        visible={detailModalVisible}
        member={selectedMember}
        canWrite={canWrite}
        onClose={() => setDetailModalVisible(false)}
        onMemberStatusChange={handleUpdateMemberStatus}
        onApprovalChange={(id, status) =>
          handleUpdateApprovalStatus(id, status)
        }
        onEdit={(target) => {
          setDetailModalVisible(false);
          setMemberFormMode("edit");
          setEditMemberTarget(target);
          setNewMemberModalVisible(true);
        }}
      />

      <MemberApprovalModal
        mbrNo={
          approvalModalVisible && approvalMember
            ? approvalMember.memberCode
            : null
        }
        memberName={approvalMember?.memberName}
        canWrite={canWrite}
        onClose={() => setApprovalModalVisible(false)}
      />

      <NewMemberModal
        visible={newMemberModalVisible}
        mode={memberFormMode}
        member={editMemberTarget}
        onClose={() => setNewMemberModalVisible(false)}
      />
    </div>
  );
}
