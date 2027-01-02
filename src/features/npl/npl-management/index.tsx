import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import type { TableColumnsType } from 'antd';
import AppCheckbox from '@/components/inputs/AppCheckbox';
import AppRadio from '@/components/inputs/AppRadio';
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
import type { CodeSelectOption } from '@/hooks/use-common-codes';
import { useDetailHandoff, useOpenDetail } from '@/hooks/use-detail-handoff';
import { useMenuPermission } from '@/hooks/use-menu-permission';
import { usePagedList } from '@/hooks/use-paged-list';
import { formatSysDateTime } from '@/utils/system-utils';
import type { NplDetail, NplItem } from '@/api/npl/npl-api';
import { changedBy } from '../collateral-asset-management/collateral-utils';
import NplDetailModal from './NplDetailModal';
import NplFormModal from './NplFormModal';
import {
  DEBTOR_MENU,
  DISCLOSURE_STATUS,
  INITIAL_FILTER,
  MEMBER_REGISTERED,
  disclosureStatus,
  formatDmyDash,
  formatMoney,
  toNplSearch,
  totalPrincipal,
} from './npl-utils';
import type { NplFilter } from './npl-utils';
import { useDownloadNplsExcel, useNplFilterCodes, useNpls } from './use-npls';
import styles from './npl-management.module.scss';

// NPL Management - List (VPA04020001, menu A04020000).
// Disclosure Status, Asset Category, NPL Term and Internal Debt Classification list their codes (/api/v1/codes).

const SEARCH_BY = ['bndCd', 'bndNm', 'dbtrCd', 'loanCtrtNo'] as const;

/** Latest Modified Date first. */
const DEFAULT_SORT = { sortBy: 'mdfcnDt', sortDirection: 'DESC' } as const;

const codeName = (options: CodeSelectOption[], code?: string) =>
  options.find(({ value }) => value === code)?.label ?? (code || '-');

/** Register/edit popup target: `null` = closed, `'new'` = register mode, an NPL = edit mode. */
type FormTarget = NplDetail | 'new' | null;

