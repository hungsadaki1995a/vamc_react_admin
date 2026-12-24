import { useState } from 'react';
import type { TableColumnsType } from 'antd';
import AppSelect from '@/components/inputs/AppSelect';
import TextInput from '@/components/inputs/TextInput';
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
import { ALL, SYS_CODE_PAGE_SIZE } from '@/config/sys-constants';
import { useDetailHandoff, useOpenDetail } from '@/hooks/use-detail-handoff';
import { useMenuPermission } from '@/hooks/use-menu-permission';
import { usePagedList } from '@/hooks/use-paged-list';
import { formatSysDateTime } from '@/utils/system-utils';
import type { CollateralAssetDetail, CollateralAssetItem } from '@/api/npl/npl-api';
import {
  DISCLOSURE_BY_CODE,
  DISCLOSURE_STATUS,
  NPL_MENU,
  formatDmyDash,
} from '../npl-management/npl-utils';
import shared from '../npl-management/npl-management.module.scss';
import CollateralDetailModal from './CollateralDetailModal';
import CollateralFormModal from './CollateralFormModal';
import {
  COLLATERAL_TITLE,
  INITIAL_FILTER,
  changedBy,
  childrenOf,
  formatListAmount,
  linkedNplText,
  toCollateralSearch,
  toOptions,
} from './collateral-utils';
import type { CollateralFilter } from './collateral-utils';
import {
  useCollateralAssets,
  useCollateralTypeTree,
  useDownloadCollateralAssetsExcel,
  useLegalStatuses,
} from './use-collateral-assets';
import styles from './collateral-asset.module.scss';

// Collateral Asset Management - List (VPA04030001, menu A04030000).
// The server cannot sort by Total Collateral Value, Appraisal Date and Modified By.

const BREADCRUMB = ['NPL Information Management', COLLATERAL_TITLE];
const ALL_OPTION = { value: ALL, label: 'All' };

const LINKED_OPTIONS = [
  ALL_OPTION,
  { value: 'Y', label: 'Linked' },
  { value: 'N', label: 'Not Linked' },
];

const SEARCH_BY_OPTIONS = [
  { value: 'cltrAstCd', label: 'Collateral Asset Code' },
  { value: 'cltrAstNm', label: 'Collateral Name' },
  { value: 'bndCd', label: 'NPL Code' },
];

/** Latest Modified Date first. */
const DEFAULT_SORT = { sortBy: 'mdfcnDt', sortDirection: 'DESC' } as const;

const orDash = (value?: string) => value || '-';

/** Register/edit popup target: `null` = closed, `'new'` = register mode, an asset = edit mode. */
type FormTarget = CollateralAssetDetail | 'new' | null;

