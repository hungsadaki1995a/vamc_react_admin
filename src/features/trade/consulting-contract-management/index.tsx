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
import AppSwitch from '@/components/inputs/AppSwitch';
import TextInput from '@/components/inputs/TextInput';
import { report as reportIcon } from '@/assets/images';
import { SYS_PAGE_SIZE } from '@/config/sys-constants';
import { useDetailHandoff } from '@/hooks/use-detail-handoff';
import { useHomeFilterHandoff } from '@/hooks/use-home-filter-handoff';
import { useMenuPermission } from '@/hooks/use-menu-permission';
import { useNotify } from '@/hooks/use-notify';
import { usePagedList } from '@/hooks/use-paged-list';
import type { ConsultingContractRow as Row } from '@/api/trade/consulting-contract-api';
import { useApprovalTargetHandoff } from '@/features/approval/_shared/approval-navigation';
import { errorMessage } from '@/utils/system-utils';
import { common, consulting, moneyText } from '../_shared/application-display';
import { isInvalidPeriod } from '../_shared/application-filters';
import {
  CONTRACT_DEFAULT_SORT,
  bc,
  documentState,
  toContractSort,
} from '../_shared/brokerage-contract-display';
import {
  useAdditionalConsultingSetting,
  useSetAdditionalConsultingSetting,
} from '../_shared/use-trade-contracts';
import {
  DOCUMENTS,
  PROGRESS,
  PROGRESS_CODES,
  actionText,
  cc,
  createFilter,
  documentText,
  progressText,
  reportDeadline,
  toSearch,
  typeText,
} from './consulting-contract-display';
import type { ContractFilter, ProgressFilter } from './consulting-contract-display';
import ConsultingContractDetail from './ConsultingContractDetail';
import ConsultingContractForm from './ConsultingContractForm';
import type { ConsultingFocus } from './ConsultingContractForm';
import ConsultingListApproval from './ConsultingListApproval';
import ConsultingListView from './ConsultingListView';
import {
  useConsultingContracts,
  useDownloadConsultingContractsExcel,
} from './use-consulting-contracts';
import listStyles from '../_shared/application-list.module.scss';
import styles from '../_shared/brokerage-contract.module.scss';

// Consulting Contract Management — VPA05020301 (menu A05020300, Figma 5029:184347 / 5029:184823, policies
// 5029:185245). Route: /contract/consulting-contract.

/** Block of Edit the list action button lands on. */
const ACTION_FOCUS: Record<string, ConsultingFocus> = {
  DRAFT: 'draft',
  UPLOAD_EXECUTED_COPY: 'final',
  ADVANCE_PAID: 'advance',
  PAID: 'fee',
  ACCEPT_CONSULTATION: 'additional',
  TERMINATION_CONFIRMATION: 'termination',
};

