import { useState } from 'react';
import { useTranslation } from 'react-i18next';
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
import { INITIAL_FILTER, KEYWORD_MAX, LINK_CHANGE, toMappingSearch } from './mapping-utils';
import type { MappingFilter } from './mapping-utils';
import { useNplMappings } from './use-npl-mappings';
import styles from './npl-collateral-mapping.module.scss';

// NPL-Collateral Mapping (VPA04060001, menu A04060000): NPLs (left) + linked collateral assets of the selected one (right).

/** Latest Modified Date first. */
const DEFAULT_SORT = { sortBy: 'mdfcnDt', sortDirection: 'DESC' } as const;

const text = (value?: string) => value || '-';

export default function NplCollateralMapping() {
  const { t } = useTranslation();
  const { canWrite } = useMenuPermission();
  const title = t('npl.mapping.title');
  const breadcrumb = [t('npl.common.breadcrumbRoot'), title];
  const searchByOptions = [
    { value: 'LOAN_CTRT_NO', label: t('npl.mapping.searchBy.LOAN_CTRT_NO') },
    { value: 'BND_CD', label: t('npl.mapping.searchBy.BND_CD') },
    { value: 'DBTR_NM', label: t('npl.mapping.searchBy.DBTR_NM') },
    { value: 'CUS_NUM', label: t('npl.mapping.searchBy.CUS_NUM') },
  ];
  const linkedOptions = [
    { value: ALL, label: t('npl.common.all') },
    { value: 'Y', label: t('npl.common.linked') },
    { value: 'N', label: t('npl.collateral.notLinked') },
  ];
  const columns: TableColumnsType<NplMappingItem> = [
    {
      title: t('npl.mapping.columns.nplCode'),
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
      title: t('npl.mapping.columns.loanContractNo'),
      dataIndex: 'loanCtrtNo',
      sorter: true,
      width: 146,
      ellipsis: true,
      render: text,
    },
    {
      title: t('npl.mapping.columns.debtor'),
      dataIndex: 'dbtrCd',
      sorter: true,
      width: 106,
      ellipsis: true,
      render: text,
    },
    {
      title: t('npl.mapping.columns.lotCode'),
      dataIndex: 'bndLotNo',
      sorter: true,
      ellipsis: true,
      render: text,
    },
    {
      title: t('npl.mapping.columns.linkedCollaterals'),
      dataIndex: 'cltrAstCnt',
      sorter: true,
      width: 142,
      align: 'center',
      render: (v?: number) => v ?? 0,
    },
    {
      title: t('npl.mapping.columns.linkChange'),
      dataIndex: 'chgPsblCd',
      sorter: true,
      width: 148,
      align: 'center',
      render: (v?: LinkChange) => {
        const change = v && LINK_CHANGE[v];
        return change ? (
          <StatusBadge tone={change.tone}>{t(`npl.mapping.linkChange.${v}`)}</StatusBadge>
        ) : (
          text(v)
        );
      },
    },
  ];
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
      <SysTitleBar title={title} breadcrumb={breadcrumb} />
      <SysFilterPanel>
        <SysFilterItem label={t('npl.common.search')}>
          <div className={shared.searchBy}>
            <AppSelect<string>
              className={styles.searchBySelect}
              value={list.draft.searchType}
              options={searchByOptions}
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
        <SysFilterItem label={t('npl.common.linked')}>
          <AppSelect<string>
            className={styles.linkedSelect}
            value={list.draft.linkedYn}
            options={linkedOptions}
            onChange={(linkedYn) => list.setDraft({ linkedYn })}
          />
        </SysFilterItem>
      </SysFilterPanel>
      <SysSearchActions onReset={handleReset} onSearch={handleSearch} loading={isFetching} />
      <SysSplit
        left={
          <>
            <SysSectionHeader title={t('npl.mapping.nplSection')} total={total} />
            <div className={shared.listBody}>
              <SysTable<NplMappingItem>
                fill
                tableLayout="fixed"
                scroll={{ x: 740 }}
                rowKey="bndCd"
                columns={columns}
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
