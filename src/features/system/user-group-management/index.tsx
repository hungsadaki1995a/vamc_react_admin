import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import type { TableColumnsType } from 'antd';
import { useNotify } from '@/hooks/use-notify';
import { useMenuPermission } from '@/hooks/use-menu-permission';
import type { Role, RoleGroup, RoleUser } from '@/api/system/role-group-api';
import {
  SysButton,
  SysPage,
  SysSectionHeader,
  SysTable,
  SysTitleBar,
  UseBadge,
} from '@/components/common/sys-ui/SysListUi';
import { SYS_DIALOG_LABELS, SYS_MESSAGES } from '@/config/sys-messages';
import { useSysDialogs } from '@/hooks/use-sys-dialogs';
import { errorMessage } from '@/utils/system-utils';
import RoleGroupModal from './RoleGroupModal';
import type { RoleGroupModalTarget } from './RoleGroupModal';
import StaffSearchModal from './StaffSearchModal';
import { useRoleAssignees, useRoleGroups, useRoles, useSaveRoleAssignees } from './use-role-groups';
import styles from './user-group-management.module.scss';

// User Group Management - List (VPA09020301): User Group → Group Roles → Role Staff.

/** Panel tables fit their third of the page (no horizontal scroll); long names are ellipsized. */
const FIT_WIDTH = {};

/** Client-side sort: the three lists are loaded whole (`/all` endpoints). */
function byText<T>(field: keyof T) {
  return (a: T, b: T) =>
    String(a[field] ?? '').localeCompare(String(b[field] ?? ''), 'vi', { numeric: true });
}

