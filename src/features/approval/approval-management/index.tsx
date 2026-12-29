import { useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import type { TableColumnsType } from 'antd';
import type { Dayjs } from 'dayjs';
import StatusBadge from '@/components/common/badge/StatusBadge';
import {
  SysFilterItem,
  SysFilterPanel,
  SysPage,
  SysPager,
  SysSearchActions,
  SysSectionHeader,
  SysTable,
  SysTitleBar,
} from '@/components/common/sys-ui/SysListUi';
import AppCheckbox from '@/components/inputs/AppCheckbox';
import { AppRangePicker } from '@/components/inputs/AppDatePicker';
import AppSelect from '@/components/inputs/AppSelect';
import TextInput from '@/components/inputs/TextInput';
import { SYS_PAGE_SIZE } from '@/config/sys-constants';
import { useTabContext } from '@/contexts/tab-context';
import { useHomeFilterHandoff } from '@/hooks/use-home-filter-handoff';
import { useNotify } from '@/hooks/use-notify';
import { usePagedList } from '@/hooks/use-paged-list';
import type { SortState } from '@/hooks/use-paged-list';
import { useAuthStore } from '@/stores/auth-store';
import { useTabStore } from '@/stores/tab-store';
import { rowNumber } from '@/utils/system-utils';
import { BUSINESS_TYPES, approvalDate, maskListName } from './approval-documents';
import type { BusinessType } from './approval-documents';
import ApprovalPopup from './ApprovalPopup';
import ApprovalTargetViewer from './ApprovalTargetViewer';
import type { ApprovalView } from './ApprovalTargetViewer';
import { useApprovalList, useCanDecide } from './use-approval-list';
import type { ApprovalListItem } from './use-approval-list';
import listStyles from '@/features/trade/_shared/application-list.module.scss';
import styles from './approval-management.module.scss';

// Approval Management (VPA10000001, menu A10000000). Route: /approval-management.
// The list holds the requests waiting for the signed-in employee; see use-approval-list.ts for what the backend
// cannot list yet.

type StatusFilter = 'ALL' | 'INPROGRESS' | 'REJECTED' | 'COMPLETED';

interface ApprovalFilter {
  status: StatusFilter;
  period: [Dayjs | null, Dayjs | null] | null;
  document: string;
  business: BusinessType | '';
  mineOnly: boolean;
}

const INITIAL_FILTER: ApprovalFilter = {
  status: 'INPROGRESS',
  period: null,
  document: '',
  business: '',
  mineOnly: false,
};

const DEFAULT_SORT: SortState = { sortBy: 'requestDate', sortDirection: 'DESC' };

interface Row extends ApprovalListItem {
  approvalNo: string;
  status: string;
  documentName: string;
  businessName: string;
  requestDate: string;
  staff: string;
  approver: string;
  decisionDate: string;
  subjectText: string;
}

/** `DD-MM-YYYY` → `YYYYMMDD`, comparable as text. */
const dayKey = (date: string) => date.split('-').reverse().join('');

type TextColumn =
  | 'approvalNo'
  | 'status'
  | 'documentName'
  | 'businessName'
  | 'staff'
  | 'approver'
  | 'decisionDate';

function sortValue(row: Row, key: string): string {
  if (key === 'requestDate') return row.item.requestedAt ?? '';
  if (key === 'subject') return row.subjectText;
  return row[key as TextColumn];
}

export default function ApprovalManagement() {
  const { t } = useTranslation();
  const { toast } = useNotify();
  const me = useAuthStore((s) => s.user);
  const canDecide = useCanDecide();
  const list = usePagedList<ApprovalFilter>(INITIAL_FILTER, {
    pageSize: SYS_PAGE_SIZE,
    defaultSort: DEFAULT_SORT,
  });
  useHomeFilterHandoff((params) => {
    const status = (
      typeof params.status === 'string' ? params.status : 'INPROGRESS'
    ) as StatusFilter;
    const business = (typeof params.business === 'string' ? params.business : '') as
      | BusinessType
      | '';
    const mineOnly = Boolean(params.mineOnly);
    list.search({
      ...INITIAL_FILTER,
      status,
      business,
      mineOnly,
    });
  });
  const { rows: items, isFetching, refetch } = useApprovalList();
  const tabCtx = useTabContext();
  const activeTabKey = useTabStore((s) => s.activeTabKey);
  const isActiveTab = !tabCtx || activeTabKey === tabCtx.tab.key;
  const wasActiveRef = useRef(isActiveTab);
  // Tabs stay mounted while hidden; refetch whenever the user returns to Approval Management.
  useEffect(() => {
    if (isActiveTab && !wasActiveRef.current) {
      void refetch();
    }
    wasActiveRef.current = isActiveTab;
  }, [isActiveTab, refetch]);
  const [selected, setSelected] = useState<ApprovalListItem | null>(null);
  const [view, setView] = useState<ApprovalView | null>(null);

  const rows: Row[] = items.map((entry) => {
    const { item, business, subject } = entry;
    return {
      ...entry,
      approvalNo: item.atrzNo || '-',
      status: t('approval.management.status.INPROGRESS'),
      documentName: t(`approval.management.documents.${item.atrzProcCd}` as never, {
        defaultValue: t(`approval.management.shortDocuments.${entry.document}`),
      }) as unknown as string,
      businessName: t(`approval.management.businessTypes.${business}`),
      requestDate: approvalDate(item.requestedAt),
      staff: maskListName(item.requesterEmpNm || item.requesterEmpNo),
      approver: maskListName(entry.approverName || entry.approverEmpNo),
      // Decided sessions leave the inbox.
      decisionDate: '-',
      subjectText: business === 'member' ? maskListName(subject) : subject || '-',
    };
  });

  const { status, period, business, mineOnly } = list.applied;
  const keyword = list.applied.document.trim().toLocaleLowerCase();
  const from = period?.[0]?.format('YYYYMMDD');
  const to = period?.[1]?.format('YYYYMMDD');
  const filtered = rows.filter((row) => {
    const requested = dayKey(row.requestDate);
    return (
      (status === 'ALL' || status === 'INPROGRESS') &&
      (!business || row.business === business) &&
      (!mineOnly || row.approverEmpNo === me?.usrId) &&
      (!keyword || row.documentName.toLocaleLowerCase().includes(keyword)) &&
      (!from || requested >= from) &&
      (!to || requested <= to)
    );
  });
  const { sort } = list;
  if (sort) {
    const direction = sort.sortDirection === 'ASC' ? 1 : -1;
    filtered.sort(
      (a, b) => direction * sortValue(a, sort.sortBy).localeCompare(sortValue(b, sort.sortBy)),
    );
  }
  const total = filtered.length;
  // Deciding the last row of the last page leaves the page number past the end.
  const page = Math.min(list.page, Math.max(1, Math.ceil(total / SYS_PAGE_SIZE)));
  const pageRows = filtered.slice((page - 1) * SYS_PAGE_SIZE, page * SYS_PAGE_SIZE);

  const handleSearch = () => {
    const [start, end] = list.draft.period ?? [];
    if (start && end && start.isAfter(end, 'day')) {
      toast.error(t('messages.trade.invalidPeriod'));
      return;
    }
    list.search();
    void refetch();
  };

  const openSubject = (row: Row) => {
    if (row.business !== 'npl' || !row.subject) return row.subjectText;
    const type = row.document === 'nplDeletion' ? 'npl' : 'collateral';
    return (
      <button
        type="button"
        className={styles.link}
        onClick={(e) => {
          e.stopPropagation();
          setView({ type, id: row.subject as string });
        }}
      >
        {row.subjectText}
      </button>
    );
  };

  const column = (
    title: string,
    key: keyof Row,
    width: number,
    align: 'left' | 'center' = 'center',
  ) => ({ title, key, dataIndex: key, width, align, sorter: true });

  const columns: TableColumnsType<Row> = [
    {
      title: t('approval.management.columns.no'),
      key: 'no',
      width: 60,
      align: 'center',
      render: (_v, _r, index) => rowNumber(total, page, SYS_PAGE_SIZE, index),
    },
    column(t('approval.management.columns.approvalNo'), 'approvalNo', 140),
    {
      ...column(t('approval.management.columns.status'), 'status', 130),
      render: (value: string) => <StatusBadge color="gray">{value}</StatusBadge>,
    },
    column(t('approval.management.columns.document'), 'documentName', 360, 'left'),
    column(t('approval.management.columns.business'), 'businessName', 200),
    column(t('approval.management.columns.requestDate'), 'requestDate', 130),
    column(t('approval.management.columns.staff'), 'staff', 130, 'left'),
    column(t('approval.management.columns.approver'), 'approver', 120, 'left'),
    column(t('approval.management.columns.approvalDate'), 'decisionDate', 130),
    {
      ...column(t('approval.management.columns.subject'), 'subject', 150, 'left'),
      render: (_v: unknown, row: Row) => openSubject(row),
    },
  ];

  const title = t('approval.management.title');
  const notAvailable = (value: StatusFilter) => ({
    value,
    label: t(`approval.management.status.${value}` as never) as unknown as string,
    disabled: true,
  });

  return (
    <SysPage fill>
      <SysTitleBar title={title} breadcrumb={[title, title]} />

      <SysFilterPanel columns={3} className={listStyles.filterPanel}>
        <SysFilterItem label={t('approval.management.columns.status')}>
          <AppSelect<StatusFilter>
            aria-label={t('approval.management.columns.status')}
            value={list.draft.status}
            options={[
              { value: 'ALL', label: t('approval.management.filter.all') },
              { value: 'INPROGRESS', label: t('approval.management.status.INPROGRESS') },
              // TODO(schema): decided sessions cannot be listed.
              notAvailable('REJECTED'),
              notAvailable('COMPLETED'),
            ]}
            onChange={(value) => list.setDraft({ status: value })}
          />
        </SysFilterItem>
        <SysFilterItem label={t('approval.management.columns.requestDate')}>
          <AppRangePicker
            className={listStyles.rangePicker}
            format="DD-MM-YYYY"
            placeholder={['DD-MM-YYYY', 'DD-MM-YYYY']}
            value={list.draft.period}
            onChange={(value) => list.setDraft({ period: value })}
          />
        </SysFilterItem>
        <SysFilterItem label={t('approval.management.columns.document')}>
          <TextInput
            aria-label={t('approval.management.columns.document')}
            value={list.draft.document}
            allowClear
            onChange={(e) => list.setDraft({ document: e.target.value })}
            onPressEnter={handleSearch}
          />
        </SysFilterItem>
        <SysFilterItem label={t('approval.management.columns.business')}>
          <AppSelect<BusinessType | ''>
            aria-label={t('approval.management.columns.business')}
            value={list.draft.business}
            options={[
              { value: '', label: t('approval.management.filter.all') },
              ...BUSINESS_TYPES.map((value) => ({
                value,
                label: t(`approval.management.businessTypes.${value}`),
              })),
            ]}
            onChange={(value) => list.setDraft({ business: value })}
          />
        </SysFilterItem>
        <SysFilterItem label={t('approval.management.columns.approver')} span={2}>
          {/* TODO(schema): the list holds only the employee's own items for now, so ticking changes nothing. */}
          <AppCheckbox
            checked={list.draft.mineOnly}
            onChange={(e) => list.setDraft({ mineOnly: e.target.checked })}
          >
            {t('approval.management.filter.mineOnly')}
          </AppCheckbox>
        </SysFilterItem>
      </SysFilterPanel>

      <SysSearchActions
        onReset={() => {
          list.reset();
          void refetch();
        }}
        onSearch={handleSearch}
        loading={isFetching}
      />

      <SysSectionHeader title={t('approval.management.results')} total={total} />

      <div className={listStyles.listBody}>
        <SysTable<Row>
          fill
          rowKey={(row) => row.item.atrzHstryId}
          columns={columns}
          dataSource={pageRows}
          loading={isFetching}
          sort={list.sort}
          onSortChange={list.setSort}
          onRowClick={setSelected}
          locale={{ emptyText: t('approval.management.noResults') }}
        />
        <SysPager page={page} pageSize={SYS_PAGE_SIZE} total={total} onChange={list.setPage} />
      </div>

      {selected && (
        <ApprovalPopup
          key={selected.item.atrzHstryId}
          row={selected}
          canDecide={canDecide(selected.item.menuCd)}
          onClose={() => setSelected(null)}
        />
      )}
      {view && <ApprovalTargetViewer view={view} onClose={() => setView(null)} />}
    </SysPage>
  );
}
