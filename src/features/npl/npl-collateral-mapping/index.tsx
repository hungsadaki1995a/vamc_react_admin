import { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import type { TFunction } from 'i18next';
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
import { INITIAL_FILTER, KEYWORD_MAX, LINK_CHANGE_TONE, toMappingSearch } from './mapping-utils';
import type { MappingFilter } from './mapping-utils';
import { useNplMappings } from './use-npl-mappings';
import styles from './npl-collateral-mapping.module.scss';

// NPL-Collateral Mapping (VPA04060001, menu A04060000): NPLs (left) + linked collateral assets of the selected one (right).

/** Latest Modified Date first. */
const DEFAULT_SORT = { sortBy: 'mdfcnDt', sortDirection: 'DESC' } as const;

const text = (value?: string) => value || '-';

const columnsOf = (t: TFunction): TableColumnsType<NplMappingItem> => [
  {
    title: t('npl.mapping.nplCode'),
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
    title: t('npl.mapping.loanContractNo'),
    dataIndex: 'loanCtrtNo',
    sorter: true,
    width: 146,
    ellipsis: true,
    render: text,
  },
  {
    title: t('npl.mapping.debtor'),
    dataIndex: 'dbtrCd',
    sorter: true,
    width: 106,
    ellipsis: true,
    render: text,
  },
  {
    title: t('npl.mapping.lotCode'),
    dataIndex: 'bndLotNo',
    sorter: true,
    ellipsis: true,
    render: text,
  },
  {
    title: t('npl.mapping.linkedCollaterals'),
    dataIndex: 'cltrAstCnt',
    sorter: true,
    width: 142,
    align: 'center',
    render: (v?: number) => v ?? 0,
  },
  {
    title: t('npl.mapping.linkChange'),
    dataIndex: 'chgPsblCd',
    sorter: true,
    width: 148,
    align: 'center',
    render: (v?: LinkChange) => {
      const tone = v && LINK_CHANGE_TONE[v];
      return tone ? (
        <StatusBadge tone={tone}>{t(`npl.mapping.linkChangeStatus.${v}`)}</StatusBadge>
      ) : (
        text(v)
      );
    },
  },
];

export default function NplCollateralMapping() {
  const { t } = useTranslation();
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
  const title = t('npl.mapping.title');
  const columns = useMemo(() => columnsOf(t), [t]);
  const searchByOptions = [
    { value: 'LOAN_CTRT_NO', label: t('npl.mapping.loanContractNo') },
    { value: 'BND_CD', label: t('npl.mapping.nplCode') },
    { value: 'DBTR_NM', label: t('npl.mapping.customerName') },
    { value: 'CUS_NUM', label: t('npl.mapping.customerNo') },
  ];
  const linkedOptions = [
    { value: ALL, label: t('common.all') },
    { value: 'Y', label: t('npl.mapping.linked') },
    { value: 'N', label: t('npl.mapping.notLinked') },
  ];

  const handleSearch = () => {
    if (!list.search()) void refetch();
  };
  const handleReset = () => {
    if (!list.reset()) void refetch();
  };

  return (
    <SysPage fill>
      <SysTitleBar title={title} breadcrumb={[t('npl.mapping.menuGroup'), title]} />
      <SysFilterPanel>
        <SysFilterItem label={t('common.search')} span={2}>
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
        <SysFilterItem label={t('npl.mapping.linkedFilter')}>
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
            <SysSectionHeader title="NPL" total={total} />
            <div className={shared.listBody}>
              <SysTable<NplMappingItem>
                fill
                className={styles.nplTable}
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
