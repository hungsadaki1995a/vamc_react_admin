import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import type { TableColumnsType } from 'antd';
import AppSelect from '@/components/inputs/AppSelect';
import TextInput from '@/components/inputs/TextInput';
import { useMenuPermission } from '@/hooks/use-menu-permission';
import type { ScreenItem, ScreenSearch, ScreenType } from '@/api/system/program-screen-api';
import {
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
import { ALL, SYS_PAGE_SIZE } from '@/config/sys-constants';
import { usePagedList } from '@/hooks/use-paged-list';
import { businessName, getScreenTypeFilterOptions } from './screen-constants';
import { ScreenModal } from './ScreenModal';
import { useBusinessOptions, useDownloadScreensExcel, useScreens } from './use-screens';
import styles from './screen-management.module.scss';

// VPA09040201 Screen Management.

const INITIAL_FILTER: ScreenSearch = {
  sysSeCd: ALL,
  menuCd: ALL,
  scrnId: '',
  scrnNm: '',
};
const EMPTY = '-';

export default function ScreenManagement() {
  const { t } = useTranslation();
  const { canWrite } = useMenuPermission();
  const list = usePagedList<ScreenSearch>(INITIAL_FILTER);
  const [modalItem, setModalItem] = useState<ScreenItem | null | undefined>(undefined);
  const { data, isFetching, refetch } = useScreens(list.applied, list.pageQuery);
  const excel = useDownloadScreensExcel();
  const businessOptions = useBusinessOptions((list.draft.sysSeCd ?? ALL) as ScreenType | '');

  // Widths follow the design proportions; the fixed layout lets long text ellipsize instead of widening the table.
  const columns: TableColumnsType<ScreenItem> = [
    {
      title: t('system.type'),
      dataIndex: 'sysSeCd',
      sorter: true,
      align: 'center',
      width: 80,
      render: (type?: ScreenType) =>
        type ? (
          <StatusBadge tone={type === 'W' ? 'blue' : 'gray'}>
            {type === 'W' ? t('system.web') : t('system.admin')}
          </StatusBadge>
        ) : (
          EMPTY
        ),
    },
    {
      title: t('system.business'),
      dataIndex: 'menuCd',
      sorter: true,
      width: 170,
      ellipsis: true,
      render: (_v, row) => businessName(row) ?? EMPTY,
    },
    {
      title: t('system.screenId'),
      dataIndex: 'scrnId',
      sorter: true,
      width: 130,
      ellipsis: true,
    },
    {
      title: t('system.screenName'),
      dataIndex: 'scrnNm',
      sorter: true,
      width: 200,
      ellipsis: true,
      render: (v?: string) => v || EMPTY,
    },
    {
      title: t('system.componentPath'),
      dataIndex: 'cmpntPathNm',
      sorter: true,
      width: 220,
      ellipsis: true,
      render: (v?: string) => v || EMPTY,
    },
    {
      title: t('system.labelKey'),
      dataIndex: 'lblCd',
      sorter: true,
      width: 170,
      ellipsis: true,
      render: (v?: string) => v || EMPTY,
    },
    {
      title: t('system.popup'),
      dataIndex: 'popupYn',
      sorter: true,
      width: 80,
      render: (v?: string) => (v === 'Y' ? t('system.yes') : t('system.noValue')),
    },
    {
      title: t('system.remarks'),
      dataIndex: 'scrnExpln',
      sorter: true,
      ellipsis: true,
      render: (v?: string) => v || EMPTY,
    },
  ];

  return (
    <SysPage fill>
      <SysTitleBar
        title={t('system.screenManagement')}
        breadcrumb={[
          t('system.systemOperationManagement'),
          t('system.systemManagement'),
          t('system.screenManagement'),
        ]}
      />
      <SysFilterPanel>
        <SysFilterItem label={t('system.type')}>
          <AppSelect
            options={getScreenTypeFilterOptions()}
            value={list.draft.sysSeCd ?? ALL}
            // Business options depend on the type: a new type clears the business.
            onChange={(v) =>
              list.setDraft({
                sysSeCd: (v ?? ALL) as ScreenType | '',
                menuCd: ALL,
              })
            }
          />
        </SysFilterItem>
        <SysFilterItem label={t('system.business')}>
          <AppSelect
            showSearch
            optionFilterProp="label"
            options={[{ value: ALL, label: t('common.all') }, ...businessOptions]}
            value={list.draft.menuCd ?? ALL}
            onChange={(v) => list.setDraft({ menuCd: String(v ?? ALL) })}
          />
        </SysFilterItem>
        <SysFilterItem label={t('system.screenId')}>
          <TextInput
            value={list.draft.scrnId}
            maxLength={20}
            allowClear
            onChange={(e) => list.setDraft({ scrnId: e.target.value })}
            onPressEnter={() => {
              if (!list.search()) void refetch();
            }}
          />
        </SysFilterItem>
        <SysFilterItem label={t('system.screenName')}>
          <TextInput
            value={list.draft.scrnNm}
            maxLength={200}
            allowClear
            onChange={(e) => list.setDraft({ scrnNm: e.target.value })}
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
            onClick={() =>
              excel.mutate({
                search: list.applied,
                sort: {
                  sortBy: list.sort?.sortBy,
                  sortDirection: list.sort?.sortDirection,
                },
              })
            }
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
        <SysTable<ScreenItem>
          fill
          tableLayout="fixed"
          rowKey="scrnId"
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
        <ScreenModal
          key={modalItem?.scrnId ?? 'new'}
          item={modalItem}
          canWrite={canWrite}
          onClose={() => setModalItem(undefined)}
        />
      )}
    </SysPage>
  );
}
