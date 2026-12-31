import { useMemo, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import type { TableColumnsType } from 'antd';
import TextInput from '@/components/inputs/TextInput';
import { useMenuPermission } from '@/hooks/use-menu-permission';
import { useCommonCodes } from '@/hooks/use-common-codes';
import type { InstitutionItem, InstitutionSearch } from '@/api/system/institution-api';
import {
  SysButton,
  SysExcelButton,
  SysFilterItem,
  SysFilterPanel,
  SysPage,
  SysPager,
  SysSearchActions,
  SysSectionHeader,
  SysSplit,
  SysTable,
  SysTitleBar,
  UseBadge,
} from '@/components/common/sys-ui/SysListUi';
import { SYS_CODE_PAGE_SIZE } from '@/config/sys-constants';
import { usePagedList } from '@/hooks/use-paged-list';
import { useSysDialogs } from '@/hooks/use-sys-dialogs';
import { apiErrorCode } from '@/utils/system-utils';
import { ApiError } from '@/lib/api/error';
import { CodeDetailGrid } from '@/features/system/common-code-management/CodeDetailGrid';
import type {
  GridChanges,
  GridColumn,
  GridRecord,
} from '@/features/system/common-code-management/CodeDetailGrid';
import styles from '@/features/system/common-code-management/common-code-management.module.scss';
import { InstitutionModal } from './InstitutionModal';
import {
  useAdminUnitOptions,
  useBatchSaveBranches,
  useBranches,
  useDownloadInstitutionsExcel,
  useInstitutions,
} from './use-institutions';

// VPA09030301 Finance Code Management: institutions (left) + editable branch codes (right).

const INITIAL_FILTER: InstitutionSearch = { fnstCd: '', fnstNm: '' };

/** Already registered (COD007) or owned by another institution (409 without code). */
const isDuplicateBranch = (e: unknown) =>
  apiErrorCode(e) === 'COD007' || (e instanceof ApiError && e.statusCode === 409);

const text = (value: GridRecord[string]) =>
  typeof value === 'string' && value !== '' ? value : undefined;

export default function FinanceCodeManagement() {
  const { t } = useTranslation();
  const { canWrite } = useMenuPermission();
  const { guardDiscard } = useSysDialogs();
  const list = usePagedList<InstitutionSearch>(INITIAL_FILTER, { pageSize: SYS_CODE_PAGE_SIZE });
  const [selected, setSelected] = useState<InstitutionItem | null>(null);
  const [modalItem, setModalItem] = useState<InstitutionItem | null | undefined>(undefined);
  const dirty = useRef(false);

  const { data, isFetching, refetch } = useInstitutions(list.applied, list.pageQuery);
  const branchesQuery = useBranches(selected?.fnstCd ?? null);
  const saveBranches = useBatchSaveBranches();
  const excel = useDownloadInstitutionsExcel();
  const classificationOptions = useCommonCodes('FNST_BRNCH_CLSF_CD');
  const adminUnitOptions = useAdminUnitOptions();
  const current = data?.content.find((i) => i.fnstCd === selected?.fnstCd) ?? selected;

  // Category Code (FNST_BRNCH_CLSF_CD) and Administrative Code are required by the API: editable selects.
  // Pixel widths wider than the panel: the frame scrolls sideways (frame VPA09030301).
  const branchColumns = useMemo<GridColumn[]>(
    () => [
      {
        field: 'useYn',
        title: t('system.use'),
        kind: 'use',
        required: true,
        width: 92,
        sortable: true,
      },
      {
        field: 'fnstBrnchClsfCd',
        title: t('system.categoryCode'),
        kind: 'select',
        required: true,
        options: classificationOptions,
        width: 150,
        sortable: true,
      },
      {
        field: 'fnstBrnchCd',
        title: t('system.branchCode'),
        kind: 'number',
        required: true,
        isKey: true,
        min: 1,
        max: 99999999,
        width: 130,
        sortable: true,
      },
      {
        field: 'fnstBrnchNm',
        title: t('system.branchName'),
        kind: 'text',
        required: true,
        maxLength: 200,
        width: 200,
        sortable: true,
      },
      {
        field: 'fnstSlsbrNm',
        title: t('system.officeName'),
        kind: 'text',
        maxLength: 200,
        width: 200,
        sortable: true,
      },
      {
        field: 'fnstBrnchAddr',
        title: t('system.branchAddress'),
        kind: 'text',
        maxLength: 320,
        width: 200,
        sortable: true,
      },
      {
        field: 'admdstCd',
        title: t('system.administrativeCode'),
        kind: 'select',
        required: true,
        options: adminUnitOptions,
        width: 170,
        sortable: true,
      },
    ],
    [classificationOptions, adminUnitOptions, t],
  );

  const rows = useMemo<GridRecord[]>(
    () =>
      (branchesQuery.data ?? []).map((b) => ({
        fnstBrnchCd: b.fnstBrnchCd,
        fnstBrnchNm: b.fnstBrnchNm,
        fnstSlsbrNm: b.fnstSlsbrNm ?? null,
        fnstBrnchAddr: b.fnstBrnchAddr ?? null,
        fnstBrnchClsfCd: b.fnstBrnchClsfCd ?? null,
        admdstCd: b.admdstCd ?? null,
        useYn: b.useYn,
      })),
    [branchesQuery.data],
  );

  const selectInstitution = (institution: InstitutionItem) => {
    if (institution.fnstCd === selected?.fnstCd) return;
    guardDiscard(dirty.current, () => {
      dirty.current = false;
      setSelected(institution);
    });
  };

  const handleSave = async ({ toSave, deleted }: GridChanges) => {
    if (!selected) return;
    await saveBranches.mutateAsync({
      fnstCd: selected.fnstCd,
      request: {
        toSave: toSave.map(({ values, isNew }) => ({
          fnstBrnchCd: Number(values.fnstBrnchCd),
          fnstBrnchNm: String(values.fnstBrnchNm),
          fnstSlsbrNm: text(values.fnstSlsbrNm),
          fnstBrnchAddr: text(values.fnstBrnchAddr),
          fnstBrnchClsfCd: String(values.fnstBrnchClsfCd),
          admdstCd: Number(values.admdstCd),
          useYn: values.useYn === 'N' ? 'N' : 'Y',
          isNew,
        })),
        deleteFnstBrnchCds: deleted.map(Number),
      },
    });
  };

  // Fixed layout fits the half-width panel (frame VPA09030301); long names are cut with an ellipsis.
  const columns: TableColumnsType<InstitutionItem> = [
    {
      title: t('system.use'),
      dataIndex: 'useYn',
      sorter: true,
      align: 'center',
      width: 76,
      render: (v: string) => <UseBadge value={v} />,
    },
    {
      title: t('system.code'),
      dataIndex: 'fnstCd',
      sorter: true,
      width: 96,
      render: (value: number, row) => (
        <button
          type="button"
          className={styles.codeLink}
          onClick={(e) => {
            e.stopPropagation();
            setModalItem(row);
          }}
        >
          {value}
        </button>
      ),
    },
    {
      title: t('system.institutionName'),
      dataIndex: 'fnstNm',
      sorter: true,
      ellipsis: { showTitle: true },
    },
    {
      title: t('system.shortName'),
      dataIndex: 'fnstAbbrNm',
      sorter: true,
      width: '30%',
      ellipsis: { showTitle: true },
      render: (v?: string) => v || '-',
    },
  ];

  return (
    <SysPage fill>
      <SysTitleBar
        title={t('system.financeCodeManagement')}
        breadcrumb={[
          t('system.systemOperationManagement'),
          t('system.codeManagement'),
          t('system.financeCodeManagement'),
        ]}
      />
      <SysFilterPanel>
        <SysFilterItem label={t('system.institutionCode')}>
          <TextInput
            value={list.draft.fnstCd}
            allowClear
            onChange={(e) => list.setDraft({ fnstCd: e.target.value })}
            onPressEnter={() => {
              if (!list.search()) void refetch();
            }}
          />
        </SysFilterItem>
        <SysFilterItem label={t('system.institutionName')}>
          <TextInput
            value={list.draft.fnstNm}
            allowClear
            onChange={(e) => list.setDraft({ fnstNm: e.target.value })}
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

      <SysSplit
        ratio="1fr 1fr"
        left={
          <div className={styles.pane}>
            <SysSectionHeader
              title={t('system.financialInstitutions')}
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
            <SysTable<InstitutionItem>
              rowKey="fnstCd"
              fill
              className={`${styles.paneBody} ${styles.stickyHead}`}
              columns={columns}
              dataSource={data?.content}
              tableLayout="fixed"
              loading={isFetching}
              onRowClick={selectInstitution}
              selectedRowKey={selected?.fnstCd}
              sort={list.sort}
              onSortChange={list.setSort}
            />
            <SysPager
              page={list.page}
              pageSize={SYS_CODE_PAGE_SIZE}
              total={data?.totalElements ?? 0}
              onChange={list.setPage}
            />
          </div>
        }
        right={
          <div className={styles.pane}>
            <CodeDetailGrid
              key={`${selected?.fnstCd ?? ''}-${branchesQuery.dataUpdatedAt}`}
              title={
                current
                  ? t('system.branchCodesIn', { name: current.fnstNm })
                  : t('system.branchCodes')
              }
              disabled={!selected}
              emptyText={t('messages.system.financeCode.emptyDetail')}
              canWrite={canWrite}
              loading={branchesQuery.isFetching}
              columns={branchColumns}
              fitWidth={false}
              rows={rows}
              newRowDefaults={{
                fnstBrnchCd: null,
                fnstBrnchNm: '',
                fnstSlsbrNm: '',
                fnstBrnchAddr: '',
                fnstBrnchClsfCd: null,
                admdstCd: null,
                useYn: 'Y',
              }}
              saving={saveBranches.isPending}
              onSave={handleSave}
              isDuplicateError={isDuplicateBranch}
              onDirtyChange={(value) => (dirty.current = value)}
            />
          </div>
        }
      />

      {modalItem !== undefined && (
        <InstitutionModal
          key={modalItem?.fnstCd ?? 'new'}
          item={modalItem}
          canWrite={canWrite}
          onClose={() => setModalItem(undefined)}
        />
      )}
    </SysPage>
  );
}
