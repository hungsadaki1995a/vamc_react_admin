import { useMemo, useState } from 'react';
import i18n from '@/lib/i18n';
import { useTranslation } from 'react-i18next';
import type { TableColumnsType } from 'antd';
import { AppRangePicker } from '@/components/inputs/AppDatePicker';
import AppSelect from '@/components/inputs/AppSelect';
import TextInput from '@/components/inputs/TextInput';
import dayjs from 'dayjs';
import type { Dayjs } from 'dayjs';
import customParseFormat from 'dayjs/plugin/customParseFormat';
import { useNotify } from '@/hooks/use-notify';
import { useMenuPermission } from '@/hooks/use-menu-permission';
import { useCommonCodes } from '@/hooks/use-common-codes';
import type { LegalOptions, Post, PostSearch, YesNo } from '@/api/contents/post-api';
import {
  DateTimeText,
  StatusBadge,
  SysButton,
  SysExcelButton,
  SysFilterItem,
  SysFilterPanel,
  SysPage,
  SysPager,
  SysSearchActions,
  SysSectionHeader,
  SysTable,
  SysTitleBar,
} from '@/components/common/sys-ui/SysListUi';
import { ALL, API_DATE_DMY, SYS_DATE_FORMAT } from '@/config/sys-constants';
import { errorMessage } from '@/utils/system-utils';
import { useSysDialogs } from '@/hooks/use-sys-dialogs';
import type { SortState } from '@/hooks/use-paged-list';
import { isSameQuery } from '@/utils/query-utils';
import type { BoardConfig, CategoryOption } from './board-config';
import PostModal from './PostModal';
import { useDownloadPostExcel, useLegalOptions, usePosts } from './use-posts';
import styles from './post.module.scss';

dayjs.extend(customParseFormat);

// List screen of a content board (v0.8 VPA07010001 – VPA07080001):
// title bar · filter panel · [Reset][Search] · "Search Results | Total n" [Excel Download][New]
// · table (row click opens the edit popup) · pager.

/** Title column width below which the list scrolls sideways. */
const TITLE_MIN_WIDTH = 220;

/** Design: 16 rows per page. */
const PAGE_SIZE = 16;

type DateRange = [Dayjs | null, Dayjs | null] | null;
type PostRow = Post;

interface FilterState {
  published: YesNo | '';
  /** "Notice Type": Y = Notice (pinned), N = General. */
  pinned: YesNo | '';
  category: string;
  period: DateRange;
  keyword: string;
  // Legal documents
  lawGroup: string;
  lawField: string;
  issuePeriod: DateRange;
}

const EMPTY_FILTER: FilterState = {
  published: ALL,
  pinned: ALL,
  category: ALL,
  period: null,
  keyword: '',
  lawGroup: ALL,
  lawField: ALL,
  issuePeriod: null,
};

const getPublishFilterOptions = () => [
  { value: ALL, label: i18n.t('common.all') },
  { value: 'Y', label: i18n.t('content.published') },
  { value: 'N', label: i18n.t('content.unpublished') },
];

const getNoticeTypeOptions = () => [
  { value: ALL, label: i18n.t('common.all') },
  { value: 'Y', label: i18n.t('content.notice') },
  { value: 'N', label: i18n.t('content.general') },
];

const withAll = (options: CategoryOption[]) => [
  { value: ALL, label: i18n.t('common.all') },
  ...options,
];
const halfRange = (range: DateRange) => !!range && !range[0] !== !range[1];
const text = (value?: string | null) => value || '-';

