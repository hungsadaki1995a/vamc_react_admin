import { useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import type { TableColumnsType } from 'antd';
import { arrowUp, clipboardText } from '@/assets/images';
import ActionButton from '@/components/common/actions/ActionButton';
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
  SysSplit,
  SysTable,
  SysTitleBar,
} from '@/components/common/sys-ui/SysListUi';
import { SYS_CODE_PAGE_SIZE } from '@/config/sys-constants';
import { useMenuPermission } from '@/hooks/use-menu-permission';
import { usePagedList } from '@/hooks/use-paged-list';
import { useSysDialogs } from '@/hooks/use-sys-dialogs';
import { formatSysDateTime } from '@/utils/system-utils';
import type { NplLotDetail, NplLotItem } from '@/api/npl/npl-api';
import { formatMoney } from '../npl-management/npl-utils';
import shared from '../npl-management/npl-management.module.scss';
import ComponentNplPanel from './ComponentNplPanel';
import LotFormModal from './LotFormModal';
import LotUploadModal from './LotUploadModal';
import { INITIAL_FILTER, LOT_KEYWORD_MAX, toLotSearch } from './lot-utils';
import type { LotFilter } from './lot-utils';
import {
  useDownloadNplLotTemplate,
  useDownloadNplLotsExcel,
  useNplLot,
  useNplLots,
} from './use-npl-lots';
import styles from './npl-lot-management.module.scss';

// NPL LOT Change Management (VPA04050001, menu A04050000): LOTs (left) + NPLs of the selected LOT (right).

/** Latest Modified Date first. */
const DEFAULT_SORT = { sortBy: 'mdfcnDt', sortDirection: 'DESC' } as const;

/** Register/edit popup target: `null` = closed, `'new'` = register mode, a LOT = edit mode. */
type FormTarget = NplLotDetail | 'new' | null;