export default function UserGroupManagement() {
  const { t } = useTranslation();
  const { toast } = useNotify();
  const { confirm } = useSysDialogs();
  const { canWrite } = useMenuPermission();

  const [groupId, setGroupId] = useState<string | null>(null);
  const [roleId, setRoleId] = useState<string | null>(null);
  const [staffKeys, setStaffKeys] = useState<string[]>([]);
  const [modal, setModal] = useState<RoleGroupModalTarget | null>(null);
  const [staffSearchOpen, setStaffSearchOpen] = useState(false);

  const groups = useRoleGroups();
  const roles = useRoles(groupId);
  const staff = useRoleAssignees(groupId, roleId);
  const saveAssignees = useSaveRoleAssignees();
  const selectedGroup = groups.data?.find((group) => group.roleGroupId === groupId);

  const selectGroup = (id: string) => {
    if (id === groupId) return;
    setGroupId(id);
    setRoleId(null);
    setStaffKeys([]);
  };

  const selectRole = (id: string) => {
    if (id === roleId) return;
    setRoleId(id);
    setStaffKeys([]);
  };

  const handleAddStaff = async (empNos: string[]) => {
    if (!groupId || !roleId) return;
    try {
      await saveAssignees.mutateAsync({
        roleGroupId: groupId,
        roleId,
        addEmpNos: empNos,
        removeEmpNos: [],
      });
      toast.success(SYS_MESSAGES.updated);
      setStaffSearchOpen(false);
    } catch (e) {
      toast.error(errorMessage(e));
    }
  };

  const handleDeleteStaff = () => {
    if (!groupId || !roleId || staffKeys.length === 0) return;
    confirm({
      content: SYS_MESSAGES.confirmDeleteCount(staffKeys.length),
      okText: SYS_DIALOG_LABELS.delete,
      danger: true,
      onOk: async () => {
        try {
          await saveAssignees.mutateAsync({
            roleGroupId: groupId,
            roleId,
            addEmpNos: [],
            removeEmpNos: staffKeys,
          });
          toast.success(SYS_MESSAGES.deleted);
          setStaffKeys([]);
        } catch (e) {
          toast.error(errorMessage(e));
        }
      },
    });
  };

  /** ID cell: selects the row and opens the edit popup. */
  const idLink = (id: string, onOpen: () => void) => (
    <button
      type="button"
      className={styles.idLink}
      onClick={(event) => {
        event.stopPropagation();
        onOpen();
      }}
    >
      {id}
    </button>
  );

  const groupColumns: TableColumnsType<RoleGroup> = [
    {
      title: t('system.groupId'),
      dataIndex: 'roleGroupId',
      width: 110,
      sorter: byText('roleGroupId'),
      align: 'center',
      render: (id: string, row) =>
        idLink(id, () => {
          selectGroup(id);
          setModal({ kind: 'group', record: row });
        }),
    },
    {
      title: t('system.groupName'),
      dataIndex: 'roleGroupNm',
      ellipsis: true,
      sorter: byText('roleGroupNm'),
    },
    {
      title: t('system.use'),
      dataIndex: 'useYn',
      width: 90,
      align: 'center',
      sorter: byText('useYn'),
      render: (v: string) => <UseBadge value={v} />,
    },
  ];

  const roleColumns: TableColumnsType<Role> = [
    {
      title: t('system.roleId'),
      dataIndex: 'roleId',
      width: 110,
      sorter: byText('roleId'),
      align: 'center',
      render: (id: string, row) =>
        idLink(id, () => {
          selectRole(id);
          setModal({ kind: 'role', roleGroupId: row.roleGroupId, record: row });
        }),
    },
    { title: t('system.roleName'), dataIndex: 'roleNm', ellipsis: true, sorter: byText('roleNm') },
    {
      title: t('system.use'),
      dataIndex: 'useYn',
      width: 90,
      align: 'center',
      sorter: byText('useYn'),
      render: (v: string) => <UseBadge value={v} />,
    },
  ];

  const staffColumns: TableColumnsType<RoleUser> = [
    {
      title: t('system.employeeNo'),
      dataIndex: 'userNo',
      width: 160,
      ellipsis: true,
      sorter: byText('userNo'),
    },
    { title: t('common.name'), dataIndex: 'userNm', ellipsis: true, sorter: byText('userNm') },
  ];

  return (
    <SysPage fill>
      <SysTitleBar
        title={t('system.userGroupManagement')}
        breadcrumb={[
          t('system.systemOperationManagement'),
          t('system.adminManagement'),
          t('system.userGroupManagement'),
        ]}
      />
      <div className={styles.panels}>
        <section className={styles.panel}>
          <SysSectionHeader
            title={t('system.userGroup')}
            total={groups.data?.length ?? 0}
            primaryActions={
              canWrite && (
                <SysButton look="navy" onClick={() => setModal({ kind: 'group' })}>
                  {t('common.new')}
                </SysButton>
              )
            }
          />
          <SysTable<RoleGroup>
            fill
            rowKey="roleGroupId"
            columns={groupColumns}
            dataSource={groups.data ?? []}
            loading={groups.isFetching}
            selectedRowKey={groupId}
            onRowClick={(row) => selectGroup(row.roleGroupId)}
            scroll={FIT_WIDTH}
          />
        </section>

        <section className={styles.panel}>
          <SysSectionHeader
            title={
              selectedGroup
                ? t('system.rolesOf', { name: selectedGroup.roleGroupNm })
                : t('system.roles')
            }
            total={groupId ? (roles.data?.length ?? 0) : undefined}
            primaryActions={
              canWrite && (
                <SysButton
                  look="navy"
                  disabled={!groupId}
                  onClick={() => groupId && setModal({ kind: 'role', roleGroupId: groupId })}
                >
                  {t('common.new')}
                </SysButton>
              )
            }
          />
          <SysTable<Role>
            fill
            rowKey="roleId"
            columns={roleColumns}
            dataSource={groupId ? (roles.data ?? []) : []}
            loading={roles.isFetching}
            selectedRowKey={roleId}
            onRowClick={(row) => selectRole(row.roleId)}
            scroll={FIT_WIDTH}
            locale={groupId ? undefined : { emptyText: t('messages.system.userGroup.selectGroup') }}
          />
        </section>

        <section className={styles.panel}>
          <SysSectionHeader
            title={t('system.roleStaff')}
            total={roleId ? (staff.data?.length ?? 0) : undefined}
            actions={
              canWrite && (
                <SysButton disabled={!roleId || staffKeys.length === 0} onClick={handleDeleteStaff}>
                  {t('common.delete')}
                </SysButton>
              )
            }
            primaryActions={
              canWrite && (
                <SysButton look="navy" disabled={!roleId} onClick={() => setStaffSearchOpen(true)}>
                  {t('system.addStaff')}
                </SysButton>
              )
            }
          />
          <SysTable<RoleUser>
            fill
            rowKey="userNo"
            columns={staffColumns}
            dataSource={roleId ? (staff.data ?? []) : []}
            loading={staff.isFetching || saveAssignees.isPending}
            scroll={FIT_WIDTH}
            locale={roleId ? undefined : { emptyText: t('messages.system.userGroup.selectRole') }}
            rowSelection={
              canWrite && roleId
                ? { selectedRowKeys: staffKeys, onChange: (keys) => setStaffKeys(keys.map(String)) }
                : undefined
            }
          />
        </section>
      </div>

      {modal && (
        <RoleGroupModal
          key={`${modal.kind}-${modal.record ? 'edit' : 'new'}`}
          target={modal}
          canWrite={canWrite}
          onClose={() => setModal(null)}
        />
      )}
      {staffSearchOpen && groupId && roleId && (
        <StaffSearchModal
          roleGroupId={groupId}
          roleId={roleId}
          saving={saveAssignees.isPending}
          onClose={() => setStaffSearchOpen(false)}
          onSelect={(empNos) => void handleAddStaff(empNos)}
        />
      )}
    </SysPage>
  );
}
