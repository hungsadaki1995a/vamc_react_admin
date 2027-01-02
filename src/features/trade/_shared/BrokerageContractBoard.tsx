import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import type { TableColumnsType } from 'antd';
import ActionButton from '@/components/common/actions/ActionButton';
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
import { AppRangePicker } from '@/components/inputs/AppDatePicker';
import AppSelect from '@/components/inputs/AppSelect';
import TextInput from '@/components/inputs/TextInput';
import { report as reportIcon } from '@/assets/images';
import { SYS_PAGE_SIZE } from '@/config/sys-constants';
import { useDetailHandoff } from '@/hooks/use-detail-handoff';
import { useHomeFilterHandoff } from '@/hooks/use-home-filter-handoff';
import { useMenuPermission } from '@/hooks/use-menu-permission';
import { useNotify } from '@/hooks/use-notify';
import { usePagedList } from '@/hooks/use-paged-list';
import { useAuthStore } from '@/stores/auth-store';
import type {
  BrokerageContractRow as Row,
  BrokerageKind,
  DocumentCode,
} from '@/api/trade/brokerage-contract-api';
import { useApprovalTargetHandoff } from '@/features/approval/_shared/approval-navigation';
import { common, consulting, dmyText, moneyText } from './application-display';
import { isInvalidPeriod } from './application-filters';
import BrokerageContractDetail from './BrokerageContractDetail';
import BrokerageContractForm from './BrokerageContractForm';
import type { ContractFocus } from './BrokerageContractForm';
import BrokerageListApproval from './BrokerageListApproval';
import BrokerageListView from './BrokerageListView';
import {
  CONTRACT_DEFAULT_SORT,
  DOCUMENTS,
  PROGRESS,
  PROGRESS_CODES,
  actionText,
  bc,
  contractTypeText,
  createContractFilter,
  documentState,
  documentText,
  isMasterAnnex,
  priceLabel,
  progressText,
  remainingBadge,
  toContractSearch,
} from './brokerage-contract-display';
import type { ContractFilter, ProgressFilter } from './brokerage-contract-display';
import {
  useBrokerageContracts,
  useDownloadBrokerageContractsExcel,
} from './use-brokerage-contracts';
import listStyles from './application-list.module.scss';
import styles from './brokerage-contract.module.scss';

// Debt Purchase / Sale Brokerage Contract Management — VPA05020101 (menu A05020100, Figma 5029:166911, policies
// 5029:167815) and VPA05020201 (menu A05020200, 5029:173657, policies 5029:174619).
// Routes: /contract/purchase-brokerage-contract, /contract/sale-brokerage-contract.

/** Block of Edit the list action button lands on. */
const ACTION_FOCUS: Record<string, ContractFocus> = {
  DRAFT: 'draft',
  UPLOAD_EXECUTED_COPY: 'final',
  REGISTER_SALE_RESULT: 'sale',
  PAID: 'fee',
  TERMINATION_CONFIRMATION: 'termination',
};

