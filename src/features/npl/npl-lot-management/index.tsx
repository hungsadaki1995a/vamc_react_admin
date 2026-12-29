import { useRef, useState } from 'react';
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
import { INITIAL_FILTER, LOT_KEYWORD_MAX, LOT_TITLE, toLotSearch } from './lot-utils';
import type { LotFilter } from './lot-utils';
import {
  useDownloadNplLotTemplate,
  useDownloadNplLotsExcel,
  useNplLot,
  useNplLots,
} from './use-npl-lots';
import styles from './npl-lot-management.module.scss';

// NPL LOT Change Management (VPA04050001, menu A04050000): LOTs (left) + NPLs of the selected LOT (right).

const BREADCRUMB = ['NPL Information Management', LOT_TITLE];

const SEARCH_BY_OPTIONS = [
  { value: 'bndLotNo', label: 'LOT Code' },
  { value: 'bndLotNm', label: 'LOT Name' },
];

/** Latest Modified Date first. */
const DEFAULT_SORT = { sortBy: 'mdfcnDt', sortDirection: 'DESC' } as const;

/** Register/edit popup target: `null` = closed, `'new'` = register mode, a LOT = edit mode. */
type FormTarget = NplLotDetail | 'new' | null;

const COLUMNS: TableColumnsType<NplLotItem> = [
  {
    title: 'LOT Code',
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
    title: 'LOT Name',
    dataIndex: 'bndLotNm',
    sorter: true,
    ellipsis: true,
    render: (v?: string) => v || '-',
  },
  {
    title: 'NPLs',
    dataIndex: 'nplCnt',
    sorter: true,
    width: 74,
    align: 'right',
    render: (v?: number) => v ?? 0,
  },
  {
    title: 'Total Outstanding Principal Sum',
    dataIndex: 'prnBlncSum',
    sorter: true,
    width: 226,
    align: 'right',
    render: (v: number | undefined, row) => formatMoney(v, row.crncCd || undefined),
  },
  {
    title: 'Modified Date',
    dataIndex: 'mdfcnDt',
    sorter: true,
    width: 122,
    align: 'center',
    render: (v?: string) => formatSysDateTime(v, { dateOnly: true }),
  },
];

export default function NplLotManagement() {
  const { canWrite } = useMenuPermission();
  const { guardDiscard } = useSysDialogs();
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
            Template Download
          </SysButton>
          <ActionButton
            action="excelUpload"
            icon={<img src={arrowUp} alt="" width={16} height={16} />}
            onClick={() => setUploading(true)}
          >
            Excel Upload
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
      <SysTitleBar title={LOT_TITLE} breadcrumb={BREADCRUMB} />
      <SysFilterPanel>
        <SysFilterItem label="Search">
          <div className={shared.searchBy}>
            <AppSelect<string>
              className={shared.searchBySelect}
              value={list.draft.searchBy}
              options={SEARCH_BY_OPTIONS}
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
                        Edit
                      </SysButton>
                      <SysButton look="navy" onClick={() => setFormTarget('new')}>
                        New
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
                columns={COLUMNS}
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
