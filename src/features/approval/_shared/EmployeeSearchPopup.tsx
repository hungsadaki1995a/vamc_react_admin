import { useState } from 'react';
import type { CSSProperties } from 'react';
import { useTranslation } from 'react-i18next';
import type { TFunction } from 'i18next';
import type { TableColumnsType } from 'antd';
import AppSelect from '@/components/inputs/AppSelect';
import TextInput from '@/components/inputs/TextInput';
import {
  SysFilterItem,
  SysFilterPanel,
  SysPager,
  SysSearchActions,
  SysTable,
} from '@/components/common/sys-ui/SysListUi';
import { SysFormModal } from '@/components/common/sys-ui/SysFormUi';
import { SYS_PAGE_SIZE } from '@/config/sys-constants';
import { usePagedList } from '@/hooks/use-paged-list';
import type { SortState } from '@/hooks/use-paged-list';
import { useApprovalCandidates, useEmployeeDirectory } from './use-approval';
import styles from '@/components/common/sys-ui/search-popup.module.scss';

// Staff Search popup (VPA020500P01), single pick. Two sources:
//   candidates — employees holding the role of an approval step (officer, approver); the server returns them all,
//                so they are sorted and paged here;
//   employees  — employed staff, paged and sorted by the server, optionally by role (`roleId` PRCS / RCPT), for
//                list filters and the consultant. Trade staff may read it (GET /api/v1/employees/lookup).

export type EmployeeSearchSource =
  | { type: 'candidates'; atrzProcCd: string; stpNo: number; atrzHstryId?: string }
  | { type: 'employees'; roleId?: string };

export interface PickedEmployee {
  empNo: string;
  empNm: string;
  jbpsNm?: string;
  roleNm?: string;
}

export interface EmployeeSearchPopupProps {
  source: EmployeeSearchSource;
  title?: string;
  /** Employees that cannot be picked (e.g. the officer when choosing a consultant). */
  excludeEmpNos?: string[];
  onSelect: (employee: PickedEmployee) => void;
  onClose: () => void;
}

interface Filter {
  empNo: string;
  empNm: string;
}

const INITIAL_FILTER: Filter = { empNo: '', empNm: '' };
const NO_ROWS: PickedEmployee[] = [];
/** Table body height of the design. */
const BODY_HEIGHT = 266;

const collator = new Intl.Collator('vi', { numeric: true, sensitivity: 'base' });

function sortRows(rows: PickedEmployee[], sort?: SortState) {
  if (!sort) return rows;
  const key = sort.sortBy as 'empNo' | 'empNm';
  const sign = sort.sortDirection === 'ASC' ? 1 : -1;
  return [...rows].sort((a, b) => sign * collator.compare(a[key] ?? '', b[key] ?? ''));
}

const columns = (t: TFunction): TableColumnsType<PickedEmployee> => [
  {
    title: t('approval.picker.idStaffNo'),
    dataIndex: 'empNo',
    width: 133,
    align: 'center',
    sorter: true,
  },
  {
    title: t('approval.picker.name'),
    dataIndex: 'empNm',
    width: 201,
    align: 'center',
    ellipsis: true,
    sorter: true,
  },
  // The API has no department yet.
  {
    title: t('approval.picker.department'),
    key: 'department',
    width: 216,
    align: 'center',
    render: () => '-',
  },
];

