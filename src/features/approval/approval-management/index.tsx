import { useEffect, useMemo, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import type { TableColumnsType } from 'antd';
import type { Dayjs } from 'dayjs';
import type { ApprovalListSearch } from '@/api/common/approval-api';
import StatusBadge from '@/components/common/badge/StatusBadge';
import type { StatusBadgeColor } from '@/components/common/badge/StatusBadge';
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

const DEFAULT_SORT: SortState = { sortBy: 'requestedAt', sortDirection: 'DESC' };

const SORT_FIELD_MAP: Record<string, string> = {
  approvalNo: 'atrzNo',
  status: 'atrzSttsCd',
  documentName: 'documentNm',
  businessName: 'businessType',
  requestDate: 'requestedAt',
  staff: 'requesterEmpNm',
  approver: 'approverEmpNm',
  decisionDate: 'decidedAt',
  subject: 'subject',
};

interface Row extends ApprovalListItem {
  approvalNo: string;
  statusText: string;
  statusColor: StatusBadgeColor;
  documentText: string;
  businessText: string;
  requestDate: string;
  staff: string;
  approver: string;
  decisionDate: string;
  subjectText: string;
}

function statusBadgeColor(status: string): StatusBadgeColor {
  if (status === 'COMPLETED') return 'green';
  if (status === 'REJECTED') return 'red';
  return 'gray';
}

function toSearch(filter: ApprovalFilter): ApprovalListSearch {
  const [start, end] = filter.period ?? [];
  const keyword = filter.document.trim();
  return {
    atrzSttsCd: filter.status === 'ALL' ? undefined : filter.status,
    requestedFrom: start ? start.format('YYYY-MM-DD') : undefined,
    requestedTo: end ? end.format('YYYY-MM-DD') : undefined,
    documentKeyword: keyword || undefined,
    businessType: filter.business ? filter.business.toUpperCase() : undefined,
    myApprovalsOnly: filter.mineOnly ? true : undefined,
  };
}

export default function ApprovalManagement() {
  const { t } = useTranslation();
  const { toast } = useNotify();
  const canDecideByMenu = useCanDecide();
  const list = usePagedList<ApprovalFilter>(INITIAL_FILTER, {
    pageSize: SYS_PAGE_SIZE,
    defaultSort: DEFAULT_SORT,
  });

  useHomeFilterHandoff((params) => {
    const rawStatus = params.atrzSttsCd ?? params.status;
    const status = (
      typeof rawStatus === 'string' &&
      (rawStatus === 'ALL' ||
        rawStatus === 'INPROGRESS' ||
        rawStatus === 'REJECTED' ||
        rawStatus === 'COMPLETED')
        ? rawStatus
        : 'INPROGRESS'
    ) as StatusFilter;
    const rawBusiness = params.businessType ?? params.business;
    const normalizedBusiness = typeof rawBusiness === 'string' ? rawBusiness.toLowerCase() : '';
    const business = (
      BUSINESS_TYPES.includes(normalizedBusiness as BusinessType) ? normalizedBusiness : ''
    ) as BusinessType | '';
    const rawMine = params.myApprovalsOnly ?? params.mineOnly;
    const mineOnly = rawMine === true || rawMine === 'true';

    list.search({
      ...INITIAL_FILTER,
      status,
      business,
      mineOnly,
    });
  });

  const search = useMemo(() => toSearch(list.applied), [list.applied]);
  const pageQuery = useMemo(
    () => ({
      ...list.pageQuery,
      sortBy: list.pageQuery.sortBy
        ? (SORT_FIELD_MAP[list.pageQuery.sortBy] ?? list.pageQuery.sortBy)
        : undefined,
    }),
    [list.pageQuery],
  );

  const { rows: items, total, page, isFetching, refetch } = useApprovalList(search, pageQuery);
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
    const statusText =
      entry.statusLabel ||
      (t(`approval.management.status.${entry.status}` as never, {
        defaultValue: entry.status,
      }) as unknown as string);
    const documentText =
      entry.documentName ||
      (t(`approval.management.documents.${item.atrzProcCd}` as never, {
        defaultValue: t(`approval.management.shortDocuments.${entry.document}`),
      }) as unknown as string);
    const businessText = entry.businessName || t(`approval.management.businessTypes.${business}`);
    return {
      ...entry,
      approvalNo: item.atrzNo || '-',
      statusText,
      statusColor: statusBadgeColor(entry.status),
      documentText,
      businessText,
      requestDate: approvalDate(item.requestedAt),
      staff: maskListName(item.requesterEmpNm || item.requesterEmpNo),
      approver: maskListName(entry.approverName || entry.approverEmpNo),
      decisionDate: entry.decidedAt ? approvalDate(entry.decidedAt) : '-',
      subjectText: business === 'member' ? maskListName(subject) : subject || '-',
    };
  });

  const handleSearch = () => {
    const [start, end] = list.draft.period ?? [];
    if (start && end && start.isAfter(end, 'day')) {
      toast.error(t('messages.trade.invalidPeriod'));
      return;
    }
    if (!list.search()) void refetch();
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
    key: string,
    dataIndex: keyof Row,
    width: number,
    align: 'left' | 'center' = 'center',
  ) => ({ title, key, dataIndex, width, align, sorter: true });

  const columns: TableColumnsType<Row> = [
    {
      title: t('approval.management.columns.no'),
      key: 'no',
      width: 60,
      align: 'center',
      render: (_v, _r, index) => rowNumber(total, page, SYS_PAGE_SIZE, index),
    },
    column(t('approval.management.columns.approvalNo'), 'approvalNo', 'approvalNo', 140),
    {
      ...column(t('approval.management.columns.status'), 'status', 'statusText', 130),
      render: (value: string, row: Row) => (
        <StatusBadge color={row.statusColor}>{value}</StatusBadge>
      ),
    },
    column(t('approval.management.columns.document'), 'documentName', 'documentText', 360, 'left'),
    column(t('approval.management.columns.business'), 'businessName', 'businessText', 200),
    column(t('approval.management.columns.requestDate'), 'requestDate', 'requestDate', 130),
    column(t('approval.management.columns.staff'), 'staff', 'staff', 130, 'left'),
    column(t('approval.management.columns.approver'), 'approver', 'approver', 120, 'left'),
    column(t('approval.management.columns.approvalDate'), 'decisionDate', 'decisionDate', 130),
    {
      ...column(t('approval.management.columns.subject'), 'subject', 'subjectText', 150, 'left'),
      render: (_v: unknown, row: Row) => openSubject(row),
    },
  ];

  const title = t('approval.management.title');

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
              { value: 'REJECTED', label: t('approval.management.status.REJECTED') },
              { value: 'COMPLETED', label: t('approval.management.status.COMPLETED') },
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
          if (!list.reset()) void refetch();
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
          dataSource={rows}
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
          canDecide={selected.approvable ?? canDecideByMenu(selected.item.menuCd)}
          onClose={() => setSelected(null)}
        />
      )}
      {view && <ApprovalTargetViewer view={view} onClose={() => setView(null)} />}
    </SysPage>
  );
}