export default function ConsultingContractManagement() {
  const { t } = useTranslation();
  const { toast } = useNotify();
  const { canWrite } = useMenuPermission();
  const title = t('trade.titles.consultingContract');

  const list = usePagedList<ContractFilter>(createFilter, {
    pageSize: SYS_PAGE_SIZE,
    defaultSort: CONTRACT_DEFAULT_SORT,
  });
  const [taskCd, setTaskCd] = useState<string | undefined>(undefined);
  useHomeFilterHandoff((params) => {
    setTaskCd(typeof params.taskCd === 'string' ? params.taskCd : undefined);
    // The Home count has no period or progress limit.
    list.search({ ...createFilter(), period: null, progress: 'ALL' });
  });
  const search = { ...toSearch(list.applied), ...(taskCd ? { taskCd } : {}) };
  const sort = toContractSort(list.sort);
  const { data, isFetching, refetch } = useConsultingContracts(search, {
    page: list.page,
    size: SYS_PAGE_SIZE,
    ...sort,
  });
  const downloadExcel = useDownloadConsultingContractsExcel();
  const { data: followUpEnabled } = useAdditionalConsultingSetting(true);
  const setFollowUp = useSetAdditionalConsultingSetting();

  const [detailId, setDetailId] = useState<string | null>(null);
  const [form, setForm] = useState<{ id: string; focus?: ConsultingFocus } | null>(null);
  const [viewId, setViewId] = useState<string | null>(null);
  const [request, setRequest] = useState<Row | null>(null);

  const openDetail = (id: string) => {
    setForm(null);
    setDetailId(id);
  };
  // Opened from the application details (contract number) or from Approval Management.
  useDetailHandoff(openDetail);
  useApprovalTargetHandoff((item) => {
    if (item.srvcCtrtCd && (!item.tradeKind || item.tradeKind.toLowerCase() === 'consulting'))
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
    const focus = ACTION_FOCUS[row.actionCd!];
    if (focus) setForm({ id: row.srvcCtrtCd, focus });
    else setDetailId(row.srvcCtrtCd);
  };

  const column = (
    columnTitle: string,
    key: string,
    width: number,
    render: (row: Row) => React.ReactNode,
    align: 'left' | 'center' | 'right' = 'center',
    sorter = true,
  ) => ({
    title: columnTitle,
    key,
    width,
    align,
    sorter,
    render: (_: unknown, row: Row) => render(row),
  });

  const deadline = (row: Row) => {
    const { date, badge } = reportDeadline(row);
    if (!badge) return date;
    return (
      <span className={styles.inline}>
        {date}
        <StatusBadge color={badge.color}>{badge.text}</StatusBadge>
      </span>
    );
  };

  const columns: TableColumnsType<Row> = [
    {
      title: t('trade.common.progress'),
      children: [
        column(bc('progressStatus'), 'progressLabelCd', 200, (row) => {
          const code = row.progressLabelCd;
          return code ? (
            <StatusBadge color={PROGRESS[code][1]} variant="filled">
              {progressText(code)}
            </StatusBadge>
          ) : (
            '-'
          );
        }),
        column(t('trade.common.document'), 'documentCd', 200, (row) =>
          documentText(row.documentCd),
        ),
        column(t('trade.common.documentStatus'), 'documentStatusCd', 170, (row) => {
          const state = documentState(row.documentStatusCd);
          return state ? <StatusBadge color={state.color}>{state.text}</StatusBadge> : '-';
        }),
        column(t('trade.common.action'), 'actionCd', 190, (row) => {
          // The server sends an action to the staff in charge only.
          const label = canWrite ? actionText(row.actionCd) : null;
          if (!label) return '-';
          return (
            <ActionButton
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
    column(
      bc('contract'),
      'contract',
      100,
      (row) =>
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
      'center',
      false,
    ),
    column(cc('consultingType'), 'cnsltTyCd', 160, typeText, 'center', false),
    column(bc('counterparty'), 'mbrNm', 180, (row) => row.mbrNm || '-', 'left'),
    column(t('trade.common.memberCode'), 'mbrNo', 140, (row) => row.mbrNo || '-', 'center', false),
    column(
      t('trade.common.companyAffiliation'),
      'companyNm',
      260,
      (row) => row.companyNm || '-',
      'left',
    ),
    column(t('trade.common.nplLotCode'), 'bndCd', 200, (row) => row.bndLotCd || row.bndCd || '-'),
    column(
      cc('contractAmount'),
      'feeAmt',
      190,
      (row) => moneyText(row.feeAmt, row.crncCd),
      'right',
      false,
    ),
    column(common('detail.staffInCharge'), 'tkcgEmpNm', 160, (row) => row.tkcgEmpNm || '-'),
    column(cc('reportDeadline'), 'reportDeadlineDmy', 200, deadline),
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
              ...DOCUMENTS.map((value) => ({ value, label: documentText(value) })),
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
          <span className={styles.inline}>
            <AppSwitch
              aria-label={t('trade.contract.board.followUp')}
              checked={!!followUpEnabled}
              disabled={!canWrite}
              loading={setFollowUp.isPending}
              onChange={(value) =>
                setFollowUp
                  .mutateAsync(value)
                  .catch((error: unknown) => toast.error(errorMessage(error)))
              }
            />
            <span>{t('trade.contract.board.followUp')}</span>
            <ActionButton
              action="excelDownload"
              loading={downloadExcel.isPending}
              disabled={total === 0}
              onClick={() => downloadExcel.mutate({ ...search, ...sort })}
            >
              {consulting('downloadExcel')}
            </ActionButton>
          </span>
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
        <ConsultingContractDetail
          id={detailId}
          canWrite={canWrite}
          onClose={() => setDetailId(null)}
          onEdit={() => setForm({ id: detailId })}
        />
      )}
      {/* [Cancel] and [Save] of Edit both go back to the details. */}
      {form && (
        <ConsultingContractForm
          key={form.id}
          id={form.id}
          focus={form.focus}
          canWrite={canWrite}
          onClose={() => openDetail(form.id)}
        />
      )}
      {viewId && <ConsultingListView id={viewId} onClose={() => setViewId(null)} />}
      {request && <ConsultingListApproval row={request} onClose={() => setRequest(null)} />}
    </SysPage>
  );
}
