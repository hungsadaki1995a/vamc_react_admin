import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import type { TableColumnsType } from 'antd';
import ActionButton from '@/components/common/actions/ActionButton';
import StatusBadge from '@/components/common/badge/StatusBadge';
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
import { useHomeFilterHandoff } from '@/hooks/use-home-filter-handoff';
import { useMenuPermission } from '@/hooks/use-menu-permission';
import { useNotify } from '@/hooks/use-notify';
import { usePagedList } from '@/hooks/use-paged-list';
import { applicationNo } from '@/api/trade/trade-api';
import type { TradeApplicationListItem as Row } from '@/api/trade/trade-api';
import { useApprovalTargetHandoff } from '@/features/approval/_shared/approval-navigation';
import ApplicationEditLoader from '../_shared/ApplicationEditLoader';
import {
  channelText,
  common,
  consulting,
  dateText,
  displayStatusOf,
  dmyText,
  documentOf,
  moneyText,
  statusText,
} from '../_shared/application-display';
import {
  CHANNELS,
  DEFAULT_SORT,
  STATUSES,
  createInitialFilter,
  isInvalidPeriod,
  toApplicationSearch,
  toServerSort,
} from '../_shared/application-filters';
import type {
  ApplicationFilter,
  DisplayStatus,
  StatusFilter,
} from '../_shared/application-filters';
import {
  useDownloadTradeApplicationsExcel,
  useTradeApplications,
} from '../_shared/use-trade-applications';
import PurchaseApproval from './PurchaseApproval';
import PurchaseDetail from './PurchaseDetail';
import PurchaseFormPopup from './PurchaseFormPopup';
import { PurchaseViewer } from './ViewPurchaseApplication';
import { purchase } from './purchase-display';
import styles from '../_shared/application-list.module.scss';

// Debt Purchase Brokerage Application Management — VPA05010101 (menu A05010100, Figma 5029:147591, policies
// 5029:148677). Route: /transaction/purchase-brokerage-application.

/** null closed, `new` Register, else Edit of that application (`focusStaff`: from [Assign Staff]). */
type FormState = null | 'new' | { id: string; focusStaff?: boolean };

