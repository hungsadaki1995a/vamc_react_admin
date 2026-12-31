import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import i18n from '@/lib/i18n';
import type { TableColumnsType } from 'antd';
import AppSelect from '@/components/inputs/AppSelect';
import TextInput from '@/components/inputs/TextInput';
import type { EmployeeLookup, EmployeeLookupSearch } from '@/api/system/employee-api';
import {
  SysFilterItem,
  SysFilterPanel,
  SysPager,
  SysSearchActions,
  SysSectionHeader,
  SysTable,
} from '@/components/common/sys-ui/SysListUi';
import { SysFormModal } from '@/components/common/sys-ui/SysFormUi';
import { ALL, SYS_PAGE_SIZE } from '@/config/sys-constants';
import { usePagedList } from '@/hooks/use-paged-list';
import { useEmployeeLookup } from './use-role-groups';
import styles from './user-group-management.module.scss';

// Staff Search popup (VPA020500P01, Figma 4281-160205) opened by [Add Staff]: every employed staff member not yet
// assigned to the role (exception to the common popup: no business-permission filter).
// Several staff can be picked (checkboxes, kept across pages) and are saved at once on [OK].

interface StaffSearchModalProps {
  roleGroupId: string;
  roleId: string;
  saving: boolean;
  onClose: () => void;
  /** Saves the picked staff at once. */
  onSelect: (empNos: string[]) => void;
}

interface Filter {
  empNo: string;
  empNm: string;
}

const INITIAL_FILTER: Filter = { empNo: '', empNm: '' };

// Department: the employee lookup has no department yet, so the filter only offers "All" and is not sent,
// and the column shows "-".
const getDepartmentOptions = () => [{ value: ALL, label: i18n.t('common.all') }];

const getColumns = (): TableColumnsType<EmployeeLookup> => [
  {
    title: i18n.t('system.employeeNo'),
    dataIndex: 'empNo',
    sorter: true,
    width: 119,
    align: 'center',
  },
  { title: i18n.t('common.name'), dataIndex: 'empNm', sorter: true, width: 201, ellipsis: true },
  {
    title: i18n.t('system.department'),
    key: 'department',
    width: 157,
    ellipsis: true,
    render: () => '-',
  },
  {
    title: i18n.t('system.position'),
    dataIndex: 'jbpsNm',
    sorter: true,
    ellipsis: true,
    render: (v?: string) => v || '-',
  },
];

export default function StaffSearchModal({
  roleGroupId,
  roleId,
  saving,
  onClose,
  onSelect,
}: StaffSearchModalProps) {
  const { t } = useTranslation();
  const list = usePagedList<Filter>(INITIAL_FILTER);
  const search: EmployeeLookupSearch = {
    empNo: list.applied.empNo.trim(),
    empNm: list.applied.empNm.trim(),
    excludeRoleGroupId: roleGroupId,
    excludeRoleId: roleId,
  };
  const { data, isFetching, refetch } = useEmployeeLookup(search, list.pageQuery);
  // Kept across pages.
  const [picked, setPicked] = useState<string[]>([]);

  const total = data?.totalElements ?? 0;
  const runSearch = () => {
    if (!list.search()) void refetch();
  };

  return (
    <SysFormModal
      open
      width={700}
      title={t('system.staffSearch')}
      submitText="OK"
      submitDisabled={picked.length === 0}
      submitting={saving}
      onSubmit={() => onSelect(picked)}
      onCancel={onClose}
    >
      <div className={styles.staffSearch}>
        <SysFilterPanel columns={2} className={styles.staffFilter}>
          <SysFilterItem label={t('system.employeeNo')}>
            <TextInput
              value={list.draft.empNo}
              maxLength={10}
              allowClear
              onChange={(e) => list.setDraft({ empNo: e.target.value })}
              onPressEnter={runSearch}
            />
          </SysFilterItem>
          <SysFilterItem label={t('system.employeeName')}>
            <TextInput
              value={list.draft.empNm}
              maxLength={100}
              allowClear
              onChange={(e) => list.setDraft({ empNm: e.target.value })}
              onPressEnter={runSearch}
            />
          </SysFilterItem>
          <SysFilterItem label={t('system.department')}>
            <AppSelect options={getDepartmentOptions()} value={ALL} />
          </SysFilterItem>
        </SysFilterPanel>
        <SysSearchActions
          onReset={() => {
            if (!list.reset()) void refetch();
          }}
          onSearch={runSearch}
          loading={isFetching}
        />
        <div className={styles.staffResults}>
          <SysSectionHeader
            total={total}
            actions={
              picked.length > 0 ? (
                <span>
                  {picked.length} {t('system.selected')}
                </span>
              ) : undefined
            }
          />
          <SysTable<EmployeeLookup>
            rowKey="empNo"
            tableLayout="fixed"
            columns={getColumns()}
            dataSource={data?.content ?? []}
            loading={isFetching}
            scroll={{ y: 380 }}
            sort={list.sort}
            onSortChange={list.setSort}
            rowSelection={{
              columnWidth: 55,
              preserveSelectedRowKeys: true,
              selectedRowKeys: picked,
              onChange: (keys) => setPicked(keys.map(String)),
            }}
          />
          <SysPager
            page={list.page}
            pageSize={SYS_PAGE_SIZE}
            total={total}
            onChange={list.setPage}
          />
        </div>
      </div>
    </SysFormModal>
  );
}
