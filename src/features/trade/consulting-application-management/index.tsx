import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import type { TableColumnsType } from 'antd';
import ActionButton from '@/components/common/actions/ActionButton';
import StatusBadge from '@/components/common/badge/StatusBadge';
import Popup from '@/components/common/popup/Popup';
import {
  SysButton,
  SysFilterItem,
  SysFilterPanel,
  SysPage,
  SysPager,
  SysSearchActions,
  SysSectionHeader,
  SysTable,
  SysTitleBar,
} from '@/components/common/sys-ui/SysListUi';
import { AppRangePicker } from '@/components/inputs/AppDatePicker';
import AppSelect from '@/components/inputs/AppSelect';
import TextInput from '@/components/inputs/TextInput';
import { report as reportIcon } from '@/assets/images';
import { SYS_PAGE_SIZE } from '@/config/sys-constants';
import { useMenuPermission } from '@/hooks/use-menu-permission';
import { useNotify } from '@/hooks/use-notify';
import { usePagedList } from '@/hooks/use-paged-list';
import { applicationNo } from '@/api/trade/trade-api';
import type { TradeApplicationListItem as Row } from '@/api/trade/trade-api';
import { useApprovalTargetHandoff } from '@/features/approval/_shared/approval-navigation';
import {
  useDownloadTradeApplicationsExcel,
  useTradeApplication,
  useTradeApplications,
} from '../_shared/use-trade-applications';
import ConsultingApproval from './ConsultingApproval';
import ConsultingDetail from './ConsultingDetail';
import ConsultingFormPopup from './ConsultingFormPopup';
import { ConsultingViewer } from './ViewConsultingApplication';
import { useConsultingEditForm } from './use-consulting';
import {
  channelText,
  dateText,
  dmyText,
  documentOf,
  common,
  consulting,
  displayStatusOf,
  statusText,
  typeText,
} from './consulting-display';
import {
  CHANNELS,
  CONSULTING_TYPES,
  DEFAULT_SORT,
  STATUSES,
  createInitialFilter,
  isInvalidPeriod,
  toConsultingSearch,
  toServerSort,
} from './filters';
import type { ConsultingFilter, DisplayStatus, StatusFilter } from './filters';
import styles from './list.module.scss';

// Consulting Application Management — VPA05010301 (menu A05010300).
// Route: /transaction/consulting-application.

/** null closed, `new` Register, else Edit of that application (`focusStaff`: from [Assign Staff]). */
type FormState = null | 'new' | { id: string; focusStaff?: boolean };

/** Edit starts from the application as it is now, not from a cached copy. */
function EditLoader({
  id,
  focusStaff,
  onClose,
}: {
  id: string;
  focusStaff?: boolean;
  onClose: () => void;
}) {
  const { t } = useTranslation();
  const { data, isFetching, isFetchedAfterMount, isError } = useTradeApplication('consulting', id);
  const [detail, setDetail] = useState<typeof data>();
  // An offline application is edited with its contact values in clear (the details mask them).
  const clear = data?.aplyPathCd === 'MANL' && (data.availableActions?.includes('UPDATE') ?? true);
  const editForm = useConsultingEditForm(id, clear);
  const fresh = clear ? editForm.data : data;
  if (!detail && data?.srvcAplyId === id && fresh && isFetchedAfterMount && !isFetching)
    setDetail(fresh);
  if (!detail)
    return (
      <Popup
        open
        width={480}
        title={consulting('form.editTitle')}
        onCancel={onClose}
        cancelText={t('messages.dialog.close')}
      >
        {isError || editForm.isError ? t('messages.trade.loadFailed') : '…'}
      </Popup>
    );
  return <ConsultingFormPopup detail={detail} focusStaff={focusStaff} onClose={onClose} />;
}

