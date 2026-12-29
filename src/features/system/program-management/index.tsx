import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import type { TableColumnsType } from 'antd';
import AppSelect from '@/components/inputs/AppSelect';
import TextInput from '@/components/inputs/TextInput';
import { useMenuPermission } from '@/hooks/use-menu-permission';
import type { ProgramItem, ProgramSearch } from '@/api/system/program-screen-api';
import {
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
  UseBadge,
} from '@/components/common/sys-ui/SysListUi';
import { SYS_PAGE_SIZE, getUseYnFilterOptions } from '@/config/sys-constants';
import { usePagedList } from '@/hooks/use-paged-list';
import { getProgramTypeFilterOptions, programTypeLabel } from './program-constants';
import { ProgramModal } from './ProgramModal';
import { useDownloadProgramsExcel, usePrograms } from './use-programs';
import styles from './program-management.module.scss';

// VPA09040101 Program Management (no delete: unused programs are set Inactive).

const INITIAL_FILTER: ProgramSearch = {
  useYn: '',
  prgrmSeCd: '',
  prgrmCd: '',
  prgrmNm: '',
};

export default function ProgramManagement() {
  const { t } = useTranslation();
  const { canWrite } = useMenuPermission();
  const list = usePagedList<ProgramSearch>(INITIAL_FILTER);
  const [modalItem, setModalItem] = useState<ProgramItem | null | undefined>(undefined);
  const { data, isFetching, refetch } = usePrograms(list.applied, list.pageQuery);
  const excel = useDownloadProgramsExcel();

  const columns: TableColumnsType<ProgramItem> = [
    {
      title: t('system.use'),
      dataIndex: 'useYn',
      sorter: true,
      align: 'center',
      width: 80,
      render: (v: string) => <UseBadge value={v} />,
    },
    { title: t('system.menuCode'), dataIndex: 'menuCd', sorter: true, width: 200 },
    { title: t('system.programCode'), dataIndex: 'prgrmCd', sorter: true, width: 200 },
    {
      title: t('system.type'),
      dataIndex: 'prgrmSeCd',
      sorter: true,
      width: 90,
      render: (v: string) => programTypeLabel(v),
    },
    { title: t('common.order'), dataIndex: 'prgrmSeq', sorter: true, width: 80 },
    { title: t('system.programName'), dataIndex: 'prgrmNm', sorter: true, width: 240 },
    {
      title: t('system.programDescription'),
      dataIndex: 'prgrmExpln',
      sorter: true,
      render: (v?: string) => <span className={styles.ellipsis}>{v || '-'}</span>,
    },
  ];

  return (
    <SysPage fill>
      <SysTitleBar
        title={t('system.programManagement')}
        breadcrumb={[
          t('system.systemOperationManagement'),
          t('system.systemManagement'),
          t('system.programManagement'),
        ]}
      />
      <SysFilterPanel>
        <SysFilterItem label={t('system.use')}>
          <AppSelect
            options={getUseYnFilterOptions()}
            value={list.draft.useYn}
            onChange={(useYn) => list.setDraft({ useYn: (useYn ?? '') as ProgramSearch['useYn'] })}
          />
        </SysFilterItem>
        <SysFilterItem label={t('system.type')}>
          <AppSelect
            options={getProgramTypeFilterOptions()}
            value={list.draft.prgrmSeCd}
            onChange={(prgrmSeCd) =>
              list.setDraft({
                prgrmSeCd: (prgrmSeCd ?? '') as ProgramSearch['prgrmSeCd'],
              })
            }
          />
        </SysFilterItem>
        <SysFilterItem label={t('system.programCode')}>
          <TextInput
            value={list.draft.prgrmCd}
            allowClear
            onChange={(e) => list.setDraft({ prgrmCd: e.target.value })}
            onPressEnter={() => {
              if (!list.search()) void refetch();
            }}
          />
        </SysFilterItem>
        <SysFilterItem label={t('system.programName')}>
          <TextInput
            value={list.draft.prgrmNm}
            allowClear
            onChange={(e) => list.setDraft({ prgrmNm: e.target.value })}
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

      <SysSectionHeader
        total={data?.totalElements ?? 0}
        actions={
          <SysExcelButton
            loading={excel.isPending}
            onClick={() => excel.mutate(list.applied)}
            disabled={!data?.totalElements}
          />
        }
        primaryActions={
          canWrite && (
            <SysButton look="navy" onClick={() => setModalItem(null)}>
              {t('common.new')}
            </SysButton>
          )
        }
      />
      <div className={styles.listBody}>
        <SysTable<ProgramItem>
          fill
          rowKey="prgrmCd"
          columns={columns}
          dataSource={data?.content}
          loading={isFetching}
          onRowClick={setModalItem}
          sort={list.sort}
          onSortChange={list.setSort}
        />
        <SysPager
          page={list.page}
          pageSize={SYS_PAGE_SIZE}
          total={data?.totalElements ?? 0}
          onChange={list.setPage}
        />
      </div>

      {modalItem !== undefined && (
        <ProgramModal
          key={modalItem?.prgrmCd ?? 'new'}
          item={modalItem}
          canWrite={canWrite}
          onClose={() => setModalItem(undefined)}
        />
      )}
    </SysPage>
  );
}
