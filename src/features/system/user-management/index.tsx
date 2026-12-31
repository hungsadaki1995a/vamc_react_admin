import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Alert } from 'antd';
import type { TableColumnsType } from 'antd';
import TextInput from '@/components/inputs/TextInput';
import { useMenuPermission } from '@/hooks/use-menu-permission';
import type { Employee, EmployeeSearch } from '@/api/system/employee-api';
import {
  DateTimeText,
  StatusBadge,
  SysButton,
  SysExcelButton,
  SysFilterItem,
  SysFilterPanel,
  SysPage,
  SysPager,
  SysSearchActions,
  SysSectionHeader,
  SysTable,
  SysTitleBar,
} from '@/components/common/sys-ui/SysListUi';
import { SYS_PAGE_SIZE } from '@/config/sys-constants';
import { usePagedList } from '@/hooks/use-paged-list';
import UserModal from './UserModal';
import { getAccountStatusLabel, getEmpStatusLabel } from './user-constants';
import { useEmployee, useEmployees, useEmployeesExcel } from './use-employees';
import styles from './user-management.module.scss';

// User Management - List (VPA09020201), menu A09020200.

const INITIAL_FILTER: EmployeeSearch = { empNo: '', empNm: '' };

/** undefined = closed, null = register, string = edit that employee. */
type ModalTarget = string | null | undefined;

const trimSearch = (search: EmployeeSearch): EmployeeSearch => ({
  empNo: search.empNo?.trim(),
  empNm: search.empNm?.trim(),
});

export default function UserManagement() {
  const { t } = useTranslation();
  const { canWrite } = useMenuPermission();
  const list = usePagedList<EmployeeSearch>(INITIAL_FILTER);
  const search = trimSearch(list.applied);
  const { data, isFetching, refetch } = useEmployees(search, list.pageQuery);
  const excel = useEmployeesExcel();

  const [target, setTarget] = useState<ModalTarget>(undefined);
  const editEmpNo = typeof target === 'string' ? target : null;
  const detail = useEmployee(editEmpNo);

  // Widths follow the design proportions so all nine columns fit; only Status and Account Status are centered.
  const columns: TableColumnsType<Employee> = [
    {
      title: t('system.status'),
      dataIndex: 'empSttsCd',
      sorter: true,
      width: 100,
      align: 'center',
      render: (code: Employee['empSttsCd']) => getEmpStatusLabel()[code] ?? code,
    },
    {
      title: t('system.accountStatus'),
      dataIndex: 'acntSttsCd',
      key: 'acntSttsCd',
      sorter: true,
      width: 120,
      align: 'center',
      render: (code: Employee['acntSttsCd']) =>
        code ? (
          <StatusBadge tone={code === 'LOCKED' ? 'gray' : 'green'}>
            {getAccountStatusLabel()[code] ?? code}
          </StatusBadge>
        ) : (
          '-'
        ),
    },
    { title: t('system.employeeNo'), dataIndex: 'empNo', sorter: true, width: 120, ellipsis: true },
    {
      title: t('common.name'),
      dataIndex: 'empNm',
      key: 'empNm',
      sorter: true,
      width: 160,
      ellipsis: true,
    },
    {
      title: t('common.email'),
      dataIndex: 'empEmlAddr',
      key: 'empEmlAddr',
      sorter: true,
      width: 210,
      ellipsis: true,
      render: (v?: string) => v || '-',
    },
    {
      title: t('system.officePhone'),
      dataIndex: 'empTelno',
      sorter: true,
      width: 120,
      ellipsis: true,
      render: (v?: string) => v || '-',
    },
    {
      title: t('system.mobileNumber'),
      dataIndex: 'empMoblTelno',
      key: 'empMoblTelno',
      sorter: true,
      width: 140,
      ellipsis: true,
      render: (v?: string) => v || '-',
    },
    {
      title: t('system.pWFail'),
      dataIndex: 'pswdFailNmtm',
      sorter: true,
      width: 80,
      render: (v?: number) => v ?? 0,
    },
    {
      title: t('common.registeredDate'),
      dataIndex: 'createdAt',
      sorter: true,
      width: 150,
      render: (v?: string) => <DateTimeText value={v} />,
    },
  ];

  const total = data?.totalElements ?? 0;
  const modalOpen = target === null || (editEmpNo !== null && detail.data !== undefined);

  return (
    <SysPage>
      <SysTitleBar
        title={t('system.userManagement')}
        breadcrumb={[
          t('system.systemOperationManagement'),
          t('system.adminManagement'),
          t('system.userManagement'),
        ]}
      />

      <SysFilterPanel>
        <SysFilterItem label={t('system.employeeNo')}>
          <TextInput
            value={list.draft.empNo}
            maxLength={10}
            allowClear
            onChange={(e) => list.setDraft({ empNo: e.target.value })}
            onPressEnter={() => {
              if (!list.search()) void refetch();
            }}
          />
        </SysFilterItem>
        <SysFilterItem label={t('system.staffName')}>
          <TextInput
            value={list.draft.empNm}
            maxLength={100}
            allowClear
            onChange={(e) => list.setDraft({ empNm: e.target.value })}
            onPressEnter={() => {
              if (!list.search()) void refetch();
            }}
          />
        </SysFilterItem>
      </SysFilterPanel>
      <SysSearchActions
        onReset={() => {
          if (!list.reset()) void refetch();
        }}
        onSearch={() => {
          if (!list.search()) void refetch();
        }}
        loading={isFetching}
      />

      {detail.error && (
        <Alert
          type="error"
          showIcon
          closable
          title={t('messages.system.user.loadFailed')}
          description={detail.error.message}
        />
      )}

      <SysSectionHeader
        total={total}
        actions={
          <SysExcelButton
            loading={excel.isPending}
            onClick={() => excel.mutate(search)}
            disabled={total === 0}
          />
        }
        primaryActions={
          canWrite && (
            <SysButton look="navy" onClick={() => setTarget(null)}>
              {t('common.new')}
            </SysButton>
          )
        }
      />
      <SysTable<Employee>
        fill
        className={styles.list}
        rowKey="empNo"
        columns={columns}
        dataSource={data?.content ?? []}
        loading={isFetching || detail.isFetching}
        onRowClick={(row) =>
          row.empNo === editEmpNo ? void detail.refetch() : setTarget(row.empNo)
        }
        sort={list.sort}
        onSortChange={list.setSort}
      />
      <SysPager page={list.page} pageSize={SYS_PAGE_SIZE} total={total} onChange={list.setPage} />

      {modalOpen && (
        <UserModal
          key={editEmpNo ?? '__new'}
          detail={editEmpNo !== null ? detail.data : undefined}
          canWrite={canWrite}
          onClose={() => setTarget(undefined)}
        />
      )}
    </SysPage>
  );
}
