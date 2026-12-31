import { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import AppSelect from '@/components/inputs/AppSelect';
import TextInput from '@/components/inputs/TextInput';
import {
  SysButton,
  SysExcelButton,
  SysFilterItem,
  SysFilterPanel,
  SysPager,
  SysSearchActions,
  SysSectionHeader,
  SysTable,
} from '@/components/common/sys-ui/SysListUi';
import { SYS_CODE_PAGE_SIZE } from '@/config/sys-constants';
import { usePagedList } from '@/hooks/use-paged-list';
import { formatSysDateTime } from '@/utils/system-utils';
import type { CicRow, CicRowSearch, CicSearchType } from '@/api/npl/cic-api';
import { useCodeGroups } from '../_shared/use-code-groups';
import CicRecordDetailModal from './CicRecordDetailModal';
import CicRecordFormModal from './CicRecordFormModal';
import type { CicSheetConfig } from './cic-fields';
import { CIC_CODE_GROUPS, buildColumns } from './cic-utils';
import { useCicRows, useDownloadCicRows } from './use-cic-data';
import styles from './cic-data-management.module.scss';

// Debt / Collateral Asset tab (VPA04010001): CIC source data converted into the Integrated Form sheet, all its
// columns in the same order under their header groups, scrolled sideways (no fixed columns).

/** Register popup target: `null` = closed, `'new'` = register mode, a row = edit mode. */
type FormTarget = CicRow | 'new' | null;

interface CicRecordTabProps {
  config: CicSheetConfig;
  canWrite: boolean;
}

export default function CicRecordTab({ config, canWrite }: CicRecordTabProps) {
  const { t, i18n } = useTranslation();
  const list = usePagedList<CicRowSearch>(
    { searchType: config.searchOptions[0].value, keyword: '' },
    { pageSize: SYS_CODE_PAGE_SIZE },
  );
  const search: CicRowSearch = { ...list.applied, keyword: list.applied.keyword.trim() };
  const { data, isFetching, refetch } = useCicRows(config.sheet, search, list.pageQuery);
  const downloadExcel = useDownloadCicRows(config.sheet);
  const codes = useCodeGroups(CIC_CODE_GROUPS);
  const [detailId, setDetailId] = useState<number | null>(null);
  const [formTarget, setFormTarget] = useState<FormTarget>(null);

  const columns = useMemo(() => buildColumns(config, codes), [config, codes, i18n.language]);
  const searchOptions = config.searchOptions.map((opt) => ({
    value: opt.value,
    label: t(`npl.cic.searchOptions.${opt.value}` as never, { defaultValue: opt.label }) as string,
  }));
  const total = data?.page.totalElements ?? 0;

  const handleSearch = () => {
    if (!list.search()) void refetch();
  };
  const handleReset = () => {
    if (!list.reset()) void refetch();
  };

  return (
    <>
      <SysFilterPanel>
        <SysFilterItem label={t('npl.common.search')} span={2}>
          <div className={styles.searchBy}>
            <AppSelect<CicSearchType>
              className={styles.searchBySelect}
              value={list.draft.searchType}
              options={searchOptions}
              onChange={(searchType) => list.setDraft({ searchType })}
            />
            <TextInput
              className={styles.searchByInput}
              value={list.draft.keyword}
              allowClear
              maxLength={100}
              onChange={(event) => list.setDraft({ keyword: event.target.value })}
              onPressEnter={handleSearch}
            />
          </div>
        </SysFilterItem>
      </SysFilterPanel>
      <SysSearchActions onReset={handleReset} onSearch={handleSearch} loading={isFetching} />
      <SysSectionHeader
        total={total}
        totalNote={
          data?.lastAppliedDt
            ? t('npl.cic.lastApplied', { date: formatSysDateTime(data.lastAppliedDt) })
            : undefined
        }
        actions={
          <SysExcelButton
            onClick={() => downloadExcel.mutate({ ...search, ...list.sort })}
            loading={downloadExcel.isPending}
            disabled={total === 0}
          />
        }
        primaryActions={
          canWrite && (
            <SysButton look="navy" onClick={() => setFormTarget('new')}>
              {t('npl.common.new')}
            </SysButton>
          )
        }
      />
      <div className={styles.listBody}>
        <SysTable<CicRow>
          fill
          className={styles.sheetTable}
          rowKey={config.idField}
          columns={columns}
          dataSource={data?.page.content ?? []}
          loading={isFetching}
          sort={list.sort}
          onSortChange={list.setSort}
          onRowClick={(row) => setDetailId(Number(row[config.idField]))}
        />
        <SysPager
          page={list.page}
          pageSize={SYS_CODE_PAGE_SIZE}
          total={total}
          onChange={list.setPage}
        />
      </div>

      {detailId !== null && (
        <CicRecordDetailModal
          config={config}
          id={detailId}
          canWrite={canWrite}
          onEdit={setFormTarget}
          onClose={() => setDetailId(null)}
        />
      )}
      {/* Over the detail popup, which stays open and reloads after an edit. */}
      {formTarget && (
        <CicRecordFormModal
          config={config}
          row={formTarget === 'new' ? undefined : formTarget}
          onClose={() => setFormTarget(null)}
        />
      )}
    </>
  );
}
