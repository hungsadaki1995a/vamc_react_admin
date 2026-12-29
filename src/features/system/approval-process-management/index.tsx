import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import type { TableColumnsType } from 'antd';
import AppSelect from '@/components/inputs/AppSelect';
import AppSwitch from '@/components/inputs/AppSwitch';
import TextInput from '@/components/inputs/TextInput';
import { useMenuPermission } from '@/hooks/use-menu-permission';
import { useNotify } from '@/hooks/use-notify';
import type { ApprovalProcessItem, ApprovalProcessSearch } from '@/api/system/approval-process-api';
import {
  DateTimeText,
  SysButton,
  SysFilterItem,
  SysFilterPanel,
  SysPage,
  SysPager,
  SysSearchActions,
  SysSectionHeader,
  SysTable,
  SysTitleBar,
} from '@/components/common/sys-ui/SysListUi';
import { SYS_PAGE_SIZE, getUseYnFilterOptions } from '@/config/sys-constants';
import { SYS_MESSAGES } from '@/config/sys-messages';
import { useSysDialogs } from '@/hooks/use-sys-dialogs';
import { usePagedList } from '@/hooks/use-paged-list';
import { errorMessage } from '@/utils/system-utils';
import { ApprovalProcessModal } from './ApprovalProcessModal';
import { useApprovalProcesses, useUpdateApprovalProcessStatus } from './use-approval-processes';
import styles from './approval-process-management.module.scss';

// Approval Process Management (menu A09040500): approval processes and their ordered steps / roles.

const INITIAL_FILTER: ApprovalProcessSearch = { keyword: '', useYn: '' };

export default function ApprovalProcessManagement() {
  const { t } = useTranslation();
  const { canWrite } = useMenuPermission();
  const { toast } = useNotify();
  const { confirm } = useSysDialogs();
  const list = usePagedList<ApprovalProcessSearch>(INITIAL_FILTER);
  // undefined = closed, null = register, string = row opened.
  const [openId, setOpenId] = useState<string | null | undefined>(undefined);
  const { data, isFetching, refetch } = useApprovalProcesses(list.applied, list.pageQuery);
  const updateStatus = useUpdateApprovalProcessStatus();

  const changeStatus = (row: ApprovalProcessItem, active: boolean) => {
    const apply = async () => {
      try {
        await updateStatus.mutateAsync({ atrzProcId: row.atrzProcId, useYn: active ? 'Y' : 'N' });
        toast.success(SYS_MESSAGES.updated);
      } catch (e) {
        toast.error(errorMessage(e));
      }
    };
    if (active) {
      void apply();
      return;
    }
    confirm({
      content: t('messages.system.approvalProcess.confirmDeactivate'),
      okText: t('messages.dialog.deactivate'),
      onOk: apply,
    });
  };

  const columns: TableColumnsType<ApprovalProcessItem> = [
    { title: t('system.processCode'), dataIndex: 'atrzProcCd' },
    { title: t('system.processName'), dataIndex: 'atrzProcNm' },
    {
      title: t('system.steps'),
      dataIndex: 'stepCount',
      align: 'center',
      render: (v?: number) => v ?? '-',
    },
    {
      title: t('system.use'),
      dataIndex: 'useYn',
      align: 'center',
      render: (v: string, row) => (
        // The switch toggles the status in place; the click must not open the row
        <span onClick={(e) => e.stopPropagation()}>
          <AppSwitch
            checked={v === 'Y'}
            disabled={!canWrite || updateStatus.isPending}
            onChange={(checked) => changeStatus(row, checked)}
          />
        </span>
      ),
    },
    {
      title: t('system.registeredBy'),
      dataIndex: 'crtBy',
      align: 'center',
      render: (v?: string) => v || '-',
    },
    {
      title: t('common.registeredDate'),
      dataIndex: 'crtDt',
      align: 'center',
      render: (v?: string) => <DateTimeText value={v} dateOnly />,
    },
    {
      title: t('common.modifiedDate'),
      dataIndex: 'mdfcnDt',
      align: 'center',
      render: (v?: string) => <DateTimeText value={v} dateOnly />,
    },
  ];

  return (
    <SysPage fill>
      <SysTitleBar
        title={t('system.approvalProcessManagement')}
        breadcrumb={[
          t('system.systemOperationManagement'),
          t('system.systemManagement'),
          t('system.approvalProcessManagement'),
        ]}
      />
      <SysFilterPanel>
        <SysFilterItem label={t('system.codeName')}>
          <TextInput
            placeholder={t('system.processCodeOrName')}
            value={list.draft.keyword}
            onChange={(e) => list.setDraft({ keyword: e.target.value })}
            onPressEnter={() => {
              if (!list.search()) void refetch();
            }}
          />
        </SysFilterItem>
        <SysFilterItem label={t('system.use')}>
          <AppSelect
            options={getUseYnFilterOptions()}
            value={list.draft.useYn}
            onChange={(useYn) => list.setDraft({ useYn })}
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

      <SysSectionHeader
        total={data?.totalElements ?? 0}
        primaryActions={
          canWrite && (
            <SysButton look="navy" onClick={() => setOpenId(null)}>
              {t('common.new')}
            </SysButton>
          )
        }
      />
      <div className={styles.listBody}>
        <SysTable<ApprovalProcessItem>
          fill
          rowKey="atrzProcId"
          columns={columns}
          dataSource={data?.content}
          loading={isFetching}
          onRowClick={(row) => setOpenId(row.atrzProcId)}
        />
        <SysPager
          page={list.page}
          pageSize={SYS_PAGE_SIZE}
          total={data?.totalElements ?? 0}
          onChange={list.setPage}
        />
      </div>

      {openId !== undefined && (
        <ApprovalProcessModal
          key={openId ?? 'new'}
          atrzProcId={openId}
          canWrite={canWrite}
          onClose={() => setOpenId(undefined)}
        />
      )}
    </SysPage>
  );
}
