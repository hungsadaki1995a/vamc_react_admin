import type { MouseEvent } from 'react';
import type { TableColumnsType } from 'antd';
import type { SortOrder } from 'antd/es/table/interface';
import { sortAscendingFilled, sortDescendingFilled } from '@/assets/images';
import StatusBadge from '@/components/common/badge/StatusBadge';
import AppTooltip from '@/components/common/tooltip/AppTooltip';
import type { MemberItem, MemberType } from './member.types';
import {
  MEMBER_GRADE_BADGE_COLOR,
  deriveMemberGrade,
  deriveMemberStatus,
  formatDisplayDate,
  formatPaymentDeadline,
  statusBadgeColor,
} from './member-list-constants';
import styles from './member-list.module.scss';

interface BuildMemberColumnsOptions {
  showDeletedColumns: boolean;
  getSortOrder: (field: string) => SortOrder;
  onOpenDetail: (member: MemberItem) => void;
  onOpenApproval: (member: MemberItem, e: MouseEvent) => void;
}

/**
 * Design-system 11px sort indicator matching Figma Table Header-item (1:5187).
 * Note: sort-descending-filled.svg highlights the top arrow (ascend) and
 * sort-ascending-filled.svg highlights the bottom arrow (descend).
 */
function renderSortIcon({ sortOrder }: { sortOrder: SortOrder }) {
  if (sortOrder === 'ascend') {
    return (
      <img
        src={sortDescendingFilled}
        alt=""
        width={11}
        height={11}
        className={styles.sortIcon}
        aria-hidden="true"
      />
    );
  }
  if (sortOrder === 'descend') {
    return (
      <img
        src={sortAscendingFilled}
        alt=""
        width={11}
        height={11}
        className={styles.sortIcon}
        aria-hidden="true"
      />
    );
  }
  return <span className={styles.sortIconDefault} aria-hidden="true" />;
}

