import dayjs from 'dayjs';
import type { StatusBadgeColor } from '@/components/common/badge/StatusBadge';
import type { AppRangeValue } from '@/components/inputs/AppDatePicker';
import type {
  MemberGrade,
  MemberItem,
  MemberSearchField,
  MemberStatus,
  MemberType,
  MembershipType,
} from './member.types';

export const MEMBER_PAGE_SIZE = 20;

export const MEMBER_GRADE_OPTIONS: { label: string; value: MemberGrade }[] = [
  { label: 'Temporary Member', value: 'Temporary' },
  { label: 'General Member', value: 'General' },
  { label: 'Full Member', value: 'Full' },
  { label: 'Deleted Members', value: 'Deleted' },
];

export const ALL_MEMBER_GRADES: MemberGrade[] = MEMBER_GRADE_OPTIONS.map((o) => o.value);
export const DEFAULT_MEMBER_GRADES: MemberGrade[] = ['Temporary', 'General', 'Full'];

export const MEMBER_TYPE_OPTIONS: { label: string; value: MemberType }[] = [
  { label: 'Individual', value: 'General' },
  { label: 'Foreigner', value: 'Foreigner' },
  { label: 'Organization', value: 'Organization' },
];

export const STATUS_OPTIONS: { label: string; value: MemberStatus }[] = [
  { label: 'Pending Approval', value: 'Pending Approval' },
  { label: 'Rejected', value: 'Rejected' },
  { label: 'Active', value: 'Active' },
  { label: 'Locked', value: 'Locked' },
  { label: 'Suspended', value: 'Suspended' },
];

export const MEMBERSHIP_OPTIONS: { label: string; value: MembershipType }[] = [
  { label: 'Paid', value: 'Paid' },
  { label: 'Exempt', value: 'Exempt' },
  { label: 'None', value: 'None' },
];

export const DEFAULT_MEMBER_TYPES: MemberType[] = MEMBER_TYPE_OPTIONS.map((o) => o.value);
export const DEFAULT_STATUSES: MemberStatus[] = STATUS_OPTIONS.map((o) => o.value);
export const DEFAULT_MEMBERSHIPS: MembershipType[] = MEMBERSHIP_OPTIONS.map((o) => o.value);

export const SEARCH_FIELD_OPTIONS: { label: string; value: MemberSearchField }[] = [
  { label: 'Member Code', value: 'MBR_NO' },
  { label: 'SGDN Member Code', value: 'SGDN_MBR_NO' },
  { label: 'Login ID', value: 'LGN_ID' },
  { label: 'Member Name', value: 'MBR_NM' },
  { label: 'Phone Number', value: 'TELNO' },
  { label: 'Email Address', value: 'EML_ADDR' },
  { label: 'Company Name', value: 'ORGNZ_NM' },
  { label: 'Enterprise Code', value: 'MST_NO' },
];

export interface MemberListFilter {
  dateRange: AppRangeValue;
  memberGradeAll: boolean;
  selectedMemberGrades: MemberGrade[];
  memberTypeAll: boolean;
  selectedMemberTypes: MemberType[];
  searchField: MemberSearchField;
  searchText: string;
  statusAll: boolean;
  selectedStatuses: MemberStatus[];
  membershipAll: boolean;
  selectedMemberships: MembershipType[];
}

export const INITIAL_MEMBER_FILTER: MemberListFilter = {
  dateRange: null,
  memberGradeAll: false,
  selectedMemberGrades: DEFAULT_MEMBER_GRADES,
  memberTypeAll: true,
  selectedMemberTypes: DEFAULT_MEMBER_TYPES,
  searchField: 'MBR_NO',
  searchText: '',
  statusAll: true,
  selectedStatuses: DEFAULT_STATUSES,
  membershipAll: true,
  selectedMemberships: DEFAULT_MEMBERSHIPS,
};

export const MEMBER_GRADE_BADGE_COLOR: Record<MemberGrade, StatusBadgeColor> = {
  Temporary: 'gray',
  General: 'green',
  Full: 'blue',
  Deleted: 'gray',
};

export function statusBadgeColor(status: MemberStatus): StatusBadgeColor {
  if (status === 'Pending Approval' || status === 'Supplement Requested') return 'orange';
  if (status === 'Rejected' || status === 'Suspended') return 'red';
  if (status === 'Deleted') return 'violet';
  if (status === 'Locked' || status === 'Cancelled') return 'gray';
  return 'green';
}

export function deriveMemberGrade(item: MemberItem): MemberGrade {
  if (item.memberGrade) return item.memberGrade;
  if (item.memberClassification === 'Verified') return 'General';
  return 'Temporary';
}

export function deriveMemberStatus(item: MemberItem): MemberStatus {
  if (item.status) return item.status;
  if (item.accountStatus === 'Locked') return 'Locked';
  if (item.memberClassification === 'Pending (Approval)') return 'Pending Approval';
  if (item.memberClassification === 'Rejected') return 'Rejected';
  return 'Active';
}

export function formatDisplayDate(val?: string): string {
  if (!val || val === '-') return '-';
  if (/^\d{2}-\d{2}-\d{4}$/.test(val)) return val;
  if (/^\d{2}\/\d{2}\/\d{4}$/.test(val)) return val.replace(/\//g, '-');
  const d = dayjs(val);
  return d.isValid() ? d.format('DD-MM-YYYY') : val;
}

/**
 * Payment deadline (decided 2026-11-23): sign-up / re-application + 15 days. The server sends it only for
 * applications in Pending Approval; general members have no deadline.
 */
export function formatPaymentDeadline(val?: string): {
  text: string;
  isDanger: boolean;
} {
  const formatted = formatDisplayDate(val);
  if (formatted === '-') return { text: '-', isDanger: false };

  const [d, m, y] = formatted.split('-');
  const target = dayjs(`${y}-${m}-${d}`);
  if (!target.isValid()) return { text: formatted, isDanger: false };

  const diffDays = target.startOf('day').diff(dayjs().startOf('day'), 'day');
  const dDayLabel = diffDays >= 0 ? `D-${diffDays}` : `D+${Math.abs(diffDays)}`;
  return { text: `${formatted} (${dDayLabel})`, isDanger: diffDays <= 3 };
}