export default function PurchaseApplicationManagement() {
  const { t } = useTranslation();
  const { toast } = useNotify();
  const { canWrite } = useMenuPermission();

  const list = usePagedList<ApplicationFilter>(createInitialFilter, {
    pageSize: SYS_PAGE_SIZE,
    defaultSort: DEFAULT_SORT,
  });
  const [taskCd, setTaskCd] = useState<string | undefined>(undefined);
  useHomeFilterHandoff((params) => {
    setTaskCd(typeof params.taskCd === 'string' ? params.taskCd : undefined);
    // The Home count has no period limit.
    list.search({ ...createInitialFilter(), period: null });
  });
  const search = { ...toApplicationSearch(list.applied), ...(taskCd ? { taskCd } : {}) };
  const sort = toServerSort(list.sort);
  const { data, isFetching, refetch } = useTradeApplications(
    'purchase',
    search,
    list.page,
    SYS_PAGE_SIZE,
    sort,
  );
  const downloadExcel = useDownloadTradeApplicationsExcel();

  const [detailId, setDetailId] = useState<string | null>(null);
  const [form, setForm] = useState<FormState>(null);
  const [viewId, setViewId] = useState<string | null>(null);
  const [request, setRequest] = useState<Row | null>(null);

  // Opened from Approval Management: show the application of the inbox row.
  useApprovalTargetHandoff((item) => {
    if (item.srvcAplyId && (!item.tradeKind || item.tradeKind.toLowerCase() === 'purchase')) {
      setForm(null);
      setDetailId(item.srvcAplyId);
    }
  });

  const rows = data?.content ?? [];
  const total = data?.totalElements ?? 0;
  const detailRow = rows.find((row) => row.srvcAplyId === detailId);
  const detailStatus = detailRow && displayStatusOf(detailRow);

  const handleSearch = () => {
    if (isInvalidPeriod(list.draft.period)) {
      toast.error(t('messages.trade.invalidPeriod'));
      return;
    }
    setTaskCd(undefined);
    if (!list.search()) void refetch();
  };

  const statusOptions: { value: StatusFilter; label: string }[] = [
    { value: '', label: common('statusFilter.allExceptDiscontinued') },
    { value: 'ALL', label: common('statusFilter.all') },
    ...(Object.keys(STATUSES) as DisplayStatus[]).map((value) => ({
      value,
      label: statusText(value),
    })),
  ];

  /** Shown only to who can act: [Assign Staff] needs WRITE, [Request Approval] the staff in charge. */
  const rowAction = (row: Row) =>
    canWrite && (row.availableAction === 'RECEIVE' || row.availableAction === 'REQUEST_APPROVAL')
      ? row.availableAction
      : null;

  const column = (
    title: string,
    key: string,
    width: number,
    render: (row: Row) => React.ReactNode,
    align: 'left' | 'center' | 'right' = 'center',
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
          210,
          (row) => {
            const info = documentOf(row);
            return info ? common(`documents.${info.document}`) : '-';
          },
          'left',
        ),
        column(t('trade.common.documentStatus'), 'documentStatus', 150, (row) => {
          const info = documentOf(row);
          if (!info) return '-';
          // Figma: red here with the number of missing documents (orange without it in the sale list).
          const missing = info.state === 'notReceived';
          return (
            <StatusBadge color={missing ? 'red' : info.color}>
              {missing && row.missingDocumentCount
                ? common('form.notReceivedCount', { count: row.missingDocumentCount })
                : common(`documentStatuses.${info.state}`)}
            </StatusBadge>
          );
        }),
        column(t('trade.common.action'), 'action', 150, (row) => {
          const action = rowAction(row);
          if (!action) return '-';
          return (
            <ActionButton
              className={styles.rowAction}
              size="small"
              intent="quaternary"
              appearance="outlined"
              onClick={(e) => {
                e.stopPropagation();
                // The staff is assigned in Edit: whoever saves it is recorded as the receiver.
                if (action === 'RECEIVE') setForm({ id: row.srvcAplyId, focusStaff: true });
                else setRequest(row);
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
    column(t('trade.common.applicationNo'), 'srvcAplyNo', 150, applicationNo),
    column(t('trade.common.applicationForm'), 'aplyFormYn', 150, (row) =>
      // Online: always; offline: once the original is attached.
      row.aplyFormYn === 'Y' ? (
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
    column(t('trade.common.applicationChannel'), 'aplyPathCd', 180, (row) =>
      channelText(row.aplyPathCd),
    ),
    column(t('trade.common.applicant'), 'mbrNm', 130, (row) => row.mbrNm || '-', 'left'),
    column(t('trade.common.memberCode'), 'mbrNo', 130, (row) => row.mbrNo || '-'),
    column(
      t('trade.common.companyAffiliation'),
      'orgnzNm',
      260,
      (row) => row.orgnzNm || '-',
      'left',
    ),
    column(
      t('trade.common.nplLotCode'),
      'bndCd',
      180,
      (row) => (row.bndLotYn === 'Y' ? row.bndLotNo || row.bndLotNm : row.bndCd) || '-',
    ),
    column(
      purchase('desiredPurchasePrice'),
      'prpDsplPrc',
      200,
      (row) => moneyText(row.prpDsplPrc, row.crncCd),
      'right',
    ),
    column(t('trade.common.receiver'), 'rcptEmpNm', 120, (row) => row.rcptEmpNm || '-'),
    column(t('trade.common.approvalDate'), 'aprvDt', 130, (row) => dateText(row.aprvDt)),
  ];

  const title = purchase('title');
  const all = { value: '' as const, label: common('channels.all') };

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
        <SysFilterItem label={t('trade.common.applicationChannel')}>
          <AppSelect<ApplicationFilter['channel']>
            aria-label={t('trade.common.applicationChannel')}
            value={list.draft.channel}
            options={[all, ...CHANNELS.map((value) => ({ value, label: channelText(value) }))]}
            onChange={(channel) => list.setDraft({ channel })}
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
      </SysFilterPanel>

      <SysSearchActions
        onReset={() => {
          setTaskCd(undefined);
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
              downloadExcel.mutate({ kind: 'purchase', search: { ...search, ...sort } })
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
        <PurchaseDetail
          id={detailId}
          status={detailStatus}
          canWrite={canWrite}
          onClose={() => setDetailId(null)}
          onEdit={() => setForm({ id: detailId })}
        />
      )}
      {form === 'new' && <PurchaseFormPopup detail={null} onClose={() => setForm(null)} />}
      {/* Closing Edit goes back to what was behind it: the details, or the list. */}
      {form && form !== 'new' && (
        <ApplicationEditLoader
          key={form.id}
          kind="purchase"
          id={form.id}
          title={purchase('form.editTitle')}
          onClose={() => setForm(null)}
        >
          {(detail) => (
            <PurchaseFormPopup
              detail={detail}
              focusStaff={form.focusStaff}
              onClose={() => setForm(null)}
            />
          )}
        </ApplicationEditLoader>
      )}
      {viewId && <PurchaseViewer id={viewId} onClose={() => setViewId(null)} />}
      {request && (
        <PurchaseApproval
          id={request.srvcAplyId}
          running={
            request.activePurchaseCtrtCd &&
            (request.activePurchaseCtrtNo || request.activePurchaseCtrtCd)
          }
          onClose={() => setRequest(null)}
          onSent={() => setRequest(null)}
        />
      )}
    </SysPage>
  );
}