export default function PostBoard({ config }: { config: BoardConfig }) {
  const { t } = useTranslation();
  const { toast } = useNotify();
  const dialogs = useSysDialogs();
  const { canWrite } = useMenuPermission();
  const { category } = config;
  const tagOptions = config.tag?.options?.map(({ value, label }) => ({ value, label: t(label) }));

  // ── Category options ──────────────────────────────────────────────────────
  const codeOptions = useCommonCodes(category.kind === 'codes' ? category.groupCd : null);
  const { data: legalOptions } = useLegalOptions(!!config.legal);
  const categoryOptions = useMemo<CategoryOption[]>(() => {
    if (config.legal)
      return (legalOptions?.docTypes ?? []).map((o) => ({ value: o.code, label: o.name }));
    if (category.kind === 'codes') return codeOptions;
    if (category.kind === 'options')
      return category.options.map((o) => ({ ...o, label: t(o.label) }));
    return [];
  }, [config.legal, legalOptions, category, codeOptions, t]);
  const categoryLabel = config.legal
    ? t('content.documentType')
    : category.kind === 'codes' || category.kind === 'options'
      ? t(category.label)
      : '';
  const hasCategoryFilter =
    category.kind === 'codes' || category.kind === 'options' || !!config.legal;
  const showPin = !!config.pin && !config.hidePin;

  // A menu that covers only some sections of a board (Leadership, Service Guide) has no
  // "All": the API filters by a single category, so one section is always selected.
  const sectionOnly = category.kind === 'options';
  const defaultCategory = sectionOnly ? category.options[0].value : ALL;

  const scopedCategory = (picked: string): string | undefined => {
    if (category.kind === 'fixed') return category.value;
    return picked || defaultCategory || undefined;
  };
  const initialFilter: FilterState = { ...EMPTY_FILTER, category: defaultCategory };

  // ── Filter / paging ───────────────────────────────────────────────────────
  const [filter, setFilter] = useState<FilterState>(initialFilter);
  const [applied, setApplied] = useState<PostSearch>({ category: scopedCategory('') });
  const [filtered, setFiltered] = useState(false);
  const [page, setPage] = useState(1);
  /** Header sort (sorter arrows); starts on the board's default (News: Created Date, newest first). */
  const [sort, setSort] = useState<SortState | undefined>(config.defaultSort);
  /** undefined = closed, null = register, string = edit that post. */
  const [modalPstNo, setModalPstNo] = useState<string | null | undefined>(undefined);

  const query = useMemo<PostSearch>(() => ({ ...applied, ...sort }), [applied, sort]);
  const { data, isFetching, refetch } = usePosts(config, query, page, PAGE_SIZE);
  const downloadExcel = useDownloadPostExcel(config);
  const rows = (data?.content ?? []) as PostRow[];
  const total = data?.totalElements ?? 0;

  const setDraft = (values: Partial<FilterState>) => setFilter((f) => ({ ...f, ...values }));

  const handleSearch = () => {
    // E02: a period needs both its start and end date.
    if (halfRange(filter.period) || halfRange(filter.issuePeriod)) {
      dialogs.alert(t('messages.content.post.periodBoth'));
      return;
    }
    const search: PostSearch = {
      published: filter.published || undefined,
      pinned: config.pinnedFilter ? filter.pinned || undefined : undefined,
      category: scopedCategory(filter.category),
      fromDate: filter.period?.[0]?.format(API_DATE_DMY),
      toDate: filter.period?.[1]?.format(API_DATE_DMY),
      keyword: filter.keyword.trim() || undefined,
      lawGroup: filter.lawGroup || undefined,
      lawField: filter.lawField || undefined,
      issueFromDate: filter.issuePeriod?.[0]?.format(API_DATE_DMY),
      issueToDate: filter.issuePeriod?.[1]?.format(API_DATE_DMY),
    };
    // Same query on page 1 keeps the key, so reload it explicitly (the button always searches).
    if (page === 1 && isSameQuery(search, applied)) void refetch();
    setApplied(search);
    setFiltered(
      Object.entries(search).some(
        ([key, value]) =>
          value !== undefined && !(key === 'category' && value === scopedCategory('')),
      ),
    );
    setPage(1);
  };

  const handleReset = () => {
    const next: PostSearch = { category: scopedCategory('') };
    if (page === 1 && sort === config.defaultSort && isSameQuery(next, applied)) void refetch();
    setFilter(initialFilter);
    setApplied(next);
    setFiltered(false);
    setSort(config.defaultSort);
    setPage(1);
  };

  const handleSort = (next?: SortState) => {
    setSort(next);
    setPage(1);
  };

  const handleExcel = () =>
    downloadExcel.mutate(query, { onError: (e) => toast.error(errorMessage(e)) });

  // ── Grid ──────────────────────────────────────────────────────────────────
  const categoryName = (row: Post) =>
    categoryOptions.find((o) => o.value === row.category)?.label ??
    row.categoryNm ??
    row.category ??
    '-';

  // Every column with a sort arrow in the design is server-sorted: `key` = backend sortBy whitelist.
  type Column = TableColumnsType<PostRow>[number];
  const idColumn: Column = {
    title: 'ID',
    key: 'postSn',
    sorter: true,
    width: 64,
    align: 'center',
    // Legal documents open only from the ID (the row itself is not clickable); the other boards open on row click.
    render: (_v, row) =>
      config.legal ? (
        <button
          type="button"
          className={`${styles.idLink} ${styles.idButton}`}
          onClick={() => setModalPstNo(row.pstNo)}
        >
          {row.postSn ?? row.pstNo}
        </button>
      ) : (
        <span className={styles.idLink}>{row.postSn ?? row.pstNo}</span>
      ),
  };
  const statusColumn: Column = {
    title: t('content.publishStatus'),
    key: 'published',
    dataIndex: 'published',
    sorter: true,
    width: 124,
    align: 'center',
    render: (value: string) =>
      value === 'Y' ? (
        <StatusBadge tone="blue">{t('content.published')}</StatusBadge>
      ) : (
        <StatusBadge>{t('content.unpublished')}</StatusBadge>
      ),
  };
  const pinColumn: Column = {
    title: t('content.pinToTop'),
    key: 'pinned',
    dataIndex: 'pinned',
    sorter: true,
    width: 96,
    align: 'center',
    render: (value?: string) => (value === 'Y' ? 'Y' : 'N'),
  };
  const docNumberColumn: Column = {
    title: t(config.tag?.label ?? 'content.documentNo'),
    key: 'docNumber',
    dataIndex: 'tag',
    sorter: true,
    width: 124,
    align: 'center',
    ellipsis: true,
    render: text,
  };
  const titleColumn: Column = {
    title: t(config.titleLabel ?? 'common.title'),
    key: 'title',
    dataIndex: 'title',
    sorter: true,
    width: TITLE_MIN_WIDTH,
    ellipsis: true,
    render: text,
  };
  const englishColumn: Column = {
    title: t('content.english'),
    key: 'hasEnglish',
    dataIndex: 'hasEnglish',
    sorter: true,
    width: 80,
    align: 'center',
    render: (value?: string) => (value === 'Y' ? 'Y' : '-'),
  };
  const attachmentsColumn: Column = {
    title: t('content.attachments'),
    key: 'attachmentCount',
    dataIndex: 'attachmentCount',
    sorter: true,
    width: 124,
    align: 'center',
    render: (value?: number) => value ?? 0,
  };
  const crtDtColumn: Column = {
    title: t('content.createdDate'),
    key: 'crtDt',
    dataIndex: 'crtDt',
    sorter: true,
    width: 136,
    align: 'center',
    render: (v?: string) => <DateTimeText value={v} />,
  };
  const crtByColumn: Column = {
    title: t('content.createdBy'),
    key: 'crtBy',
    sorter: true,
    width: 110,
    ellipsis: true,
    render: (_v, row) => text(row.crtBy),
  };
  const modifiedColumns: TableColumnsType<PostRow> = [
    {
      title: t('common.modifiedDate'),
      key: 'mdfcnDt',
      dataIndex: 'mdfcnDt',
      sorter: true,
      width: 136,
      align: 'center',
      render: (v?: string) => <DateTimeText value={v} />,
    },
    {
      title: t('common.modifiedBy'),
      key: 'mdfcnBy',
      sorter: true,
      width: 110,
      ellipsis: true,
      render: (_v, row) => text(row.mdfcnBy),
    },
  ];
  const viewsColumn: Column = {
    title: t('content.views'),
    key: 'viewCount',
    dataIndex: 'viewCount',
    sorter: true,
    width: 76,
    align: 'center',
    render: (value?: number) => value ?? 0,
  };
  const docFirst = config.tag?.requestKey === 'docNumber' && !!config.tag.first;
  const docAfterTitle = config.tag?.requestKey === 'docNumber' && !config.tag.first;

  const columns: TableColumnsType<PostRow> = config.legal
    ? [
        idColumn,
        statusColumn,
        {
          title: t('content.documentType'),
          key: 'category',
          sorter: true,
          width: 140,
          ellipsis: true,
          render: (_v, row) => categoryName(row),
        },
        {
          title: t('content.numberSymbol'),
          key: 'docNumber',
          dataIndex: 'docNumber',
          sorter: true,
          width: 140,
          ellipsis: true,
          render: text,
        },
        {
          title: t('content.documentName'),
          key: 'title',
          dataIndex: 'title',
          sorter: true,
          width: 260,
          ellipsis: true,
          render: text,
        },
        {
          title: t('content.group'),
          key: 'lawGroup',
          dataIndex: 'lawGroupNm',
          sorter: true,
          width: 130,
          ellipsis: true,
          render: text,
        },
        {
          title: t('content.field'),
          key: 'lawField',
          dataIndex: 'lawFieldNm',
          sorter: true,
          width: 140,
          ellipsis: true,
          render: text,
        },
        {
          title: t('content.issuingAgency'),
          key: 'issuingAuthority',
          dataIndex: 'issuingAuthorityNm',
          sorter: true,
          width: 150,
          ellipsis: true,
          render: text,
        },
        {
          title: t('content.issueDate'),
          key: 'issueDate',
          dataIndex: 'issueDate',
          sorter: true,
          width: 116,
          align: 'center',
          render: (v?: string) => (v ? dayjs(v, 'DDMMYYYY').format(SYS_DATE_FORMAT) : '-'),
        },
        attachmentsColumn,
        crtByColumn,
        ...modifiedColumns,
        viewsColumn,
      ]
    : [
        idColumn,
        statusColumn,
        ...(showPin ? [pinColumn] : []),
        // Boards without a design for these (Leadership, Service Guide…) keep their category / tag column.
        ...(hasCategoryFilter && !showPin
          ? ([
              {
                title: categoryLabel,
                key: 'category',
                width: 160,
                ellipsis: true,
                render: (_v, row) => categoryName(row),
              },
            ] as TableColumnsType<PostRow>)
          : []),
        ...(config.tag && config.tag.requestKey !== 'docNumber'
          ? ([
              {
                title: t(config.tag.label),
                dataIndex: 'tag',
                width: 150,
                ellipsis: true,
                render: (value?: string) =>
                  tagOptions?.find((option) => option.value === value)?.label ?? text(value),
              },
            ] as TableColumnsType<PostRow>)
          : []),
        // Design order: Notice [Document No. | Title | English]; NPL [Title | English | Document No.].
        ...(docFirst ? [docNumberColumn] : []),
        titleColumn,
        ...(config.englishColumn ? [englishColumn] : []),
        ...(docAfterTitle ? [docNumberColumn] : []),
        attachmentsColumn,
        crtDtColumn,
        crtByColumn,
        ...modifiedColumns,
        viewsColumn,
      ];

  const tableWidth = columns.reduce(
    (sum, column) => sum + (typeof column.width === 'number' ? column.width : 0),
    0,
  );

  const legalSelect = (
    label: string,
    key: 'lawGroup' | 'lawField',
    options: LegalOptions['groups'] | undefined,
  ) => (
    <SysFilterItem label={label}>
      <AppSelect
        value={filter[key]}
        onChange={(value) => setDraft({ [key]: String(value ?? '') })}
        options={withAll((options ?? []).map((o) => ({ value: o.code, label: o.name })))}
      />
    </SysFilterItem>
  );

  // The flat panel shrinks both dates into one column; elsewhere they need two.
  const periodSpan = config.flatFilter ? 1 : 2;
  const rangePicker = (value: DateRange, onChange: (range: DateRange) => void) => (
    <AppRangePicker
      className={
        config.flatFilter ? `${styles.rangePicker} ${styles.rangePickerFlat}` : styles.rangePicker
      }
      format={SYS_DATE_FORMAT}
      placeholder={['DD-MM-YYYY', 'DD-MM-YYYY']}
      allowEmpty={[true, true]}
      inputReadOnly={config.id === 'notice'}
      value={value}
      onChange={(dates) => onChange(dates as DateRange)}
    />
  );

  return (
    <SysPage>
      <SysTitleBar
        breadcrumb={[
          t(config.rootMenu ?? 'content.contentManagement'),
          ...(config.parents ?? []).map((parent) => t(parent)),
          t(config.title),
        ]}
        title={t(config.title)}
      />

      <SysFilterPanel flat={config.flatFilter}>
        <SysFilterItem label={t('content.publishStatus')}>
          <AppSelect
            value={filter.published}
            options={getPublishFilterOptions()}
            onChange={(value) => setDraft({ published: String(value ?? '') as YesNo | '' })}
          />
        </SysFilterItem>
        {config.pinnedFilter && (
          <SysFilterItem label={t('content.noticeType')}>
            <AppSelect
              value={filter.pinned}
              options={getNoticeTypeOptions()}
              onChange={(value) => setDraft({ pinned: String(value ?? '') as YesNo | '' })}
            />
          </SysFilterItem>
        )}
        {hasCategoryFilter && (
          <SysFilterItem label={categoryLabel}>
            <AppSelect
              value={filter.category}
              onChange={(value) => setDraft({ category: String(value ?? '') })}
              options={sectionOnly ? categoryOptions : withAll(categoryOptions)}
            />
          </SysFilterItem>
        )}
        {config.legal && legalSelect(t('content.group'), 'lawGroup', legalOptions?.groups)}
        {config.legal && legalSelect(t('content.field'), 'lawField', legalOptions?.fields)}
        {config.legal ? (
          <SysFilterItem label={t('content.issueDate')} span={periodSpan}>
            {rangePicker(filter.issuePeriod, (issuePeriod) => setDraft({ issuePeriod }))}
          </SysFilterItem>
        ) : (
          <SysFilterItem label={t('content.creationPeriod')} span={periodSpan}>
            {rangePicker(filter.period, (period) => setDraft({ period }))}
          </SysFilterItem>
        )}
        <SysFilterItem
          label={t(config.titleLabel ?? (config.legal ? 'content.keyword' : 'common.title'))}
        >
          <TextInput
            placeholder={config.legal ? t('content.enterNumberSymbolOrDocumentName') : undefined}
            value={filter.keyword}
            onChange={(e) => setDraft({ keyword: e.target.value })}
            onPressEnter={handleSearch}
            allowClear
          />
        </SysFilterItem>
      </SysFilterPanel>
      <SysSearchActions onReset={handleReset} onSearch={handleSearch} loading={isFetching} />

      <SysSectionHeader
        total={total}
        actions={
          config.excel ? (
            <SysExcelButton
              onClick={handleExcel}
              loading={downloadExcel.isPending}
              disabled={total === 0}
            />
          ) : undefined
        }
        primaryActions={
          canWrite ? (
            <SysButton look="navy" onClick={() => setModalPstNo(null)}>
              {t('common.new')}
            </SysButton>
          ) : undefined
        }
      />

      <SysTable<PostRow>
        rowKey="pstNo"
        className={styles.listTable}
        fill
        tableLayout="fixed"
        // Legal documents scroll sideways like the design; the other boards scroll only when the frame is
        // narrower than their columns (the title keeps TITLE_MIN_WIDTH and takes the rest of a wider frame).
        scroll={{ x: config.legal ? 1900 : tableWidth }}
        columns={columns}
        sort={sort}
        onSortChange={handleSort}
        dataSource={rows}
        loading={isFetching}
        locale={{
          emptyText: filtered
            ? t('messages.content.post.noResults')
            : t('messages.content.post.noPosts'),
        }}
        onRowClick={config.legal ? undefined : (row) => setModalPstNo(row.pstNo)}
      />

      <SysPager page={page} pageSize={PAGE_SIZE} total={total} onChange={setPage} />

      {modalPstNo !== undefined && (
        <PostModal
          key={modalPstNo ?? 'new'}
          config={config}
          pstNo={modalPstNo}
          canWrite={canWrite}
          initialCategory={config.person ? applied.category : undefined}
          categoryOptions={categoryOptions}
          categoryLabel={categoryLabel}
          legalOptions={legalOptions}
          onClose={() => setModalPstNo(undefined)}
        />
      )}
    </SysPage>
  );
}