export default function EmployeeSearchPopup({
  source,
  title,
  excludeEmpNos,
  onSelect,
  onClose,
}: EmployeeSearchPopupProps) {
  const { t } = useTranslation();
  const list = usePagedList<Filter>(INITIAL_FILTER);
  const empNo = list.applied.empNo.trim();
  const empNm = list.applied.empNm.trim();
  const isCandidates = source.type === 'candidates';

  const candidates = useApprovalCandidates(
    isCandidates
      ? {
          atrzProcCd: source.atrzProcCd,
          stpNo: source.stpNo,
          keyword: empNo || undefined,
          empNm: empNm || undefined,
          atrzHstryId: source.atrzHstryId,
        }
      : null,
  );
  const directory = useEmployeeDirectory(
    {
      empNo: empNo || undefined,
      empNm: empNm || undefined,
      roleId: source.type === 'employees' ? source.roleId : undefined,
    },
    list.pageQuery,
    !isCandidates,
  );
  const [picked, setPicked] = useState<PickedEmployee | null>(null);

  const sourceRows: PickedEmployee[] = isCandidates
    ? (candidates.data ?? NO_ROWS)
    : (directory.data?.content ?? NO_ROWS);
  const rows = excludeEmpNos?.length
    ? sourceRows.filter((row) => !excludeEmpNos.includes(row.empNo))
    : sourceRows;
  const total = isCandidates ? rows.length : (directory.data?.totalElements ?? 0);
  const pageRows = isCandidates
    ? sortRows(rows, list.sort).slice((list.page - 1) * SYS_PAGE_SIZE, list.page * SYS_PAGE_SIZE)
    : rows;
  const loading = isCandidates ? candidates.isFetching : directory.isFetching;
  // Same query keeps the key: reload it so [Search] / [Reset] always hit the server.
  const refetch = () => void (isCandidates ? candidates.refetch() : directory.refetch());

  // A selection never outlives the rows it was made in.
  const search = () => {
    setPicked(null);
    if (!list.search()) refetch();
  };
  const reset = () => {
    setPicked(null);
    if (!list.reset()) refetch();
  };

  const heading = title ?? t('approval.picker.employeeSearch');

  return (
    <SysFormModal
      open
      width={700}
      title={heading}
      heading={false}
      submitText={t('approval.picker.ok')}
      submitDisabled={!picked}
      onSubmit={() => picked && onSelect(picked)}
      onCancel={onClose}
    >
      <div
        className={styles.popup}
        style={{ '--search-body-height': `${BODY_HEIGHT}px` } as CSSProperties}
      >
        <h2>{heading}</h2>
        <SysFilterPanel columns={2} className={styles.filter}>
          <SysFilterItem label={t('approval.picker.employeeNo')}>
            <TextInput
              aria-label={t('approval.picker.employeeNo')}
              value={list.draft.empNo}
              maxLength={10}
              allowClear
              onChange={(e) => list.setDraft({ empNo: e.target.value })}
              onPressEnter={search}
            />
          </SysFilterItem>
          <SysFilterItem label={t('approval.picker.staffName')}>
            <TextInput
              aria-label={t('approval.picker.staffName')}
              value={list.draft.empNm}
              maxLength={100}
              allowClear
              onChange={(e) => list.setDraft({ empNm: e.target.value })}
              onPressEnter={search}
            />
          </SysFilterItem>
          {/* The API has no departments yet: "All" is the only choice and filters nothing. */}
          <SysFilterItem label={t('approval.picker.department')}>
            <AppSelect
              aria-label={t('approval.picker.department')}
              value=""
              options={[{ value: '', label: t('approval.picker.all') }]}
            />
          </SysFilterItem>
        </SysFilterPanel>
        <SysSearchActions onReset={reset} onSearch={search} loading={loading} />

        <div className={styles.results}>
          <div className={styles.total}>
            {t('common.total')} <strong>{total.toLocaleString('en-US')}</strong>
          </div>
          <SysTable<PickedEmployee>
            className={styles.table}
            rowKey="empNo"
            columns={columns(t)}
            dataSource={pageRows}
            loading={loading}
            scroll={{ y: BODY_HEIGHT }}
            sort={list.sort}
            onSortChange={(sort) => {
              setPicked(null);
              list.setSort(sort);
            }}
            onRowClick={setPicked}
            selectedRowKey={picked?.empNo ?? null}
            rowSelection={{
              type: 'radio',
              columnTitle: t('approval.picker.select'),
              columnWidth: 73,
              selectedRowKeys: picked ? [picked.empNo] : [],
              onSelect: setPicked,
            }}
          />
        </div>
        <SysPager
          page={list.page}
          pageSize={SYS_PAGE_SIZE}
          total={total}
          onChange={(page) => {
            setPicked(null);
            list.setPage(page);
          }}
        />
      </div>
    </SysFormModal>
  );
}