export default function NplManagement() {
  const { t } = useTranslation();
  const { canWrite } = useMenuPermission();
  const list = usePagedList<NplFilter>(INITIAL_FILTER, {
    pageSize: SYS_CODE_PAGE_SIZE,
    defaultSort: DEFAULT_SORT,
  });
  const search = toNplSearch(list.applied);
  const { data, isFetching, refetch } = useNpls(search, list.pageQuery);
  const codes = useNplFilterCodes();
  const downloadExcel = useDownloadNplsExcel();
  const openDebtor = useOpenDetail(DEBTOR_MENU);
  const [detailCd, setDetailCd] = useState<string | null>(null);
  const [formTarget, setFormTarget] = useState<FormTarget>(null);
  useDetailHandoff(setDetailCd);

  const allOption = { value: ALL, label: t('common.all') };
  const searchByOptions = SEARCH_BY.map((value) => ({
    value,
    label: t(`npl.management.searchBy.${value}`),
  }));

  const rows = data?.content ?? [];
  const total = data?.totalElements ?? 0;

  const handleSearch = () => {
    if (!list.search()) void refetch();
  };
  const handleReset = () => {
    if (!list.reset()) void refetch();
  };

  /** Deleted NPL checked (as searched): two more columns, and nothing to register. */
  const showsDeleted = list.applied.deleted;
  const deletedColumns: TableColumnsType<NplItem> = [
    {
      title: t('npl.management.list.deletedDate'),
      dataIndex: 'delDt',
      sorter: true,
      width: 125,
      align: 'center',
      render: (v?: string) => formatSysDateTime(v, { dateOnly: true }),
    },
    {
      title: t('npl.management.list.deletedBy'),
      dataIndex: 'delByNm',
      width: 140,
      render: (v?: string) => v || '-',
    },
  ];

  const columns: TableColumnsType<NplItem> = [
    {
      title: t('npl.management.fields.nplCd'),
      dataIndex: 'bndCd',
      sorter: true,
      width: 110,
      align: 'center',
      render: (v: string) => (
        <button type="button" className={styles.link} onClick={() => setDetailCd(v)}>
          {v}
        </button>
      ),
    },
    {
      title: t('npl.management.fields.category'),
      dataIndex: 'nplAstSeCd',
      sorter: true,
      width: 133,
      align: 'center',
      render: (v?: string) => codeName(codes.categories, v),
    },
    {
      title: t('npl.management.fields.nplNm'),
      dataIndex: 'bndNm',
      sorter: true,
      width: 160,
      ellipsis: true,
      render: (v?: string) => v || '-',
    },
    {
      title: t('npl.management.fields.disclosureStatus'),
      dataIndex: 'expsrSttsCd',
      sorter: true,
      width: 144,
      align: 'center',
      render: (_, row) => {
        const { label, tone } = DISCLOSURE_STATUS[disclosureStatus(row)];
        return <StatusBadge tone={tone}>{label}</StatusBadge>;
      },
    },
    {
      title: t('npl.management.list.creditorName'),
      dataIndex: 'crdtrNm',
      width: 210,
      ellipsis: true,
      render: (v?: string) => v || '-',
    },
    {
      title: t('npl.management.debtor'),
      dataIndex: 'rprsDbtrCd',
      sorter: true,
      width: 110,
      align: 'center',
      render: (v?: string) =>
        v && openDebtor ? (
          <button type="button" className={styles.link} onClick={() => openDebtor(v)}>
            {v}
          </button>
        ) : (
          v || '-'
        ),
    },
    {
      title: t('npl.management.list.term'),
      dataIndex: 'bndMtrySeCd',
      width: 96,
      align: 'center',
      render: (v?: string) => codeName(codes.terms, v),
    },
    {
      title: t('npl.management.fields.currency'),
      dataIndex: 'crncCd',
      width: 96,
      align: 'center',
      render: (v?: string) => v || '-',
    },
    {
      title: t('npl.management.fields.totalPrin'),
      dataIndex: 'prnBlnc',
      sorter: true,
      width: 197,
      align: 'right',
      render: (_, row) => formatMoney(totalPrincipal(row), row.crncCd),
    },
    {
      title: t('npl.management.fields.balanceDt'),
      dataIndex: 'blncCrtrDmy',
      width: 179,
      align: 'center',
      render: (v?: string) => formatDmyDash(v) ?? '-',
    },
    {
      title: t('npl.management.fields.internalClass'),
      dataIndex: 'bndClsfGrdCd',
      width: 196,
      align: 'center',
      render: (v?: string) => codeName(codes.classifications, v),
    },
    {
      title: t('npl.management.list.collaterals'),
      dataIndex: 'cltrAstCnt',
      sorter: true,
      width: 106,
      align: 'right',
      render: (v?: number) => v ?? 0,
    },
    {
      title: t('npl.management.list.watchlisted'),
      dataIndex: 'itrstCnt',
      width: 112,
      align: 'right',
      render: (v?: number) => v ?? 0,
    },
    {
      title: t('npl.management.fields.lotNo'),
      dataIndex: 'bndLotNo',
      sorter: true,
      width: 174,
      align: 'center',
      render: (v?: string) => v || '-',
    },
    {
      title: t('common.modifiedBy'),
      dataIndex: 'mdfcnByNm',
      sorter: true,
      width: 140,
      render: (v: string | undefined, row) => changedBy(v, row.mdfcnSrcCd),
    },
    {
      title: t('common.modifiedDate'),
      dataIndex: 'mdfcnDt',
      sorter: true,
      width: 125,
      align: 'center',
      render: (v?: string) => formatSysDateTime(v, { dateOnly: true }),
    },
    ...(showsDeleted ? deletedColumns : []),
  ];

  return (
    <SysPage fill>
      <SysTitleBar
        title={t('npl.management.title')}
        breadcrumb={[t('npl.management.menuGroup'), t('npl.management.title')]}
      />
      <SysFilterPanel>
        <SysFilterItem label={t('npl.management.fields.disclosureStatus')}>
          <AppSelect<string>
            value={list.draft.disclosure}
            options={[allOption, ...codes.disclosures]}
            onChange={(disclosure) => list.setDraft({ disclosure })}
          />
        </SysFilterItem>
        <SysFilterItem label={t('npl.management.list.inLot')}>
          <AppRadio.Group
            value={list.draft.lotYn}
            onChange={(e) => list.setDraft({ lotYn: e.target.value })}
          >
            <AppRadio value={ALL}>{t('common.all')}</AppRadio>
            <AppRadio value="Y">{t('npl.management.yes')}</AppRadio>
            <AppRadio value="N">{t('npl.management.no')}</AppRadio>
          </AppRadio.Group>
        </SysFilterItem>
        <SysFilterItem label={t('npl.management.fields.category')} span={2}>
          <AppRadio.Group
            value={list.draft.category}
            onChange={(e) => list.setDraft({ category: e.target.value })}
          >
            <AppRadio value={ALL}>{t('common.all')}</AppRadio>
            {codes.categories
              .filter(({ value }) => value !== MEMBER_REGISTERED)
              .map(({ value, label }) => (
                <AppRadio key={value} value={value}>
                  {label}
                </AppRadio>
              ))}
          </AppRadio.Group>
        </SysFilterItem>
        <SysFilterItem label={t('common.search')} span={2}>
          <div className={styles.searchBy}>
            <AppSelect<string>
              className={styles.searchBySelect}
              value={list.draft.searchBy}
              options={searchByOptions}
              popupMatchSelectWidth={false}
              onChange={(searchBy) =>
                list.setDraft({ searchBy: searchBy as NplFilter['searchBy'] })
              }
            />
            <TextInput
              className={styles.searchByInput}
              value={list.draft.keyword}
              allowClear
              maxLength={100}
              onChange={(e) => list.setDraft({ keyword: e.target.value })}
              onPressEnter={handleSearch}
            />
          </div>
        </SysFilterItem>
        <SysFilterItem label={t('npl.management.list.creditorName')}>
          <TextInput
            value={list.draft.creditor}
            allowClear
            maxLength={200}
            onChange={(e) => list.setDraft({ creditor: e.target.value })}
            onPressEnter={handleSearch}
          />
        </SysFilterItem>
        <SysFilterItem label={t('npl.management.list.term')}>
          <AppSelect<string>
            value={list.draft.term}
            options={[allOption, ...codes.terms]}
            onChange={(term) => list.setDraft({ term })}
          />
        </SysFilterItem>
        <SysFilterItem label={t('npl.management.fields.internalClass')}>
          <AppSelect<string>
            value={list.draft.classification}
            options={[allOption, ...codes.classifications]}
            onChange={(classification) => list.setDraft({ classification })}
          />
        </SysFilterItem>
        <SysFilterItem label={t('npl.management.list.deletedNpl')}>
          <AppCheckbox
            checked={list.draft.deleted}
            onChange={(e) => list.setDraft({ deleted: e.target.checked })}
          >
            {t('npl.management.list.deletedOnly')}
          </AppCheckbox>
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
          canWrite &&
          !showsDeleted && (
            <SysButton look="navy" onClick={() => setFormTarget('new')}>
              {t('common.new')}
            </SysButton>
          )
        }
      />
      <div className={styles.listBody}>
        <SysTable<NplItem>
          fill
          rowKey="bndCd"
          columns={columns}
          dataSource={rows}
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
        <NplDetailModal
          key={`detail-${detailCd}`}
          bndCd={detailCd}
          canWrite={canWrite}
          onEdit={setFormTarget}
          onClose={() => setDetailCd(null)}
        />
      )}
      {formTarget && (
        <NplFormModal
          key={formTarget === 'new' ? 'form-new' : `form-${formTarget.bndCd}`}
          npl={formTarget === 'new' ? undefined : formTarget}
          onClose={() => setFormTarget(null)}
        />
      )}
    </SysPage>
  );
}