export default function NplLotManagement() {
  const { t } = useTranslation();
  const { canWrite } = useMenuPermission();
  const { guardDiscard } = useSysDialogs();
  const title = t('npl.lot.title');
  const breadcrumb = [t('npl.common.breadcrumbRoot'), title];
  const searchByOptions = [
    { value: 'bndLotNo', label: t('npl.lot.searchBy.bndLotNo') },
    { value: 'bndLotNm', label: t('npl.lot.searchBy.bndLotNm') },
  ];
  const columns: TableColumnsType<NplLotItem> = [
    {
      title: t('npl.lot.columns.lotCode'),
      dataIndex: 'bndLotNo',
      sorter: true,
      width: 174,
      align: 'center',
      // The whole row selects the LOT; the button makes it reachable by keyboard.
      render: (v?: string) => (
        <button type="button" className={styles.lotCode}>
          {v || '-'}
        </button>
      ),
    },
    {
      title: t('npl.lot.columns.lotName'),
      dataIndex: 'bndLotNm',
      sorter: true,
      ellipsis: true,
      render: (v?: string) => v || '-',
    },
    {
      title: t('npl.lot.columns.npls'),
      dataIndex: 'nplCnt',
      sorter: true,
      width: 74,
      align: 'right',
      render: (v?: number) => v ?? 0,
    },
    {
      title: t('npl.lot.columns.totalPrincipalSum'),
      dataIndex: 'prnBlncSum',
      sorter: true,
      width: 226,
      align: 'right',
      render: (v: number | undefined, row) => formatMoney(v, row.crncCd || undefined),
    },
    {
      title: t('npl.common.modifiedDate'),
      dataIndex: 'mdfcnDt',
      sorter: true,
      width: 122,
      align: 'center',
      render: (v?: string) => formatSysDateTime(v, { dateOnly: true }),
    },
  ];
  const list = usePagedList<LotFilter>(INITIAL_FILTER, {
    pageSize: SYS_CODE_PAGE_SIZE,
    defaultSort: DEFAULT_SORT,
  });
  const search = toLotSearch(list.applied);
  const { data, isFetching, refetch } = useNplLots(search, list.pageQuery);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const lot = useNplLot(selectedId);
  const downloadTemplate = useDownloadNplLotTemplate();
  const downloadExcel = useDownloadNplLotsExcel();
  const [formTarget, setFormTarget] = useState<FormTarget>(null);
  const [uploading, setUploading] = useState(false);
  /** Added or excluded NPLs that are not saved yet. */
  const dirty = useRef(false);

  const total = data?.totalElements ?? 0;

  const handleSearch = () => {
    if (!list.search()) void refetch();
  };
  const handleReset = () => {
    if (!list.reset()) void refetch();
  };
  const handleSearchBy = (value: string) => {
    const searchBy = value as LotFilter['searchBy'];
    list.setDraft({ searchBy, keyword: list.draft.keyword.slice(0, LOT_KEYWORD_MAX[searchBy]) });
  };
  const selectLot = ({ bndLotId }: NplLotItem) => {
    if (bndLotId === selectedId) return;
    guardDiscard(dirty.current, () => {
      dirty.current = false;
      setSelectedId(bndLotId);
    });
  };

  const listActions = (
    <>
      {canWrite && (
        <>
          <SysButton
            icon={<img src={clipboardText} alt="" width={16} height={16} />}
            loading={downloadTemplate.isPending}
            onClick={() => downloadTemplate.mutate()}
          >
            {t('npl.lot.templateDownload')}
          </SysButton>
          <ActionButton
            action="excelUpload"
            icon={<img src={arrowUp} alt="" width={16} height={16} />}
            onClick={() => setUploading(true)}
          >
            {t('npl.lot.excelUpload')}
          </ActionButton>
        </>
      )}
      <SysExcelButton
        loading={downloadExcel.isPending}
        disabled={total === 0}
        onClick={() => downloadExcel.mutate({ ...search, ...list.sort })}
      />
    </>
  );

  return (
    <SysPage fill>
      <SysTitleBar title={title} breadcrumb={breadcrumb} />
      <SysFilterPanel>
        <SysFilterItem label={t('npl.lot.search')}>
          <div className={shared.searchBy}>
            <AppSelect<string>
              className={shared.searchBySelect}
              value={list.draft.searchBy}
              options={searchByOptions}
              onChange={handleSearchBy}
            />
            <TextInput
              className={shared.searchByInput}
              value={list.draft.keyword}
              maxLength={LOT_KEYWORD_MAX[list.draft.searchBy]}
              onChange={(e) => list.setDraft({ keyword: e.target.value })}
              onPressEnter={handleSearch}
            />
          </div>
        </SysFilterItem>
      </SysFilterPanel>
      <SysSearchActions onReset={handleReset} onSearch={handleSearch} loading={isFetching} />
      <SysSplit
        left={
          <>
            <div className={styles.listHeader}>
              <SysSectionHeader
                total={total}
                actions={listActions}
                primaryActions={
                  canWrite && (
                    <>
                      <SysButton
                        disabled={!lot.data}
                        onClick={() => lot.data && setFormTarget(lot.data)}
                      >
                        {t('npl.common.edit')}
                      </SysButton>
                      <SysButton look="navy" onClick={() => setFormTarget('new')}>
                        {t('npl.common.new')}
                      </SysButton>
                    </>
                  )
                }
              />
            </div>
            <div className={shared.listBody}>
              <SysTable<NplLotItem>
                fill
                tableLayout="fixed"
                scroll={{ x: 740 }}
                rowKey="bndLotId"
                columns={columns}
                dataSource={data?.content ?? []}
                loading={isFetching}
                sort={list.sort}
                onSortChange={list.setSort}
                onRowClick={selectLot}
                selectedRowKey={selectedId}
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
        right={
          <ComponentNplPanel
            key={selectedId ?? 'none'}
            lotId={selectedId}
            canWrite={canWrite}
            onDirtyChange={(next) => {
              dirty.current = next;
            }}
          />
        }
      />

      {formTarget && (
        <LotFormModal
          lot={formTarget === 'new' ? undefined : formTarget}
          onClose={() => setFormTarget(null)}
        />
      )}
      {uploading && <LotUploadModal onClose={() => setUploading(false)} />}
    </SysPage>
  );
}
