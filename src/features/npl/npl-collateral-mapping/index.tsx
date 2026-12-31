import { useState } from 'react';
import type { TableColumnsType } from 'antd';
import AppSelect from '@/components/inputs/AppSelect';
import TextInput from '@/components/inputs/TextInput';
import {
  StatusBadge,
  SysFilterItem,
  SysFilterPanel,
  SysPage,
  SysPager,
  SysSearchActions,
  SysSectionHeader,
  SysSplit,
  SysTable,
  SysTitleBar,
} from '@/components/common/sys-ui/SysListUi';
import { ALL, SYS_CODE_PAGE_SIZE } from '@/config/sys-constants';
import { useMenuPermission } from '@/hooks/use-menu-permission';
import { usePagedList } from '@/hooks/use-paged-list';
import type { LinkChange, NplMappingItem } from '@/api/npl/npl-api';
import shared from '../npl-management/npl-management.module.scss';
import LinkedCollateralPanel from './LinkedCollateralPanel';
import {
  INITIAL_FILTER,
  KEYWORD_MAX,
  LINK_CHANGE,
  MAPPING_TITLE,
  toMappingSearch,
} from './mapping-utils';
import type { MappingFilter } from './mapping-utils';
import { useNplMappings } from './use-npl-mappings';
import styles from './npl-collateral-mapping.module.scss';

// NPL-Collateral Mapping (VPA04060001, menu A04060000): NPLs (left) + linked collateral assets of the selected one (right).

const BREADCRUMB = ['NPL Information Management', MAPPING_TITLE];

const SEARCH_BY_OPTIONS = [
  { value: 'LOAN_CTRT_NO', label: 'Loan Contract No.' },
  { value: 'BND_CD', label: 'NPL Code' },
  { value: 'DBTR_NM', label: 'Customer Name' },
  { value: 'CUS_NUM', label: 'Customer No.' },
];
const LINKED_OPTIONS = [
  { value: ALL, label: 'All' },
  { value: 'Y', label: 'Linked' },
  { value: 'N', label: 'Not Linked' },
];

/** Latest Modified Date first. */
const DEFAULT_SORT = { sortBy: 'mdfcnDt', sortDirection: 'DESC' } as const;

const text = (value?: string) => value || '-';

const COLUMNS: TableColumnsType<NplMappingItem> = [
  {
    title: 'NPL Code',
    dataIndex: 'bndCd',
    sorter: true,
    width: 108,
    align: 'center',
    // The whole row selects the NPL; the button makes it reachable by keyboard.
    render: (v: string) => (
      <button type="button" className={shared.link}>
        {v}
      </button>
    ),
  },
  {
    title: 'Loan Contract No.',
    dataIndex: 'loanCtrtNo',
    sorter: true,
    width: 146,
    ellipsis: true,
    render: text,
  },
  { title: 'Debtor', dataIndex: 'dbtrCd', sorter: true, width: 106, ellipsis: true, render: text },
  { title: 'LOT Code', dataIndex: 'bndLotNo', sorter: true, ellipsis: true, render: text },
  {
    title: 'Linked Collaterals',
    dataIndex: 'cltrAstCnt',
    sorter: true,
    width: 142,
    align: 'center',
    render: (v?: number) => v ?? 0,
  },
  {
    title: 'Link Change',
    dataIndex: 'chgPsblCd',
    sorter: true,
    width: 148,
    align: 'center',
    render: (v?: LinkChange) => {
      const change = v && LINK_CHANGE[v];
      return change ? <StatusBadge tone={change.tone}>{change.label}</StatusBadge> : text(v);
    },
  },
];

export default function NplCollateralMapping() {
  const { canWrite } = useMenuPermission();
  const list = usePagedList<MappingFilter>(INITIAL_FILTER, {
    pageSize: SYS_CODE_PAGE_SIZE,
    defaultSort: DEFAULT_SORT,
  });
  const { data, isFetching, refetch } = useNplMappings(
    toMappingSearch(list.applied),
    list.pageQuery,
  );
  const [selectedCd, setSelectedCd] = useState<string | null>(null);

  const total = data?.totalElements ?? 0;

  const handleSearch = () => {
    if (!list.search()) void refetch();
  };
  const handleReset = () => {
    if (!list.reset()) void refetch();
  };

  return (
    <SysPage fill>
      <SysTitleBar title={MAPPING_TITLE} breadcrumb={BREADCRUMB} />
      <SysFilterPanel>
        <SysFilterItem label="Search" span={2}>
          <div className={shared.searchBy}>
            <AppSelect<string>
              className={styles.searchBySelect}
              value={list.draft.searchType}
              options={SEARCH_BY_OPTIONS}
              onChange={(searchType) =>
                list.setDraft({ searchType: searchType as MappingFilter['searchType'] })
              }
            />
            <TextInput
              className={shared.searchByInput}
              value={list.draft.keyword}
              maxLength={KEYWORD_MAX}
              onChange={(e) => list.setDraft({ keyword: e.target.value })}
              onPressEnter={handleSearch}
            />
          </div>
        </SysFilterItem>
        <SysFilterItem label="Linked">
          <AppSelect<string>
            className={styles.linkedSelect}
            value={list.draft.linkedYn}
            options={LINKED_OPTIONS}
            onChange={(linkedYn) => list.setDraft({ linkedYn })}
          />
        </SysFilterItem>
      </SysFilterPanel>
      <SysSearchActions onReset={handleReset} onSearch={handleSearch} loading={isFetching} />
      <SysSplit
        left={
          <>
            <SysSectionHeader title="NPL" total={total} />
            <div className={shared.listBody}>
              <SysTable<NplMappingItem>
                fill
                tableLayout="fixed"
                scroll={{ x: 740 }}
                rowKey="bndCd"
                columns={COLUMNS}
                dataSource={data?.content ?? []}
                loading={isFetching}
                sort={list.sort}
                onSortChange={list.setSort}
                onRowClick={(row) => setSelectedCd(row.bndCd)}
                selectedRowKey={selectedCd}
              />
              <SysPager
                page={list.page}
                pageSize={SYS_CODE_PAGE_SIZE}
                total={total}
                onChange={list.setPage}
              />
            </div>
          </>
        }
        // Remounted per NPL: changes that were not saved are dropped without asking (design).
        right={
          <LinkedCollateralPanel
            key={selectedCd ?? 'none'}
            bndCd={selectedCd}
            canWrite={canWrite}
          />
        }
      />
    </SysPage>
  );
}
