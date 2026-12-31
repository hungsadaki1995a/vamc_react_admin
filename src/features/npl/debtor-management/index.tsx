import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import type { TableColumnsType } from 'antd';
import AppSelect from '@/components/inputs/AppSelect';
import TextInput from '@/components/inputs/TextInput';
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
} from '@/components/common/sys-ui/SysListUi';
import { ALL, SYS_CODE_PAGE_SIZE } from '@/config/sys-constants';
import { useDetailHandoff } from '@/hooks/use-detail-handoff';
import { useMenuPermission } from '@/hooks/use-menu-permission';
import { usePagedList } from '@/hooks/use-paged-list';
import { formatSysDateTime } from '@/utils/system-utils';
import type { DebtorDetail, DebtorItem } from '@/api/npl/npl-api';
import { changedBy, codeLabel } from '../collateral-asset-management/collateral-utils';
import shared from '../npl-management/npl-management.module.scss';
import DebtorDetailModal from './DebtorDetailModal';
import DebtorFormModal from './DebtorFormModal';
import {
  INITIAL_FILTER,
  KEYWORD_MAX,
  customerTypeOptions,
  maskCic,
  principalTexts,
  toDebtorSearch,
} from './debtor-utils';
import type { DebtorFilter } from './debtor-utils';
import { useDebtors, useDebtorTypes, useDownloadDebtorsExcel } from './use-debtors';
import styles from './debtor-management.module.scss';

// Debtor Management - List (VPA04040001, menu A04040000).

/** Latest Modified Date first. */
const DEFAULT_SORT = { sortBy: 'mdfcnDt', sortDirection: 'DESC' } as const;

const count = (value?: number) => value ?? 0;

/** Register/edit popup target: `null` = closed, `'new'` = register mode, a debtor = edit mode. */
type FormTarget = DebtorDetail | 'new' | null;

