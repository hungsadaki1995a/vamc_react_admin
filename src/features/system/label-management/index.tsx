import { useMemo, useState } from 'react';
import i18n from '@/lib/i18n';
import { useTranslation } from 'react-i18next';
import { Upload } from 'antd';
import type { TableColumnsType } from 'antd';
import { UploadOutlined } from '@ant-design/icons';
import AppCheckbox from '@/components/inputs/AppCheckbox';
import AppSelect from '@/components/inputs/AppSelect';
import TextInput from '@/components/inputs/TextInput';
import { useNotify } from '@/hooks/use-notify';
import { useMenuPermission } from '@/hooks/use-menu-permission';
import type { LabelKey, LabelListItem, LabelSearch } from '@/api/system/label-management-api';
import { SYS_PAGE_SIZE } from '@/config/sys-constants';
import {
  DateTimeText,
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
import { errorMessage } from '@/utils/system-utils';
import { usePagedList } from '@/hooks/use-paged-list';
import { useSysDialogs } from '@/hooks/use-sys-dialogs';
import LabelModal from './LabelModal';
import LabelTextPanel from './LabelTextPanel';
import { hasTextChanges, labelRowId, sameLabel, storedTexts } from './label-utils';
import {
  useDownloadLabels,
  useLabelDetail,
  useLabelLanguages,
  useLabels,
  useUploadLabelsExcel,
} from './use-labels';
import styles from './label-management.module.scss';

interface LabelFilter {
  /** Type: '' = All, W = Web, A = Admin. */
  sysSeCd: string;
  lblKey: string;
  keyword: string;
  missingOnly: boolean;
}

const INITIAL_FILTER: LabelFilter = {
  sysSeCd: '',
  lblKey: '',
  keyword: '',
  missingOnly: false,
};

const getTypeFilterOptions = () => [
  { value: '', label: i18n.t('common.all') },
  { value: 'W', label: i18n.t('system.web') },
  { value: 'A', label: i18n.t('system.admin') },
];

/** Edit popup target: `null` = closed, `'new'` = register mode. */
type EditTarget = LabelListItem | 'new' | null;

const toSearch = ({ sysSeCd, lblKey, keyword, missingOnly }: LabelFilter): LabelSearch => ({
  sysSeCd,
  lblKey: lblKey.trim(),
  keyword: keyword.trim(),
  missingOnly,
});

const toKey = ({ scrnId, lblSeCd, lblCd }: LabelKey): LabelKey => ({
  scrnId,
  lblSeCd,
  lblCd,
});

/** i18n Label Management - List (VPA09040301, menu A09040300). */
export default function LabelManagement() {
  const { t } = useTranslation();
  const { toast, dialog } = useNotify();
  const { guardDiscard } = useSysDialogs();
  const { canWrite } = useMenuPermission();

  const list = usePagedList<LabelFilter>(INITIAL_FILTER);
  const search = useMemo(() => toSearch(list.applied), [list.applied]);
  const { data, isFetching, refetch } = useLabels(search, list.pageQuery);
  const { data: languages = [] } = useLabelLanguages();

  const [selected, setSelected] = useState<LabelKey | null>(null);
  const [drafts, setDrafts] = useState<Record<string, string>>({});
  const [editTarget, setEditTarget] = useState<EditTarget>(null);
  const { data: detail, isFetching: detailLoading } = useLabelDetail(selected);

  const download = useDownloadLabels();
  const upload = useUploadLabelsExcel();

  const dirty = selected !== null && hasTextChanges(drafts, storedTexts(detail));

  /** C04: runs `action` (dropping unsaved texts) once the user agrees. */
  const guarded = (action: () => void) =>
    guardDiscard(dirty, () => {
      setDrafts({});
      action();
    });

  /** Selects after register / edit / delete; unsaved texts survive a description edit of the same label. */
  const selectLabel = (key: LabelKey | null) => {
    if (sameLabel(selected, key)) return;
    setSelected(key);
    setDrafts({});
  };

  const selectRow = (row: LabelListItem) => {
    if (sameLabel(selected, row)) return;
    guarded(() => setSelected(toKey(row)));
  };

  const openEdit = (row: LabelListItem) => {
    if (sameLabel(selected, row)) setEditTarget(row);
    else
      guarded(() => {
        setSelected(toKey(row));
        setEditTarget(row);
      });
  };

  const uploadExcel = async (file: File) => {
    try {
      const response = await upload.run(file);
      const result = response.data;
      if (result && !result.success) {
        dialog.error({
          content: (
            <div className={styles.uploadErrors}>
              <p>{t('messages.system.label.uploadFailed')}</p>
              <ul>
                {(result.errors ?? []).slice(0, 20).map((e) => (
                  <li key={`${e.row}-${e.col ?? ''}-${e.message}`}>
                    {t('messages.system.label.uploadRow', {
                      row: e.row,
                      header: e.header ? ` (${e.header})` : '',
                      message: e.message,
                    })}
                  </li>
                ))}
              </ul>
              {(result.errors?.length ?? 0) > 20 && (
                <p>
                  {t('messages.system.label.uploadMoreErrors', {
                    count: (result.errors?.length ?? 0) - 20,
                  })}
                </p>
              )}
            </div>
          ),
        });
        return;
      }
      toast.success(
        t('messages.system.label.uploadDone', {
          rows: (result?.totalRows ?? 0).toLocaleString('en-US'),
        }),
      );
    } catch (error) {
      toast.error(errorMessage(error));
    }
  };

  const columns: TableColumnsType<LabelListItem> = [
    {
      title: t('system.type'),
      dataIndex: 'sysSeCd',
      sorter: true,
      width: 68,
      // No Type = shared by both apps or not classified (legacy labels).
      render: (value?: string | null) =>
        value === 'W' ? t('system.web') : value === 'A' ? t('system.admin') : '-',
    },
    {
      title: t('system.scope'),
      dataIndex: 'scopeCd',
      sorter: true,
      width: 76,
      render: (value: string) => (value === 'C' ? t('system.common') : t('system.business')),
    },
    {
      title: t('system.labelKey'),
      dataIndex: 'lblKey',
      sorter: true,
      ellipsis: true,
      render: (value: string, row) => (
        <button
          type="button"
          className={styles.keyLink}
          title={value}
          onClick={(e) => {
            e.stopPropagation();
            openEdit(row);
          }}
        >
          {value}
        </button>
      ),
    },
    {
      title: t('system.description'),
      dataIndex: 'lblExpln',
      width: 100,
      ellipsis: true,
      sorter: true,
    },
    {
      title: t('system.translation'),
      dataIndex: 'missingCnt',
      sorter: true,
      width: 110,
      render: (value: number) =>
        value > 0 ? (
          <span className={styles.missing}>
            {t('system.missing')} {value}
          </span>
        ) : (
          t('system.complete')
        ),
    },
    {
      title: t('common.modifiedDate'),
      dataIndex: 'mdfcnDt',
      sorter: true,
      width: 132,
      render: (value?: string) => <DateTimeText value={value} />,
    },
    {
      title: t('common.modifiedBy'),
      dataIndex: 'mdfcnBy',
      width: 110,
      ellipsis: true,
      sorter: true,
    },
  ];

  const total = data?.totalElements ?? 0;
  const selectedId = selected ? labelRowId(selected) : null;

  return (
    <SysPage fill>
      <SysTitleBar
        title={t('system.i18nLabelManagement')}
        breadcrumb={[
          t('system.systemOperationManagement'),
          t('system.systemManagement'),
          t('system.i18nLabelManagement'),
        ]}
      />
      <SysFilterPanel flat className={styles.filter}>
        <SysFilterItem label={t('system.type')}>
          <AppSelect
            options={getTypeFilterOptions()}
            value={list.draft.sysSeCd}
            onChange={(value) => list.setDraft({ sysSeCd: String(value ?? '') })}
          />
        </SysFilterItem>
        <SysFilterItem label={t('system.labelKey')}>
          <TextInput
            value={list.draft.lblKey}
            maxLength={100}
            allowClear
            onChange={(e) => list.setDraft({ lblKey: e.target.value })}
            onPressEnter={() =>
              guarded(() => {
                if (!list.search()) void refetch();
              })
            }
          />
        </SysFilterItem>
        <SysFilterItem label={t('system.text')}>
          <TextInput
            value={list.draft.keyword}
            maxLength={100}
            allowClear
            onChange={(e) => list.setDraft({ keyword: e.target.value })}
            onPressEnter={() =>
              guarded(() => {
                if (!list.search()) void refetch();
              })
            }
          />
        </SysFilterItem>
        <SysFilterItem label={t('system.translationStatus')}>
          <AppCheckbox
            className={styles.missingCheck}
            checked={list.draft.missingOnly}
            onChange={(e) => list.setDraft({ missingOnly: e.target.checked })}
          >
            {t('system.showMissingTranslationsOnly')}
          </AppCheckbox>
        </SysFilterItem>
      </SysFilterPanel>
      <SysSearchActions
        onReset={() =>
          guarded(() => {
            if (!list.reset()) void refetch();
          })
        }
        onSearch={() =>
          guarded(() => {
            if (!list.search()) void refetch();
          })
        }
        loading={isFetching}
      />

      <SysSplit
        ratio="7fr 4fr"
        left={
          <>
            <SysSectionHeader
              // The design titles the list with the Type filter value ("All | Total n").
              title={
                getTypeFilterOptions().find((o) => o.value === list.applied.sysSeCd)?.label ??
                t('common.all')
              }
              total={total}
              actions={
                <>
                  {canWrite && (
                    <>
                      <Upload
                        accept=".xlsx"
                        showUploadList={false}
                        beforeUpload={(file) => {
                          void uploadExcel(file);
                          return false;
                        }}
                      >
                        <SysButton icon={<UploadOutlined />} loading={upload.isPending}>
                          {t('system.excelUpload')}
                        </SysButton>
                      </Upload>
                    </>
                  )}
                  <SysExcelButton
                    loading={download.isPending}
                    onClick={() => download.mutate(search)}
                    disabled={total === 0}
                  />
                </>
              }
              primaryActions={
                canWrite && (
                  <SysButton look="navy" onClick={() => setEditTarget('new')}>
                    {t('common.new')}
                  </SysButton>
                )
              }
            />
            <div className={styles.listBody}>
              <SysTable<LabelListItem>
                fill
                tableLayout="fixed"
                rowKey={labelRowId}
                columns={columns}
                dataSource={data?.content}
                loading={isFetching && !data}
                onRowClick={selectRow}
                selectedRowKey={selectedId}
                sort={list.sort}
                onSortChange={(sort) => guarded(() => list.setSort(sort))}
              />
              {/* Fixed slot (kept when there is no pager) so the list and Text by Language tables end on one line. */}
              <div className={styles.pagerSlot}>
                <SysPager
                  page={list.page}
                  pageSize={SYS_PAGE_SIZE}
                  total={total}
                  onChange={(page) => guarded(() => list.setPage(page))}
                />
              </div>
            </div>
          </>
        }
        right={
          <LabelTextPanel
            key={selectedId ?? 'none'}
            selected={selected}
            detail={detail}
            loading={detailLoading && !detail}
            languages={languages}
            drafts={drafts}
            onDraftChange={(langCd, text) => setDrafts((prev) => ({ ...prev, [langCd]: text }))}
            onSaved={() => setDrafts({})}
            canWrite={canWrite}
          />
        }
      />

      {editTarget && (
        <LabelModal
          key={editTarget === 'new' ? 'new' : labelRowId(editTarget)}
          label={editTarget === 'new' ? undefined : editTarget}
          canWrite={canWrite}
          onClose={() => setEditTarget(null)}
          onSaved={(key) => {
            setEditTarget(null);
            selectLabel(key);
          }}
          onDeleted={(key) => {
            setEditTarget(null);
            if (sameLabel(selected, key)) selectLabel(null);
          }}
        />
      )}
    </SysPage>
  );
}
