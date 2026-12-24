import { useMemo, useState } from 'react';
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
import { formatSysDateTime } from '@/utils/system-utils';
import CicRecordDetailModal from './CicRecordDetailModal';
import CicRecordFormModal from './CicRecordFormModal';
import type { CicRecord, CicSheetConfig } from './cic-fields';
import { buildColumns, downloadRecords, matchesSearch } from './cic-utils';
import type { CicSearch } from './cic-utils';
import styles from './cic-data-management.module.scss';

// Debt / Collateral Asset tab (VPA04010001): CIC source data converted into the Integrated Form sheet, all its
// columns in the same order under their header groups, scrolled sideways (no fixed columns).

/** Register popup target: `null` = closed, `'new'` = register mode, a record = edit mode. */
type FormTarget = CicRecord | 'new' | null;

interface CicRecordTabProps {
  config: CicSheetConfig;
  records: CicRecord[];
  onChange: (records: CicRecord[]) => void;
  /** Latest applied batch (ISO), shown after the total. */
  lastAppliedAt?: string;
  canWrite: boolean;
}

export default function CicRecordTab({
  config,
  records,
  onChange,
  lastAppliedAt,
  canWrite,
}: CicRecordTabProps) {
  const initialSearch: CicSearch = { by: config.searchOptions[0].value, keyword: '' };
  const [draft, setDraft] = useState<CicSearch>(initialSearch);
  const [applied, setApplied] = useState<CicSearch>(initialSearch);
  const [page, setPage] = useState(1);
  const [detailId, setDetailId] = useState<string | null>(null);
  const [formTarget, setFormTarget] = useState<FormTarget>(null);
  const [downloading, setDownloading] = useState(false);

  const columns = useMemo(() => buildColumns(config), [config]);
  const rows = useMemo(
    () => records.filter((record) => matchesSearch(record, applied)),
    [records, applied],
  );
  const pageRows = rows.slice((page - 1) * SYS_CODE_PAGE_SIZE, page * SYS_CODE_PAGE_SIZE);
  const detail = detailId ? records.find((record) => record.id === detailId) : undefined;

  const search = (next: CicSearch) => {
    setApplied(next);
    setPage(1);
  };

  const handleReset = () => {
    setDraft(initialSearch);
    search(initialSearch);
  };

  const handleDownload = async () => {
    setDownloading(true);
    try {
      await downloadRecords(config, rows);
    } finally {
      setDownloading(false);
    }
  };

  /** Register (new or C01 overwrite of the same key) / edit; the edited record stays open in the detail popup. */
  const handleSaved = (saved: CicRecord) => {
    const exists = records.some((record) => record.id === saved.id);
    onChange(
      exists
        ? records.map((record) => (record.id === saved.id ? saved : record))
        : [...records, saved],
    );
    setFormTarget(null);
  };

  return (
    <>
      <SysFilterPanel>
        <SysFilterItem label="Search" span={2}>
          <div className={styles.searchBy}>
            <AppSelect<string>
              className={styles.searchBySelect}
              value={draft.by}
              options={config.searchOptions}
              onChange={(by) => setDraft((current) => ({ ...current, by }))}
            />
            <TextInput
              className={styles.searchByInput}
              value={draft.keyword}
              allowClear
              maxLength={100}
              onChange={(event) =>
                setDraft((current) => ({ ...current, keyword: event.target.value }))
              }
              onPressEnter={() => search(draft)}
            />
          </div>
        </SysFilterItem>
      </SysFilterPanel>
      <SysSearchActions onReset={handleReset} onSearch={() => search(draft)} />
      <SysSectionHeader
        total={rows.length}
        totalNote={lastAppliedAt ? `, Last applied ${formatSysDateTime(lastAppliedAt)}` : undefined}
        actions={
          <SysExcelButton
            onClick={() => void handleDownload()}
            loading={downloading}
            disabled={rows.length === 0}
          />
        }
        primaryActions={
          canWrite && (
            <SysButton look="navy" onClick={() => setFormTarget('new')}>
              New
            </SysButton>
          )
        }
      />
      <div className={styles.listBody}>
        <SysTable<CicRecord>
          fill
          className={styles.sheetTable}
          rowKey="id"
          columns={columns}
          dataSource={pageRows}
          onRowClick={(record) => setDetailId(record.id)}
        />
        <SysPager
          page={page}
          pageSize={SYS_CODE_PAGE_SIZE}
          total={rows.length}
          onChange={setPage}
        />
      </div>

      {detail && (
        <CicRecordDetailModal
          config={config}
          record={detail}
          canWrite={canWrite}
          onEdit={() => setFormTarget(detail)}
          onClose={() => setDetailId(null)}
        />
      )}
      {formTarget && (
        <CicRecordFormModal
          key={formTarget === 'new' ? 'new' : formTarget.id}
          config={config}
          record={formTarget === 'new' ? undefined : formTarget}
          records={records}
          onSaved={handleSaved}
          onClose={() => setFormTarget(null)}
        />
      )}
    </>
  );
}