export default function DebtorManagement() {
  const { t } = useTranslation();
  const { canWrite } = useMenuPermission();
  const title = t('npl.debtor.title');
  const breadcrumb = [t('npl.common.breadcrumbRoot'), title];
  const allOption = { value: ALL, label: t('npl.common.all') };
  const linkedOptions = [
    allOption,
    { value: 'Y', label: t('npl.common.linked') },
    { value: 'N', label: t('npl.collateral.notLinked') },
  ];
  const searchByOptions = [
    { value: 'dbtrCd', label: t('npl.debtor.searchBy.dbtrCd') },
    { value: 'dbtrNm', label: t('npl.debtor.searchBy.dbtrNm') },
    { value: 'cicCd', label: t('npl.debtor.searchBy.cicCd') },
  ];
  const list = usePagedList<DebtorFilter>(INITIAL_FILTER, {
    pageSize: SYS_CODE_PAGE_SIZE,
    defaultSort: DEFAULT_SORT,
  });
  const search = toDebtorSearch(list.applied);
  const { data, isFetching, refetch } = useDebtors(search, list.pageQuery);
  const debtorTypes = useDebtorTypes();
  const downloadExcel = useDownloadDebtorsExcel();
  const [detailCd, setDetailCd] = useState<string | null>(null);
  const [formTarget, setFormTarget] = useState<FormTarget>(null);
  useDetailHandoff(setDetailCd);

  const total = data?.totalElements ?? 0;

  const handleSearch = () => {
    if (!list.search()) void refetch();
  };
  const handleReset = () => {
    if (!list.reset()) void refetch();
  };
  const handleSearchBy = (value: string) => {
    const searchBy = value as DebtorFilter['searchBy'];
    list.setDraft({ searchBy, keyword: list.draft.keyword.slice(0, KEYWORD_MAX[searchBy]) });
  };

  const columns: TableColumnsType<DebtorItem> = [
    {
      title: t('npl.debtor.columns.debtorCode'),
      dataIndex: 'dbtrCd',
      sorter: true,
      width: 124,
      align: 'center',
      render: (v: string) => (
        <button type="button" className={shared.link} onClick={() => setDetailCd(v)}>
          {v}
        </button>
      ),
    },
    {
      title: t('npl.debtor.columns.name'),
      dataIndex: 'dbtrNm',
      sorter: true,
      ellipsis: true,
      render: (v?: string) => v || '-',
    },
    {
      title: t('npl.debtor.columns.type'),
      dataIndex: 'dbtrTypeCd',
      sorter: true,
      width: 96,
      align: 'center',
      render: (v?: string) => codeLabel(customerTypeOptions(), v) ?? '-',
    },
    {
      title: t('npl.debtor.columns.cicCustomerNo'),
      dataIndex: 'cicCd',
      sorter: true,
      width: 150,
      align: 'center',
      render: maskCic,
    },
    {
      title: t('npl.debtor.columns.npls'),
      dataIndex: 'linkedNplCnt',
      sorter: true,
      width: 90,
      align: 'right',
      render: count,
    },
    {
      title: t('npl.debtor.columns.totalPrincipal'),
      // Sort field of the server for this column.
      dataIndex: 'totPrnBlnc',
      sorter: true,
      width: 210,
      align: 'right',
      render: (_, row) => (
        <span className={styles.lines}>
          {principalTexts(row.totPrnBlncs, true).join('\n') || '-'}
        </span>
      ),
    },
    {
      title: t('npl.debtor.columns.collaterals'),
      dataIndex: 'cltrCnt',
      sorter: true,
      width: 112,
      align: 'right',
      render: count,
    },
    {
      title: t('npl.common.modifiedBy'),
      dataIndex: 'mdfcnByNm',
      sorter: true,
      width: 150,
      ellipsis: true,
      render: (v: string | undefined, row) => changedBy(v, row.mdfcnSrcCd),
    },
    {
      title: t('npl.common.modifiedDate'),
      dataIndex: 'mdfcnDt',
      sorter: true,
      width: 126,
      align: 'center',
      render: (v?: string) => formatSysDateTime(v, { dateOnly: true }),
    },
  ];

  return (
    <SysPage fill>
      <SysTitleBar title={title} breadcrumb={breadcrumb} />
      <SysFilterPanel className={styles.filter}>
        <SysFilterItem label={t('npl.debtor.filters.type')}>
          <AppSelect<string>
            value={list.draft.type}
            options={[allOption, ...debtorTypes]}
            onChange={(type) => list.setDraft({ type })}
          />
        </SysFilterItem>
        <SysFilterItem label={t('npl.debtor.filters.search')}>
          <div className={shared.searchBy}>
            <AppSelect<string>
              className={styles.searchBySelect}
              value={list.draft.searchBy}
              options={searchByOptions}
              popupMatchSelectWidth={false}
              onChange={handleSearchBy}
            />
            <TextInput
              className={shared.searchByInput}
              value={list.draft.keyword}
              maxLength={KEYWORD_MAX[list.draft.searchBy]}
              onChange={(e) => list.setDraft({ keyword: e.target.value })}
              onPressEnter={handleSearch}
            />
          </div>
        </SysFilterItem>
        <SysFilterItem label={t('npl.debtor.filters.linked')}>
          <AppSelect<string>
            value={list.draft.linkedYn}
            options={linkedOptions}
            onChange={(linkedYn) =>
              list.setDraft({ linkedYn: linkedYn as DebtorFilter['linkedYn'] })
            }
          />
        </SysFilterItem>
        <SysFilterItem label={t('npl.debtor.filters.financialInstitution')}>
          <TextInput
            value={list.draft.institution}
            maxLength={200}
            onChange={(e) => list.setDraft({ institution: e.target.value })}
            onPressEnter={handleSearch}
          />
        </SysFilterItem>
      </SysFilterPanel>
      <SysSearchActions onReset={handleReset} onSearch={handleSearch} loading={isFetching} />
      <SysSectionHeader
        total={total}
        actions={
          <SysExcelButton
            loading={downloadExcel.isPending}
            disabled={total === 0}
            onClick={() => downloadExcel.mutate({ ...search, ...list.sort })}
          />
        }
        primaryActions={
          canWrite && (
            <SysButton look="navy" onClick={() => setFormTarget('new')}>
              {t('npl.common.new')}
            </SysButton>
          )
        }
      />
      <div className={shared.listBody}>
        <SysTable<DebtorItem>
          fill
          rowKey="dbtrCd"
          columns={columns}
          dataSource={data?.content ?? []}
          loading={isFetching}
          sort={list.sort}
          onSortChange={list.setSort}
        />
        <SysPager
          page={list.page}
          pageSize={SYS_CODE_PAGE_SIZE}
          total={total}
          onChange={list.setPage}
        />
      </div>

      {detailCd && (
        <DebtorDetailModal
          key={`detail-${detailCd}`}
          dbtrCd={detailCd}
          canWrite={canWrite}
          onEdit={setFormTarget}
          onClose={() => setDetailCd(null)}
        />
      )}
      {formTarget && (
        <DebtorFormModal
          key={formTarget === 'new' ? 'form-new' : `form-${formTarget.dbtrCd}`}
          debtor={formTarget === 'new' ? undefined : formTarget}
          onClose={() => setFormTarget(null)}
        />
      )}
    </SysPage>
  );
}
