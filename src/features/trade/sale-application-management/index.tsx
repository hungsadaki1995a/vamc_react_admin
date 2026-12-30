import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import type { TFunction } from 'i18next';
import type { TableColumnsType } from 'antd';
import ActionButton from '@/components/common/actions/ActionButton';
import StatusBadge from '@/components/common/badge/StatusBadge';
import LoadingSpinner from '@/components/common/loading/LoadingSpinner';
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
import { useHomeFilterHandoff } from '@/hooks/use-home-filter-handoff';
import { useMenuPermission } from '@/hooks/use-menu-permission';
import { useNotify } from '@/hooks/use-notify';
import { usePagedList } from '@/hooks/use-paged-list';
import { useAuthStore } from '@/stores/auth-store';
import { RECEIPT_OFFICER_STEP } from '@/api/common/approval-api';
import { applicationNo, tradeProcessCode } from '@/api/trade/trade-api';
import type { TradeApplicationDetail, TradeApplicationListItem } from '@/api/trade/trade-api';
import type { ApprovalDetailRow } from '@/features/approval/_shared/ApprovalParts';
import AssignOfficerPopup from '@/features/approval/_shared/AssignOfficerPopup';
import { useApprovalTargetHandoff } from '@/features/approval/_shared/approval-navigation';
import { errorMessage, formatAmount } from '@/utils/system-utils';
import {
  useDownloadTradeApplicationsExcel,
  useReceiptTradeApplication,
  useTradeApplication,
  useTradeApplications,
} from '../_shared/use-trade-applications';
import ApplicationFormPopup from './ApplicationFormPopup';
import SaleApplicationDetailPopup from './SaleApplicationDetailPopup';
import SaleApplicationFormPopup from './SaleApplicationFormPopup';
import SaleApprovalRequest from './SaleApprovalRequest';
import {
  DEFAULT_SORT,
  createInitialFilter,
  deriveDocumentInfo,
  deriveRowAction,
  deriveSaleStatus,
  formatAskingPrice,
  formatDateDash,
  formatNplOrLotCode,
  hasApplicationForm,
  isInvalidPeriod,
  maskPersonName,
  toSaleApplicationSearch,
} from './sale-application-utils';
import type { SaleApplicationFilter, SaleChannelFilter } from './sale-application-utils';
import type { StatusFilter } from '../_shared/application-filters';
import styles from './sale-application-management.module.scss';

// Debt Sale Brokerage Application Management — VPA05010201 (menu A05010200).
// Route: /transaction/sale-brokerage-application.

type FormState = null | 'new' | TradeApplicationDetail;

const RECEIPT_PROCESS = tradeProcessCode('sale', 'RCPT');

function rowSummaryDetails(t: TFunction, row: TradeApplicationListItem): ApprovalDetailRow[] {
  return [
    { label: t('trade.common.applicationNo'), value: applicationNo(row) },
    { label: t('trade.common.kind'), value: t('trade.kinds.sale') },
    {
      label: t('trade.common.member'),
      value: row.mbrNm ? `${maskPersonName(row.mbrNm)} (${row.mbrNo ?? '-'})` : (row.mbrNo ?? '-'),
    },
    { label: t('trade.common.nplLot'), value: formatNplOrLotCode(row) },
    ...(row.totEvlAmt && row.totEvlAmt > 0
      ? [{ label: t('trade.common.appraisedValue'), value: formatAmount(row.totEvlAmt) }]
      : []),
  ];
}

/** [Request Approval] of a list row: the application is read first. */
function SaleApprovalRequestModal({
  row,
  onClose,
}: {
  row: TradeApplicationListItem;
  onClose: () => void;
}) {
  const { t } = useTranslation();
  const { data: detail, isError } = useTradeApplication('sale', row.srvcAplyId, true);

  if (!detail) {
    return (
      <Popup
        open
        width={700}
        title={t('trade.common.requestApproval')}
        onCancel={onClose}
        cancelText={t('messages.dialog.close')}
      >
        <LoadingSpinner spinning={!isError}>
          <div className={styles.popupLoading}>{isError && t('messages.trade.loadFailed')}</div>
        </LoadingSpinner>
      </Popup>
    );
  }

  return <SaleApprovalRequest detail={detail} onClose={onClose} onSent={onClose} />;
}