export default function ConsultingApplicationManagement() {
  const { t } = useTranslation();
  const { toast } = useNotify();
  const { canWrite } = useMenuPermission();

  const list = usePagedList<ConsultingFilter>(createInitialFilter, {
    pageSize: SYS_PAGE_SIZE,
    defaultSort: DEFAULT_SORT,
  });
  const search = toConsultingSearch(list.applied);
  const sort = toServerSort(list.sort);
  const { data, isFetching, refetch } = useTradeApplications(
    'consulting',
    search,
    list.page,
    SYS_PAGE_SIZE,
    sort,
  );
  const downloadExcel = useDownloadTradeApplicationsExcel();

  const [detailId, setDetailId] = useState<string | null>(null);
  const [form, setForm] = useState<FormState>(null);
  const [viewId, setViewId] = useState<string | null>(null);
  const [requestId, setRequestId] = useState<string | null>(null);

  // Opened from Approval Management: show the application of the inbox row.
  useApprovalTargetHandoff((item) => {
    if (item.srvcAplyId && (!item.tradeKind || item.tradeKind.toLowerCase() === 'consulting')) {
      setForm(null);
      setDetailId(item.srvcAplyId);
    }
  });

  const rows = data?.content ?? [];
  const total = data?.totalElements ?? 0;

  const handleSearch = () => {
    if (isInvalidPeriod(list.draft.period)) {
      toast.error(t('messages.trade.invalidPeriod'));
      return;
    }
    if (!list.search()) void refetch();
  };

  const all = { value: '' as const, label: consulting('types.all') };
  const statusOptions: { value: StatusFilter; label: string }[] = [
    { value: '', label: common('statusFilter.allExceptDiscontinued') },
    { value: 'ALL', label: common('statusFilter.all') },
    ...(Object.keys(STATUSES) as DisplayStatus[]).map((value) => ({
      value,
      label: statusText(value),
    })),
  ];

  const rowAction = (row: Row) =>
    canWrite && (row.availableAction === 'RECEIVE' || row.availableAction === 'REQUEST_APPROVAL')
      ? row.availableAction
      : null;

  const column = (
    title: string,
    key: string,
    width: number,
    render: (row: Row) => React.ReactNode,
    align: 'left' | 'center' = 'center',
  ) => ({ title, key, width, align, sorter: true, render: (_: unknown, row: Row) => render(row) });

  const columns: TableColumnsType<Row> = [
    {
      title: t('trade.common.progress'),
      children: [
        column(t('trade.common.applicationStatus'), 'displayStatus', 210, (row) => {
          const status = displayStatusOf(row);
          return status ? (
            <StatusBadge color={STATUSES[status][1]} variant="filled">
              {statusText(status)}
            </StatusBadge>
          ) : (
            '-'
          );
        }),
        column(
          t('trade.common.document'),
          'document',
          190,
          (row) => {
            const info = documentOf(row);
            return info ? common(`documents.${info.document}`) : '-';
          },
          'left',
        ),
        column(t('trade.common.documentStatus'), 'documentStatus', 170, (row) => {
          const info = documentOf(row);
          return info ? (
            <StatusBadge color={info.color}>{common(`documentStatuses.${info.state}`)}</StatusBadge>
          ) : (
            '-'
          );
        }),
        column(t('trade.common.action'), 'action', 160, (row) => {
          const action = rowAction(row);
          if (!action) return '-';
          return (
            <ActionButton
              size="small"
              intent="quaternary"
              appearance="outlined"
              onClick={(e) => {
                e.stopPropagation();
                if (action === 'RECEIVE') setForm({ id: row.srvcAplyId, focusStaff: true });
                else setRequestId(row.srvcAplyId);
              }}
            >
              {action === 'RECEIVE'
                ? t('trade.common.assignStaff')
                : t('trade.common.requestApproval')}
            </ActionButton>
          );
        }),
      ],
    },
    column(t('trade.common.applicationNo'), 'srvcAplyNo', 160, applicationNo),
    column(t('trade.common.applicationForm'), 'aplyFormYn', 150, (row) =>
      // Viewable once accepted only.
      row.aplyFormYn === 'Y' && displayStatusOf(row) === 'ACCEPTED' ? (
        <button
          type="button"
          className={styles.iconButton}
          aria-label={`${t('trade.common.applicationForm')} ${applicationNo(row)}`}
          onClick={(e) => {
            e.stopPropagation();
            setViewId(row.srvcAplyId);
          }}
        >
          <img src={reportIcon} alt="" width={16} height={16} />
        </button>
      ) : (
        '-'
      ),
    ),
    column(t('trade.application.board.applicationDate'), 'srvcAplyDmy', 150, (row) =>
      dmyText(row.srvcAplyDmy),
    ),
    column(t('trade.common.consultingType'), 'cnsltTyCd', 150, (row) =>
      typeText(row.cnsltTyCd, row.cnsltTyNm),
    ),
    column(t('trade.common.applicationChannel'), 'aplyPathCd', 180, (row) =>
      channelText(row.aplyPathCd),
    ),
    column(t('trade.common.applicant'), 'mbrNm', 150, (row) => row.mbrNm || '-', 'left'),
    column(t('trade.common.memberCode'), 'mbrNo', 140, (row) => row.mbrNo || '-'),
    column(
      t('trade.common.companyAffiliation'),
      'orgnzNm',
      270,
      (row) => row.orgnzNm || '-',
      'left',
    ),
    column(
      t('trade.common.nplLotCode'),
      'bndCd',
      210,
      (row) => (row.bndLotYn === 'Y' ? row.bndLotNo || row.bndLotNm : row.bndCd) || '-',
    ),
    column(t('trade.common.receiver'), 'rcptEmpNm', 140, (row) => row.rcptEmpNm || '-'),
    column(t('trade.common.approvalDate'), 'aprvDt', 150, (row) => dateText(row.aprvDt)),
  ];

  const title = consulting('title');

  return (
    <SysPage fill>
      <SysTitleBar
        title={title}
        breadcrumb={[
          t('trade.breadcrumb.transactionManagement'),
          t('trade.breadcrumb.applications'),
          title,
        ]}
      />

      <SysFilterPanel flat className={styles.filterPanel}>
        <SysFilterItem label={t('trade.application.board.period')}>
          <AppRangePicker
            className={styles.rangePicker}
            format="DD-MM-YYYY"
            placeholder={['DD-MM-YYYY', 'DD-MM-YYYY']}
            value={list.draft.period}
            onChange={(period) => list.setDraft({ period })}
          />
        </SysFilterItem>
        <SysFilterItem label={t('trade.common.applicationStatus')}>
          <AppSelect<StatusFilter>
            aria-label={t('trade.common.applicationStatus')}
            value={list.draft.status}
            options={statusOptions}
            onChange={(status) => list.setDraft({ status })}
          />
        </SysFilterItem>
        <SysFilterItem label={t('trade.common.consultingType')}>
          <AppSelect<ConsultingFilter['type']>
            aria-label={t('trade.common.consultingType')}
            value={list.draft.type}
            options={[all, ...CONSULTING_TYPES.map((value) => ({ value, label: typeText(value) }))]}
            onChange={(type) => list.setDraft({ type })}
          />
        </SysFilterItem>
        <SysFilterItem label={t('trade.common.memberCode')}>
          <TextInput
            aria-label={t('trade.common.memberCode')}
            value={list.draft.member}
            allowClear
            onChange={(e) => list.setDraft({ member: e.target.value })}
            onPressEnter={handleSearch}
          />
        </SysFilterItem>
        <SysFilterItem label={t('trade.common.receiver')}>
          <TextInput
            aria-label={t('trade.common.receiver')}
            value={list.draft.receiver}
            allowClear
            onChange={(e) => list.setDraft({ receiver: e.target.value })}
            onPressEnter={handleSearch}
          />
        </SysFilterItem>
        <SysFilterItem label={t('trade.common.keyword')}>
          <TextInput
            aria-label={t('trade.common.keyword')}
            placeholder={common('keywordPlaceholder')}
            value={list.draft.keyword}
            allowClear
            onChange={(e) => list.setDraft({ keyword: e.target.value })}
            onPressEnter={handleSearch}
          />
        </SysFilterItem>
        <SysFilterItem label={t('trade.common.applicationChannel')}>
          <AppSelect<ConsultingFilter['channel']>
            aria-label={t('trade.common.applicationChannel')}
            value={list.draft.channel}
            options={[all, ...CHANNELS.map((value) => ({ value, label: channelText(value) }))]}
            onChange={(channel) => list.setDraft({ channel })}
          />
        </SysFilterItem>
      </SysFilterPanel>

      <SysSearchActions
        onReset={() => {
          if (!list.reset()) void refetch();
        }}
        onSearch={handleSearch}
        loading={isFetching}
      />

      <SysSectionHeader
        title={common('results')}
        total={total}
        actions={
          <ActionButton
            action="excelDownload"
            loading={downloadExcel.isPending}
            disabled={total === 0}
            onClick={() =>
              downloadExcel.mutate({ kind: 'consulting', search: { ...search, ...sort } })
            }
          >
            {consulting('downloadExcel')}
          </ActionButton>
        }
        primaryActions={
          canWrite ? (
            <SysButton look="navy" onClick={() => setForm('new')}>
              {t('common.new')}
            </SysButton>
          ) : undefined
        }
      />

      <div className={styles.listBody}>
        <SysTable<Row>
          fill
          rowKey="srvcAplyId"
          columns={columns}
          dataSource={rows}
          loading={isFetching}
          sort={list.sort}
          onSortChange={list.setSort}
          onRowClick={(row) => setDetailId(row.srvcAplyId)}
          locale={{ emptyText: common('noResults') }}
        />
        <SysPager page={list.page} pageSize={SYS_PAGE_SIZE} total={total} onChange={list.setPage} />
      </div>

      {detailId && !form && (
        <ConsultingDetail
          id={detailId}
          canWrite={canWrite}
          onClose={() => setDetailId(null)}
          onEdit={() => setForm({ id: detailId })}
        />
      )}
      {form === 'new' && <ConsultingFormPopup detail={null} onClose={() => setForm(null)} />}
      {/* Closing Edit goes back to what was behind it: the details, or the list. */}
      {form && form !== 'new' && (
        <EditLoader
          key={form.id}
          id={form.id}
          focusStaff={form.focusStaff}
          onClose={() => setForm(null)}
        />
      )}
      {viewId && <ConsultingViewer id={viewId} onClose={() => setViewId(null)} />}
      {requestId && (
        <ConsultingApproval
          id={requestId}
          onClose={() => setRequestId(null)}
          onSent={() => setRequestId(null)}
        />
      )}
    </SysPage>
  );
}