export default function BrokerageContractBoard({
  kind,
  title,
}: {
  kind: BrokerageKind;
  title: string;
}) {
  const { t } = useTranslation();
  const { toast } = useNotify();
  const { canWrite } = useMenuPermission();

  const list = usePagedList<ContractFilter>(createContractFilter, {
    pageSize: SYS_PAGE_SIZE,
    defaultSort: CONTRACT_DEFAULT_SORT,
  });
  const me = useAuthStore((s) => s.user);
  const [taskCd, setTaskCd] = useState<string | undefined>(undefined);
  useHomeFilterHandoff((params) => {
    const nextTaskCd = typeof params.taskCd === 'string' ? params.taskCd : undefined;
    setTaskCd(nextTaskCd);
    const document = (typeof params.documentCd === 'string' ? params.documentCd : '') as
      | DocumentCode
      | '';
    const staff = params.assignedToMe ? (me?.usrNm ?? '') : '';
    list.search({
      ...createContractFilter(),
      // The Home count has no period or progress limit.
      period: null,
      progress: 'ALL',
      document,
      staff,
    });
  });
  const search = { ...toContractSearch(list.applied), ...(taskCd ? { taskCd } : {}) };
  const sort = list.sort;
  const { data, isFetching, refetch } = useBrokerageContracts(kind, search, {
    page: list.page,
    size: SYS_PAGE_SIZE,
    ...sort,
  });
  const downloadExcel = useDownloadBrokerageContractsExcel(kind);

  const [detailId, setDetailId] = useState<string | null>(null);
  const [form, setForm] = useState<{ id: string; focus?: ContractFocus } | null>(null);
  const [viewId, setViewId] = useState<string | null>(null);
  const [request, setRequest] = useState<Row | null>(null);

  const openDetail = (id: string) => {
    setForm(null);
    setDetailId(id);
  };
  // Opened from the application details (contract number) or from Approval Management.
  useDetailHandoff(openDetail);
  useApprovalTargetHandoff((item) => {
    if (item.srvcCtrtCd && (!item.tradeKind || item.tradeKind.toLowerCase() === kind))
      openDetail(item.srvcCtrtCd);
  });

  const rows = data?.content ?? [];
  const total = data?.totalElements ?? 0;

  const handleSearch = () => {
    if (isInvalidPeriod(list.draft.period)) {
      toast.error(t('messages.trade.invalidPeriod'));
      return;
    }
    setTaskCd(undefined);
    if (!list.search()) void refetch();
  };

  const runAction = (row: Row) => {
    if (row.actionCd === 'REQUEST_APPROVAL') {
      setRequest(row);
      return;
    }
    // An extension annex is written and signed on the contract it extends.
    const focus = row.documentCd === 'EXTENSION_ANNEX' ? 'annex' : ACTION_FOCUS[row.actionCd!];
    if (focus) setForm({ id: row.srvcCtrtCd, focus });
    else setDetailId(row.srvcCtrtCd);
  };

  const column = (
    columnTitle: string,
    key: string,
    width: number,
    render: (row: Row) => React.ReactNode,
    align: 'left' | 'center' | 'right' = 'center',
  ) => ({
    title: columnTitle,
    key,
    width,
    align,
    sorter: true,
    render: (_: unknown, row: Row) => render(row),
  });

  const endDate = (row: Row) => {
    if (kind === 'purchase')
      return row.executedCopyYn === 'Y' ? bc('period.untilSettlementCell') : '-';
    if (!row.ctrtEndDmy || isMasterAnnex(row.ctrtSeCd)) return '-';
    const days = remainingBadge(row);
    return (
      <span className={styles.inline}>
        {dmyText(row.ctrtEndDmy)}
        {days && <StatusBadge color={days.color}>{days.text}</StatusBadge>}
      </span>
    );
  };

  const columns: TableColumnsType<Row> = [
    {
      title: t('trade.common.progress'),
      children: [
        column(bc('progressStatus'), 'progressLabelCd', 180, (row) => {
          const code = row.progressLabelCd;
          return code ? (
            <StatusBadge color={PROGRESS[code][1]} variant="filled">
              {progressText(code)}
            </StatusBadge>
          ) : (
            '-'
          );
        }),
        column(t('trade.common.document'), 'documentCd', 210, (row) =>
          documentText(row.documentCd),
        ),
        column(t('trade.common.documentStatus'), 'documentStatusCd', 150, (row) => {
          const state = documentState(row.documentStatusCd);
          return state ? <StatusBadge color={state.color}>{state.text}</StatusBadge> : '-';
        }),
        column(t('trade.common.action'), 'actionCd', 150, (row) => {
          // The server sends an action to the staff in charge only.
          const label = canWrite ? actionText(row) : null;
          if (!label) return '-';
          return (
            <ActionButton
              className={listStyles.rowAction}
              size="small"
              intent="quaternary"
              appearance="outlined"
              onClick={(e) => {
                e.stopPropagation();
                runAction(row);
              }}
            >
              {label}
            </ActionButton>
          );
        }),
      ],
    },
    column(bc('contractNo'), 'srvcCtrtNo', 150, (row) => row.srvcCtrtNo || '-'),
    column(bc('contract'), 'executedCopyYn', 90, (row) =>
      row.executedCopyYn === 'Y' ? (
        <button
          type="button"
          className={listStyles.iconButton}
          aria-label={`${bc('view.title')} ${row.srvcCtrtNo ?? ''}`}
          onClick={(e) => {
            e.stopPropagation();
            setViewId(row.srvcCtrtCd);
          }}
        >
          <img src={reportIcon} alt="" width={16} height={16} />
        </button>
      ) : (
        '-'
      ),
    ),
    column(bc('endDate'), 'ctrtEndDmy', 160, endDate, kind === 'sale' ? 'left' : 'center'),
    ...(kind === 'sale'
      ? [column(bc('contractType'), 'ctrtSeCd', 190, (row) => contractTypeText(row.ctrtSeCd))]
      : []),
    column(bc('counterparty'), 'mbrNm', 130, (row) => row.mbrNm || '-', 'left'),
    column(t('trade.common.memberCode'), 'mbrNo', 130, (row) => row.mbrNo || '-'),
    column(
      t('trade.common.companyAffiliation'),
      'companyNm',
      260,
      (row) => row.companyNm || '-',
      'left',
    ),
    column(t('trade.common.nplLotCode'), 'bndCd', 180, (row) => row.bndLotCd || row.bndCd || '-'),
    column(
      priceLabel(kind),
      'prpPrc',
      kind === 'purchase' ? 200 : 160,
      (row) => moneyText(row.prpPrc, row.crncCd),
      'right',
    ),
    column(bc('finalPrice'), 'rltrPrc', 160, (row) => moneyText(row.finalPrc, row.crncCd), 'right'),
    column(common('detail.staffInCharge'), 'tkcgEmpNm', 150, (row) => row.tkcgEmpNm || '-', 'left'),
  ];

  const progressOptions: { value: ProgressFilter; label: string }[] = [
    { value: '', label: common('statusFilter.allExceptDiscontinued') },
    { value: 'ALL', label: common('statusFilter.all') },
    ...PROGRESS_CODES.map((value) => ({ value, label: progressText(value) })),
  ];

  const textFilter = (key: 'member' | 'staff' | 'keyword', label: string, placeholder?: string) => (
    <SysFilterItem label={label}>
      <TextInput
        aria-label={label}
        placeholder={placeholder}
        value={list.draft[key]}
        allowClear
        onChange={(e) => list.setDraft({ [key]: e.target.value })}
        onPressEnter={handleSearch}
      />
    </SysFilterItem>
  );

  return (
    <SysPage fill>
      <SysTitleBar
        title={title}
        breadcrumb={[
          t('trade.breadcrumb.transactionManagement'),
          t('trade.breadcrumb.contracts'),
          title,
        ]}
      />

      <SysFilterPanel flat className={listStyles.filterPanel}>
        <SysFilterItem label={bc('contractPeriod')}>
          <AppRangePicker
            className={listStyles.rangePicker}
            format="DD-MM-YYYY"
            placeholder={['DD-MM-YYYY', 'DD-MM-YYYY']}
            value={list.draft.period}
            onChange={(period) => list.setDraft({ period })}
          />
        </SysFilterItem>
        <SysFilterItem label={bc('progressStatus')}>
          <AppSelect<ProgressFilter>
            aria-label={bc('progressStatus')}
            value={list.draft.progress}
            options={progressOptions}
            onChange={(progress) => list.setDraft({ progress })}
          />
        </SysFilterItem>
        <SysFilterItem label={t('trade.common.document')}>
          <AppSelect<ContractFilter['document']>
            aria-label={t('trade.common.document')}
            value={list.draft.document}
            options={[
              { value: '', label: common('statusFilter.all') },
              ...DOCUMENTS[kind].map((value) => ({ value, label: documentText(value) })),
            ]}
            onChange={(document) => list.setDraft({ document })}
          />
        </SysFilterItem>
        {textFilter('member', t('trade.common.memberCode'))}
        {textFilter('staff', common('detail.staffInCharge'))}
        {textFilter('keyword', t('trade.common.keyword'), bc('keywordPlaceholder'))}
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
            onClick={() => downloadExcel.mutate({ ...search, ...sort })}
          >
            {consulting('downloadExcel')}
          </ActionButton>
        }
      />

      <div className={listStyles.listBody}>
        <SysTable<Row>
          fill
          rowKey="srvcCtrtCd"
          columns={columns}
          dataSource={rows}
          loading={isFetching}
          sort={list.sort}
          onSortChange={list.setSort}
          onRowClick={(row) => setDetailId(row.srvcCtrtCd)}
          locale={{ emptyText: bc('noResults') }}
        />
        <SysPager page={list.page} pageSize={SYS_PAGE_SIZE} total={total} onChange={list.setPage} />
      </div>

      {detailId && !form && (
        <BrokerageContractDetail
          kind={kind}
          id={detailId}
          progress={rows.find((row) => row.srvcCtrtCd === detailId)?.progressLabelCd}
          canWrite={canWrite}
          onClose={() => setDetailId(null)}
          onEdit={(focus) => setForm({ id: detailId, focus })}
        />
      )}
      {/* Closing Edit goes back to what was behind it: the details, or the list. */}
      {form && (
        <BrokerageContractForm
          key={form.id}
          kind={kind}
          id={form.id}
          focus={form.focus}
          canWrite={canWrite}
          onClose={() => setForm(null)}
        />
      )}
      {viewId && <BrokerageListView kind={kind} id={viewId} onClose={() => setViewId(null)} />}
      {request && (
        <BrokerageListApproval kind={kind} row={request} onClose={() => setRequest(null)} />
      )}
    </SysPage>
  );
}