/** Debt Sale Brokerage Application Management (menu A05010200). */
export default function SaleApplicationManagement() {
  const { t } = useTranslation();
  const { toast } = useNotify();
  const { canWrite } = useMenuPermission();

  const list = usePagedList<SaleApplicationFilter>(createInitialFilter, {
    pageSize: SYS_PAGE_SIZE,
    defaultSort: DEFAULT_SORT,
  });
  const me = useAuthStore((s) => s.user);
  const [taskCd, setTaskCd] = useState<string | undefined>(undefined);
  useHomeFilterHandoff((params) => {
    const nextTaskCd = typeof params.taskCd === 'string' ? params.taskCd : undefined;
    setTaskCd(nextTaskCd);
    const status = (
      typeof params.displayStatus === 'string' ? params.displayStatus : ''
    ) as StatusFilter;
    const channel = (typeof params.channel === 'string' ? params.channel : '') as SaleChannelFilter;
    const receiver = params.assignedToMe ? (me?.usrNm ?? '') : '';
    list.search({
      ...createInitialFilter(),
      // The Home count has no period limit.
      period: null,
      status,
      channel,
      receiver,
    });
  });
  const search = { ...toSaleApplicationSearch(list.applied), ...(taskCd ? { taskCd } : {}) };
  const { data, isFetching, refetch } = useTradeApplications(
    'sale',
    search,
    list.page,
    SYS_PAGE_SIZE,
    list.sort,
  );
  const downloadExcel = useDownloadTradeApplicationsExcel();
  const receipt = useReceiptTradeApplication();

  const [detailId, setDetailId] = useState<string | null>(null);
  const [form, setForm] = useState<FormState>(null);
  const [formViewId, setFormViewId] = useState<string | null>(null);
  const [assignRow, setAssignRow] = useState<TradeApplicationListItem | null>(null);
  const [requestRow, setRequestRow] = useState<TradeApplicationListItem | null>(null);

  // Opened from Approval Management: open the detail popup for the handed-off application.
  useApprovalTargetHandoff((item) => {
    if (item.srvcAplyId && (!item.tradeKind || item.tradeKind.toLowerCase() === 'sale')) {
      setForm(null);
      setDetailId(item.srvcAplyId);
    }
  });

  const rows = data?.content ?? [];
  const total = data?.totalElements ?? 0;

  const handleAssignStaff = async (empNo: string) => {
    if (!assignRow) return;
    try {
      await receipt.mutateAsync({
        kind: 'sale',
        id: assignRow.srvcAplyId,
        tkcgEmpNo: empNo,
      });
      toast.success(t('messages.trade.received'));
      setAssignRow(null);
    } catch (error) {
      toast.error(errorMessage(error));
    }
  };

  const handleSearch = () => {
    if (isInvalidPeriod(list.draft.period)) {
      toast.error(t('messages.trade.invalidPeriod'));
      return;
    }
    setTaskCd(undefined);
    if (!list.search()) void refetch();
  };

  const handleReset = () => {
    setTaskCd(undefined);
    if (!list.reset()) void refetch();
  };

  const statusOptions: { value: StatusFilter; label: string }[] = [
    { value: '', label: t('trade.saleApplication.statusFilter.allExceptDiscontinued') },
    { value: 'ALL', label: t('trade.saleApplication.statusFilter.all') },
    { value: 'RECEIVED', label: t('trade.saleApplication.statusFilter.received') },
    {
      value: 'ADDITIONAL_INFO_REQUIRED',
      label: t('trade.saleApplication.statusFilter.additionalInfoRequired'),
    },
    {
      value: 'DOCUMENTS_COMPLETE',
      label: t('trade.saleApplication.statusFilter.documentsComplete'),
    },
    { value: 'PENDING_APPROVAL', label: t('trade.saleApplication.statusFilter.pendingApproval') },
    { value: 'ACCEPTED', label: t('trade.saleApplication.statusFilter.accepted') },
    { value: 'DISCONTINUED', label: t('trade.saleApplication.statusFilter.discontinued') },
  ];

  const channelOptions: { value: SaleChannelFilter; label: string }[] = [
    { value: '', label: t('trade.saleApplication.channels.all') },
    { value: 'WEB', label: t('trade.saleApplication.channels.WEB') },
    { value: 'MANL', label: t('trade.saleApplication.channels.MANL') },
  ];

  const columns: TableColumnsType<TradeApplicationListItem> = [
    {
      title: t('trade.common.progress'),
      children: [
        {
          title: t('trade.common.applicationStatus'),
          key: 'srvcPrcsSttsCd',
          width: 210,
          align: 'center',
          sorter: true,
          render: (_v, row) => {
            const status = deriveSaleStatus(row);
            if (!status) return row.srvcPrcsSttsNm || row.srvcPrcsSttsCd || '-';
            return (
              <StatusBadge color={status.color} variant="filled">
                {t(`trade.saleApplication.statuses.${status.key}`)}
              </StatusBadge>
            );
          },
        },
        {
          title: t('trade.common.document'),
          key: 'document',
          width: 210,
          align: 'center',
          sorter: true,
          render: (_v, row) => {
            const info = deriveDocumentInfo(row);
            return info ? t(`trade.saleApplication.documents.${info.docKey}`) : '-';
          },
        },
        {
          title: t('trade.common.documentStatus'),
          key: 'documentStatus',
          width: 150,
          align: 'center',
          sorter: true,
          render: (_v, row) => {
            const info = deriveDocumentInfo(row);
            if (!info) return '-';
            return (
              <StatusBadge color={info.statusColor} variant="outlined">
                {t(`trade.saleApplication.documentStatuses.${info.statusKey}`)}
              </StatusBadge>
            );
          },
        },
        {
          title: t('trade.common.action'),
          key: 'availableAction',
          width: 150,
          align: 'center',
          sorter: true,
          render: (_v, row) => {
            const action = deriveRowAction(row, canWrite);
            if (action === 'ASSIGN_STAFF') {
              return (
                <ActionButton
                  size="small"
                  intent="quaternary"
                  appearance="outlined"
                  onClick={(e) => {
                    e.stopPropagation();
                    setAssignRow(row);
                  }}
                >
                  {t('trade.common.assignStaff')}
                </ActionButton>
              );
            }
            if (action === 'REQUEST_APPROVAL') {
              return (
                <ActionButton
                  size="small"
                  intent="quaternary"
                  appearance="outlined"
                  onClick={(e) => {
                    e.stopPropagation();
                    setRequestRow(row);
                  }}
                >
                  {t('trade.common.requestApproval')}
                </ActionButton>
              );
            }
            return '-';
          },
        },
      ],
    },
    {
      title: t('trade.common.applicationNo'),
      dataIndex: 'srvcAplyNo',
      key: 'srvcAplyNo',
      width: 150,
      align: 'center',
      sorter: true,
      render: (_v, row) => applicationNo(row),
    },
    {
      title: t('trade.common.applicationForm'),
      key: 'applicationForm',
      width: 150,
      align: 'center',
      sorter: true,
      render: (_v, row) =>
        hasApplicationForm(row) ? (
          <button
            type="button"
            className={styles.iconButton}
            aria-label={t('trade.common.applicationForm')}
            onClick={(e) => {
              e.stopPropagation();
              setFormViewId(row.srvcAplyId);
            }}
          >
            <img src={reportIcon} alt="" width={16} height={16} />
          </button>
        ) : (
          '-'
        ),
    },
    {
      title: t('trade.application.board.applicationDate'),
      dataIndex: 'srvcAplyDmy',
      key: 'srvcAplyDmy',
      width: 150,
      align: 'center',
      sorter: true,
      render: (v?: string) => formatDateDash(v),
    },
    {
      title: t('trade.common.applicationChannel'),
      dataIndex: 'aplyPathCd',
      key: 'aplyPathCd',
      width: 180,
      align: 'center',
      sorter: true,
      render: (v?: string) =>
        v === 'WEB' || v === 'MANL' ? t(`trade.saleApplication.channels.${v}`) : '-',
    },
    {
      title: t('trade.common.applicant'),
      dataIndex: 'mbrNm',
      key: 'mbrNm',
      width: 130,
      sorter: true,
      render: (v?: string) => maskPersonName(v),
    },
    {
      title: t('trade.common.memberCode'),
      dataIndex: 'mbrNo',
      key: 'mbrNo',
      width: 130,
      align: 'center',
      sorter: true,
      render: (v?: string) => v || '-',
    },
    {
      title: t('trade.common.companyAffiliation'),
      dataIndex: 'orgnzNm',
      key: 'orgnzNm',
      width: 260,
      ellipsis: true,
      sorter: true,
      render: (v?: string) => v || '-',
    },
    {
      title: t('trade.common.nplLotCode'),
      key: 'bndCd',
      width: 180,
      align: 'center',
      sorter: true,
      render: (_v, row) => formatNplOrLotCode(row),
    },
    {
      title: t('trade.common.askingPrice'),
      dataIndex: 'prpDsplPrc',
      key: 'prpDsplPrc',
      width: 160,
      align: 'center',
      sorter: true,
      render: (v?: number, row?: TradeApplicationListItem) => formatAskingPrice(v, row?.crncCd),
    },
    {
      title: t('trade.common.receiver'),
      dataIndex: 'rcptEmpNm',
      key: 'rcptEmpNm',
      width: 120,
      sorter: true,
      render: (v?: string) => maskPersonName(v),
    },
    {
      title: t('trade.common.approvalDate'),
      key: 'aprvDt',
      width: 130,
      align: 'center',
      sorter: true,
      render: (_v, row) => formatDateDash(row.aprvDt ?? row.atrzCmptnDt),
    },
  ];

  const pageTitle = t('trade.titles.saleApplicationManagement');

  return (
    <SysPage fill>
      <SysTitleBar
        title={pageTitle}
        breadcrumb={[
          t('trade.breadcrumb.transactionManagement'),
          t('trade.breadcrumb.applications'),
          pageTitle,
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
            value={list.draft.status}
            options={statusOptions}
            onChange={(v) => list.setDraft({ status: (v ?? '') as StatusFilter })}
          />
        </SysFilterItem>
        <SysFilterItem label={t('trade.common.applicationChannel')}>
          <AppSelect<SaleChannelFilter>
            value={list.draft.channel}
            options={channelOptions}
            onChange={(v) => list.setDraft({ channel: (v ?? '') as SaleChannelFilter })}
          />
        </SysFilterItem>
        <SysFilterItem label={t('trade.common.memberCode')}>
          <TextInput
            value={list.draft.mbrNo}
            allowClear
            onChange={(e) => list.setDraft({ mbrNo: e.target.value })}
            onPressEnter={handleSearch}
          />
        </SysFilterItem>
        <SysFilterItem label={t('trade.common.receiver')}>
          <TextInput
            value={list.draft.receiver}
            allowClear
            onChange={(e) => list.setDraft({ receiver: e.target.value })}
            onPressEnter={handleSearch}
          />
        </SysFilterItem>
        <SysFilterItem label={t('trade.common.keyword')}>
          <TextInput
            placeholder={t('trade.saleApplication.keywordPlaceholder')}
            value={list.draft.keyword}
            allowClear
            onChange={(e) => list.setDraft({ keyword: e.target.value })}
            onPressEnter={handleSearch}
          />
        </SysFilterItem>
      </SysFilterPanel>

      <SysSearchActions onReset={handleReset} onSearch={handleSearch} loading={isFetching} />

      <SysSectionHeader
        title={t('trade.saleApplication.results')}
        total={total}
        actions={
          <ActionButton
            action="excelDownload"
            loading={downloadExcel.isPending}
            disabled={total === 0}
            onClick={() =>
              downloadExcel.mutate({ kind: 'sale', search: { ...search, ...list.sort } })
            }
          >
            {t('trade.common.excelDownload')}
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
        <SysTable<TradeApplicationListItem>
          fill
          rowKey="srvcAplyId"
          columns={columns}
          dataSource={rows}
          loading={isFetching}
          sort={list.sort}
          onSortChange={list.setSort}
          onRowClick={(row) => setDetailId(row.srvcAplyId)}
          locale={{ emptyText: t('trade.saleApplication.noResults') }}
        />
        <SysPager page={list.page} pageSize={SYS_PAGE_SIZE} total={total} onChange={list.setPage} />
      </div>

      {detailId && !form && (
        <SaleApplicationDetailPopup
          srvcAplyId={detailId}
          canWrite={canWrite}
          onClose={() => setDetailId(null)}
          onEdit={(detail) => setForm(detail)}
        />
      )}

      {form && (
        <SaleApplicationFormPopup
          detail={form === 'new' ? null : form}
          // [Cancel] and a saved edit go back to the details, a registration to the list.
          onClose={() => setForm(null)}
          onSaved={() => setForm(null)}
        />
      )}

      {formViewId && (
        <ApplicationFormPopup srvcAplyId={formViewId} onClose={() => setFormViewId(null)} />
      )}

      {assignRow && (
        <AssignOfficerPopup
          atrzProcCd={RECEIPT_PROCESS}
          stpNo={RECEIPT_OFFICER_STEP}
          title={t('trade.saleApplication.assignStaffTitle')}
          confirmText={t('trade.saleApplication.assignStaffConfirm')}
          details={rowSummaryDetails(t, assignRow)}
          submitting={receipt.isPending}
          onSubmit={(empNo) => void handleAssignStaff(empNo)}
          onClose={() => setAssignRow(null)}
        />
      )}

      {requestRow && (
        <SaleApprovalRequestModal row={requestRow} onClose={() => setRequestRow(null)} />
      )}
    </SysPage>
  );
}