export default function CollateralAssetManagement() {
  const { canWrite } = useMenuPermission();
  const list = usePagedList<CollateralFilter>(INITIAL_FILTER, {
    pageSize: SYS_CODE_PAGE_SIZE,
    defaultSort: DEFAULT_SORT,
  });
  const search = toCollateralSearch(list.applied);
  const { data, isFetching, refetch } = useCollateralAssets(search, list.pageQuery);
  const downloadExcel = useDownloadCollateralAssetsExcel();
  const tree = useCollateralTypeTree();
  const legalStatuses = useLegalStatuses();
  const openNpl = useOpenDetail(NPL_MENU);
  const [detailCd, setDetailCd] = useState<string | null>(null);
  const [formTarget, setFormTarget] = useState<FormTarget>(null);
  useDetailHandoff(setDetailCd);

  const total = data?.totalElements ?? 0;
  const legalStatusName = (code?: string) => legalStatuses.find(({ cd }) => cd === code)?.cdNm;

  const handleSearch = () => {
    if (!list.search()) void refetch();
  };
  const handleReset = () => {
    if (!list.reset()) void refetch();
  };

  const columns: TableColumnsType<CollateralAssetItem> = [
    {
      title: 'Collateral Asset Code',
      dataIndex: 'cltrAstCd',
      sorter: true,
      width: 166,
      align: 'center',
      render: (v: string) => (
        <button type="button" className={shared.link} onClick={() => setDetailCd(v)}>
          {v}
        </button>
      ),
    },
    {
      title: 'Collateral Name',
      dataIndex: 'cltrAstNm',
      sorter: true,
      width: 180,
      ellipsis: true,
      render: orDash,
    },
    {
      title: 'Disclosure Status',
      // Sort field of the server for this column.
      dataIndex: 'expsrBndCnt',
      sorter: true,
      width: 144,
      align: 'center',
      render: (_, { expsrSttsCd }) => {
        const status = expsrSttsCd ? DISCLOSURE_STATUS[DISCLOSURE_BY_CODE[expsrSttsCd]] : undefined;
        return status ? <StatusBadge tone={status.tone}>{status.label}</StatusBadge> : '-';
      },
    },
    {
      title: 'Collateral Category',
      dataIndex: 'cltrAstLclsfCd',
      sorter: true,
      width: 155,
      align: 'center',
      render: (v: string | undefined, row) => row.cltrAstLclsfNm || v || '-',
    },
    {
      title: 'Collateral Type',
      dataIndex: 'cltrAstTypeCd',
      sorter: true,
      width: 150,
      align: 'center',
      render: (v: string | undefined, row) => row.cltrAstTypeNm || v || '-',
    },
    {
      title: 'Location (Province / City)',
      dataIndex: 'mctpvNm',
      sorter: true,
      width: 186,
      ellipsis: true,
      render: orDash,
    },
    {
      title: 'NPL Code',
      dataIndex: 'rprsBndCd',
      sorter: true,
      width: 170,
      align: 'center',
      render: (v: string | undefined, row) => {
        if (!v) return '-';
        if (!openNpl) return linkedNplText(row);
        return (
          <button type="button" className={shared.link} onClick={() => openNpl(v)}>
            {linkedNplText(row)}
          </button>
        );
      },
    },
    {
      title: 'Total Collateral Value (VND mil.)',
      dataIndex: 'totCltAmt',
      width: 223,
      align: 'right',
      render: (v?: number) => formatListAmount(v),
    },
    {
      title: 'Appraisal Date',
      dataIndex: 'aprDmy',
      width: 123,
      align: 'center',
      render: (v?: string) => formatDmyDash(v) ?? '-',
    },
    {
      title: 'Collateral Value for Customer Loan (VND mil.)',
      dataIndex: 'cltrScpAmt',
      sorter: true,
      width: 310,
      align: 'right',
      render: (v: number | undefined, row) => formatListAmount(v, row.crncCd),
    },
    {
      title: 'Legal Status',
      dataIndex: 'cltrAstLglSttsCd',
      sorter: true,
      width: 120,
      align: 'center',
      render: (v: string | undefined, row) =>
        legalStatusName(v) ?? row.cltrAstLglSttsNm ?? orDash(v),
    },
    {
      title: 'Watchlisted',
      dataIndex: 'itrstCnt',
      sorter: true,
      width: 112,
      align: 'right',
      render: (v?: number) => v ?? 0,
    },
    {
      title: 'Modified By',
      dataIndex: 'mdfcnByNm',
      width: 140,
      render: (v: string | undefined, row) => changedBy(v, row.mdfcnSrcCd),
    },
    {
      title: 'Modified Date',
      dataIndex: 'mdfcnDt',
      sorter: true,
      width: 125,
      align: 'center',
      render: (v?: string) => formatSysDateTime(v, { dateOnly: true }),
    },
  ];

  return (
    <SysPage fill>
      <SysTitleBar title={COLLATERAL_TITLE} breadcrumb={BREADCRUMB} />
      <SysFilterPanel>
        <SysFilterItem label="Collateral Category">
          <AppSelect<string>
            value={list.draft.category}
            options={[ALL_OPTION, ...toOptions(tree)]}
            onChange={(category) => list.setDraft({ category, type: ALL })}
          />
        </SysFilterItem>
        <SysFilterItem label="Collateral Type">
          <AppSelect<string>
            value={list.draft.category ? list.draft.type : undefined}
            placeholder="Select category first"
            disabled={!list.draft.category}
            options={[ALL_OPTION, ...toOptions(childrenOf(tree, list.draft.category))]}
            onChange={(type) => list.setDraft({ type })}
          />
        </SysFilterItem>
        <SysFilterItem label="Legal Status">
          <AppSelect<string>
            value={list.draft.legalStatus}
            options={[
              ALL_OPTION,
              ...legalStatuses.map(({ cd, cdNm }) => ({ value: cd, label: cdNm })),
            ]}
            onChange={(legalStatus) => list.setDraft({ legalStatus })}
          />
        </SysFilterItem>
        {/* Design: Search and Linked start the second row. */}
        <span />
        <SysFilterItem label="Search">
          <div className={shared.searchBy}>
            <AppSelect<string>
              className={styles.searchBySelect}
              value={list.draft.searchBy}
              options={SEARCH_BY_OPTIONS}
              popupMatchSelectWidth={false}
              onChange={(searchBy) =>
                list.setDraft({ searchBy: searchBy as CollateralFilter['searchBy'] })
              }
            />
            <TextInput
              className={shared.searchByInput}
              value={list.draft.keyword}
              maxLength={100}
              onChange={(e) => list.setDraft({ keyword: e.target.value })}
              onPressEnter={handleSearch}
            />
          </div>
        </SysFilterItem>
        <SysFilterItem label="Linked">
          <AppSelect<string>
            value={list.draft.linkedYn}
            options={LINKED_OPTIONS}
            onChange={(linkedYn) =>
              list.setDraft({ linkedYn: linkedYn as CollateralFilter['linkedYn'] })
            }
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
            onClick={() => downloadExcel.mutate(search)}
          />
        }
        primaryActions={
          canWrite && (
            <SysButton look="navy" onClick={() => setFormTarget('new')}>
              New
            </SysButton>
          )
        }
      />
      <div className={shared.listBody}>
        <SysTable<CollateralAssetItem>
          fill
          rowKey="cltrAstCd"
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
        <CollateralDetailModal
          key={`detail-${detailCd}`}
          cltrAstCd={detailCd}
          canWrite={canWrite}
          onEdit={setFormTarget}
          onClose={() => setDetailCd(null)}
        />
      )}
      {formTarget && (
        <CollateralFormModal
          key={formTarget === 'new' ? 'form-new' : `form-${formTarget.cltrAstCd}`}
          asset={formTarget === 'new' ? undefined : formTarget}
          onClose={() => setFormTarget(null)}
        />
      )}
    </SysPage>
  );
}