/** Builds the 17-column Member Management table definition (Figma 1:5183, 2490px total width). */
export function buildMemberColumns({
  showDeletedColumns,
  getSortOrder,
  onOpenDetail,
  onOpenApproval,
}: BuildMemberColumnsOptions): TableColumnsType<MemberItem> {
  return [
    {
      title: 'No',
      dataIndex: 'no',
      key: 'no',
      width: 80,
      align: 'center',
    },
    {
      title: 'Member Grade',
      key: 'mbrGrdCd',
      width: 120,
      align: 'center',
      sorter: true,
      sortOrder: getSortOrder('mbrGrdCd'),
      sortIcon: renderSortIcon,
      render: (_: unknown, record: MemberItem) => {
        const grade = deriveMemberGrade(record);
        return (
          <StatusBadge
            color={MEMBER_GRADE_BADGE_COLOR[grade]}
            variant="filled"
            className={
              grade === 'Deleted'
                ? `${styles.gradeBadge} ${styles.gradeDeleted}`
                : styles.gradeBadge
            }
          >
            {grade}
          </StatusBadge>
        );
      },
    },
    {
      title: 'Status',
      key: 'sttsCd',
      width: 120,
      align: 'center',
      sorter: true,
      sortOrder: getSortOrder('sttsCd'),
      sortIcon: renderSortIcon,
      render: (_: unknown, record: MemberItem) => {
        const status = deriveMemberStatus(record);
        return (
          <button
            type="button"
            className={styles.statusBadgeButton}
            onClick={(e) => onOpenApproval(record, e)}
            title="Click to update status"
          >
            <StatusBadge color={statusBadgeColor(status)} variant="outlined">
              {status}
            </StatusBadge>
          </button>
        );
      },
    },
    {
      title: 'Member Code',
      dataIndex: 'memberCode',
      key: 'mbrNo',
      width: 140,
      ellipsis: true,
      sorter: true,
      sortOrder: getSortOrder('mbrNo'),
      sortIcon: renderSortIcon,
      render: (val: string, record: MemberItem) => (
        <button
          type="button"
          className={styles.memberCodeLink}
          onClick={() => onOpenDetail(record)}
          title="Click to view member details"
        >
          {val}
        </button>
      ),
    },
    {
      title: 'SGDN Member Code',
      dataIndex: 'sgdnMemberCode',
      key: 'sgdnMbrNo',
      width: 180,
      ellipsis: true,
      sorter: true,
      sortOrder: getSortOrder('sgdnMbrNo'),
      sortIcon: renderSortIcon,
      render: (val?: string) => val || '-',
    },
    {
      title: 'Login ID',
      key: 'lgnId',
      width: 140,
      ellipsis: true,
      sorter: true,
      sortOrder: getSortOrder('lgnId'),
      sortIcon: renderSortIcon,
      render: (_: unknown, record: MemberItem) => record.loginId || record.applicationId || '-',
    },
    {
      title: 'Member Name',
      dataIndex: 'memberName',
      key: 'mbrNm',
      width: 150,
      ellipsis: true,
      sorter: true,
      sortOrder: getSortOrder('mbrNm'),
      sortIcon: renderSortIcon,
    },
    {
      title: 'Member Type',
      dataIndex: 'memberType',
      key: 'mbrTypeCd',
      width: 140,
      ellipsis: true,
      sorter: true,
      sortOrder: getSortOrder('mbrTypeCd'),
      sortIcon: renderSortIcon,
      render: (val: MemberType) => (val === 'General' ? 'Individual' : val),
    },
    {
      title: 'Company Name',
      dataIndex: 'companyName',
      key: 'orgnzNm',
      width: 160,
      ellipsis: true,
      sorter: true,
      sortOrder: getSortOrder('orgnzNm'),
      sortIcon: renderSortIcon,
      render: (val: string, record: MemberItem) =>
        record.memberType === 'Organization' ? val || '-' : '-',
    },
    {
      title: 'Sign-up Channel',
      dataIndex: 'signUpChannel',
      key: 'mbrJoinChnlCd',
      width: 160,
      ellipsis: true,
      sorter: true,
      sortOrder: getSortOrder('mbrJoinChnlCd'),
      sortIcon: renderSortIcon,
      render: (val?: string) => val || '-',
    },
    ...(showDeletedColumns
      ? [
          {
            title: 'Deleted Date',
            dataIndex: 'deletedDate',
            key: 'delDt',
            width: 140,
            align: 'center' as const,
            sorter: true,
            sortOrder: getSortOrder('delDt'),
            sortIcon: renderSortIcon,
            render: (val?: string) => formatDisplayDate(val),
          },
          {
            title: 'Retention End Date',
            dataIndex: 'retentionEndDate',
            key: 'rtnEndDt',
            width: 160,
            align: 'center' as const,
            sorter: true,
            sortOrder: getSortOrder('rtnEndDt'),
            sortIcon: renderSortIcon,
            render: (val?: string) => formatDisplayDate(val),
          },
        ]
      : [
          {
            title: 'Membership',
            dataIndex: 'membership',
            key: 'mbrshpPayCd',
            width: 140,
            align: 'center' as const,
            sorter: true,
            sortOrder: getSortOrder('mbrshpPayCd'),
            sortIcon: renderSortIcon,
            render: (val?: string) => (val && val !== 'None' ? val : '-'),
          },
          {
            title: 'Membership Expiry Date',
            dataIndex: 'membershipExpiryDate',
            key: 'mbrshpExprDt',
            width: 210,
            align: 'center' as const,
            sorter: true,
            sortOrder: getSortOrder('mbrshpExprDt'),
            sortIcon: renderSortIcon,
            render: (val?: string) => formatDisplayDate(val),
          },
          {
            title: 'Approval Date',
            dataIndex: 'approvalDate',
            key: 'aprvDt',
            width: 140,
            align: 'center' as const,
            sorter: true,
            sortOrder: getSortOrder('aprvDt'),
            sortIcon: renderSortIcon,
            render: (val: string, record: MemberItem) =>
              deriveMemberGrade(record) === 'Temporary' ? '-' : formatDisplayDate(val),
          },
          {
            title: (
              <AppTooltip description="Deadline of an application in Pending Approval: sign-up or re-application date + 15 days. General members have none.">
                <span>Payment Deadline</span>
              </AppTooltip>
            ),
            dataIndex: 'paymentDeadline',
            key: 'payDdlnDt',
            width: 170,
            align: 'center' as const,
            sorter: true,
            sortOrder: getSortOrder('payDdlnDt'),
            sortIcon: renderSortIcon,
            render: (val?: string) => {
              const { text, isDanger } = formatPaymentDeadline(val);
              return (
                <span className={isDanger ? styles.paymentDeadlineDanger : undefined}>{text}</span>
              );
            },
          },
        ]),
    {
      title: 'Phone Number',
      dataIndex: 'phone',
      key: 'telno',
      width: 150,
      ellipsis: true,
      sorter: true,
      sortOrder: getSortOrder('telno'),
      sortIcon: renderSortIcon,
    },
    {
      title: 'Email Address',
      dataIndex: 'email',
      key: 'emlAddr',
      width: 140,
      ellipsis: true,
      sorter: true,
      sortOrder: getSortOrder('emlAddr'),
      sortIcon: renderSortIcon,
    },
    {
      title: 'Staff in Charge',
      dataIndex: 'assignee',
      key: 'assigneeNm',
      width: 150,
      ellipsis: true,
      sorter: true,
      sortOrder: getSortOrder('assigneeNm'),
      sortIcon: renderSortIcon,
      render: (val: string) => val || '-',
    },
  ];
}
