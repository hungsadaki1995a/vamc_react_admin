import { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import type { TableColumnsType } from 'antd';
import AppSelect from '@/components/inputs/AppSelect';
import { useMenuPermission } from '@/hooks/use-menu-permission';
import type { TermsPolicyItem, TermsPolicySearch, TermsStatus } from '@/api/system/terms-api';
import {
  DateTimeText,
  StatusBadge,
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
import { ALL, SYS_PAGE_SIZE } from '@/config/sys-constants';
import { usePagedList } from '@/hooks/use-paged-list';
import { TERMS_STATUS_TONE, codeLabel } from './terms-constants';
import { TermsModal } from './TermsModal';
import { useTermsCodes, useTermsPolicies } from './use-terms-policies';
import styles from './terms-management.module.scss';

// VPA09010701 Terms Management: versions of Terms of Use / Privacy Policy by effective date.

const INITIAL_FILTER: TermsPolicySearch = { type: '', status: '' };

export default function TermsManagement() {
  const { t } = useTranslation();
  const { canWrite } = useMenuPermission();
  const list = usePagedList<TermsPolicySearch>(INITIAL_FILTER);
  // undefined = closed, null = register, string = row opened.
  const [openId, setOpenId] = useState<string | null | undefined>(undefined);
  const { data, isFetching, refetch } = useTermsPolicies(list.applied, list.pageQuery);
  // Loaded once here and handed to the modal, so opening it needs no extra call.
  const { typeOptions, statusOptions } = useTermsCodes();
  const typeFilterOptions = useMemo(
    () => [{ value: ALL, label: t('common.all') }, ...typeOptions],
    [typeOptions, t],
  );
  const statusFilterOptions = useMemo(
    () => [{ value: ALL, label: t('common.all') }, ...statusOptions],
    [statusOptions, t],
  );

  const columns: TableColumnsType<TermsPolicyItem> = [
    {
      title: t('system.effectiveDate'),
      dataIndex: 'effectiveDate',
      sorter: true,
      align: 'center',
      width: 130,
      render: (v?: string) => <DateTimeText value={v} dateOnly />,
    },
    {
      title: t('system.status'),
      dataIndex: 'status',
      sorter: true,
      align: 'center',
      width: 140,
      render: (v?: TermsStatus) =>
        v ? (
          <StatusBadge tone={TERMS_STATUS_TONE[v] ?? 'gray'}>
            {codeLabel(statusOptions, v)}
          </StatusBadge>
        ) : (
          '-'
        ),
    },
    {
      title: t('system.termsType'),
      dataIndex: 'type',
      sorter: true,
      align: 'center',
      width: 180,
      render: (v: string) => codeLabel(typeOptions, v),
    },
    {
      title: t('system.language'),
      dataIndex: 'languages',
      // Sorted on the server by whether an English version exists (VN before VN, EN when ascending).
      key: 'hasEn',
      sorter: true,
      // Frame: Language, Registered By and Registered Date values are left-aligned (headers stay centered).
      render: (v?: string[]) => (v?.length ? v.join(', ') : '-'),
    },
    {
      title: t('system.registeredBy'),
      dataIndex: 'crtByNm',
      key: 'crtByNm',
      sorter: true,
      width: 240,
      ellipsis: true,
      render: (v: string | undefined, row) => v || row.crtBy || '-',
    },
    {
      title: t('common.registeredDate'),
      dataIndex: 'crtDt',
      sorter: true,
      width: 280,
      render: (v?: string) => <DateTimeText value={v} dateOnly />,
    },
  ];

  return (
    <SysPage>
      <SysTitleBar
        title={t('system.termsManagement')}
        breadcrumb={[
          t('system.systemOperationManagement'),
          t('system.nplPlatformManagement'),
          t('system.termsManagement'),
        ]}
      />
      <SysFilterPanel>
        <SysFilterItem label={t('system.termsType')}>
          <AppSelect
            options={typeFilterOptions}
            value={list.draft.type}
            onChange={(type) => list.setDraft({ type })}
          />
        </SysFilterItem>
        <SysFilterItem label={t('system.status')}>
          <AppSelect
            options={statusFilterOptions}
            value={list.draft.status}
            onChange={(status) => list.setDraft({ status })}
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
      <SysTable<TermsPolicyItem>
        rowKey="termsId"
        className={styles.listTable}
        fill
        tableLayout="fixed"
        scroll={{ x: 1100 }}
        columns={columns}
        dataSource={data?.content}
        loading={isFetching}
        onRowClick={(row) => setOpenId(row.termsId)}
        sort={list.sort}
        onSortChange={list.setSort}
      />
      <SysPager
        page={list.page}
        pageSize={SYS_PAGE_SIZE}
        total={data?.totalElements ?? 0}
        onChange={list.setPage}
      />

      {openId !== undefined && (
        <TermsModal
          key={openId ?? 'new'}
          termsId={openId}
          typeOptions={typeOptions}
          canWrite={canWrite}
          onClose={() => setOpenId(undefined)}
        />
      )}
    </SysPage>
  );
}
