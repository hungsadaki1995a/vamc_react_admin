import { useMemo, useState } from 'react';
import type { TableColumnsType } from 'antd';
import ActionButton from '@/components/common/actions/ActionButton';
import Pagination from '@/components/common/pagination/Pagination';
import Popup from '@/components/common/popup/Popup';
import DataTable from '@/components/common/table/DataTable';
import AppRadio from '@/components/inputs/AppRadio';
import AppSelect from '@/components/inputs/AppSelect';
import TextInput from '@/components/inputs/TextInput';
import styles from './staff-search-modal.module.scss';

// Staff Search popup (VPA020500P01, Figma 1:6089) — single-select picker for Staff in Charge and Approver.

export interface StaffOption {
  empNo: string;
  empNm: string;
  deptNm?: string;
  roleNm?: string;
  jbpsNm?: string;
}

export interface StaffSearchModalProps {
  open: boolean;
  title?: string;
  candidates: StaffOption[];
  loading?: boolean;
  selectedEmpNo?: string;
  onSelect: (staff: StaffOption) => void;
  onClose: () => void;
}

interface StaffFilter {
  empNo: string;
  empNm: string;
  department: string;
}

const PAGE_SIZE = 10;
const INITIAL_FILTER: StaffFilter = { empNo: '', empNm: '', department: 'ALL' };

const departmentOf = (row: StaffOption) => row.deptNm || row.roleNm || '';

export default function StaffSearchModal(props: StaffSearchModalProps) {
  if (!props.open) return null;
  return <StaffSearchModalContent key={props.selectedEmpNo ?? 'none'} {...props} />;
}

function StaffSearchModalContent({
  open,
  title = 'Staff Search',
  candidates,
  loading = false,
  selectedEmpNo,
  onSelect,
  onClose,
}: StaffSearchModalProps) {
  const [draft, setDraft] = useState<StaffFilter>(INITIAL_FILTER);
  const [applied, setApplied] = useState<StaffFilter>(INITIAL_FILTER);
  const [page, setPage] = useState(1);
  const [pickedEmpNo, setPickedEmpNo] = useState<string | undefined>(selectedEmpNo);

  const departmentOptions = useMemo(() => {
    const names = Array.from(
      new Set(candidates.map((c) => departmentOf(c).trim()).filter(Boolean)),
    ).sort((a, b) => a.localeCompare(b));
    return [{ label: 'All', value: 'ALL' }, ...names.map((name) => ({ label: name, value: name }))];
  }, [candidates]);

  const filtered = useMemo(() => {
    const empNoKw = applied.empNo.trim().toLowerCase();
    const empNmKw = applied.empNm.trim().toLowerCase();
    const dept = applied.department;
    return candidates.filter((row) => {
      if (empNoKw && !row.empNo.toLowerCase().includes(empNoKw)) return false;
      if (empNmKw && !row.empNm.toLowerCase().includes(empNmKw)) return false;
      if (dept !== 'ALL' && departmentOf(row).trim() !== dept) return false;
      return true;
    });
  }, [candidates, applied]);

  const pagedRows = useMemo(() => {
    const start = (page - 1) * PAGE_SIZE;
    return filtered.slice(start, start + PAGE_SIZE);
  }, [filtered, page]);

  const pickedCandidate = useMemo(
    () => candidates.find((c) => c.empNo === pickedEmpNo) ?? null,
    [candidates, pickedEmpNo],
  );

  const handleSearch = () => {
    setApplied({ ...draft });
    setPage(1);
  };

  const handleReset = () => {
    setDraft(INITIAL_FILTER);
    setApplied(INITIAL_FILTER);
    setPage(1);
  };

  const handleConfirm = () => {
    if (!pickedCandidate) return;
    onSelect(pickedCandidate);
    onClose();
  };

  const columns: TableColumnsType<StaffOption> = [
    {
      title: 'Select',
      key: 'select',
      width: 56,
      align: 'center',
      render: (_: unknown, row: StaffOption) => (
        <AppRadio checked={row.empNo === pickedEmpNo} onChange={() => setPickedEmpNo(row.empNo)} />
      ),
    },
    {
      title: 'Employee No.',
      dataIndex: 'empNo',
      width: 118,
      align: 'center',
      sorter: (a, b) => a.empNo.localeCompare(b.empNo),
    },
    {
      title: 'Name',
      dataIndex: 'empNm',
      ellipsis: true,
      sorter: (a, b) => a.empNm.localeCompare(b.empNm),
    },
    {
      title: 'Department',
      key: 'department',
      width: 165,
      ellipsis: true,
      render: (_: unknown, row: StaffOption) => departmentOf(row) || '-',
      sorter: (a, b) => departmentOf(a).localeCompare(departmentOf(b)),
    },
    {
      title: 'Position',
      dataIndex: 'jbpsNm',
      width: 115,
      ellipsis: true,
      render: (value?: string) => value || '-',
      sorter: (a, b) => (a.jbpsNm || '').localeCompare(b.jbpsNm || ''),
    },
  ];

  return (
    <Popup
      open={open}
      onCancel={onClose}
      width={700}
      title={title}
      footer={null}
      className={styles.staffPopup}
    >
      <div className={styles.content}>
        <h1 className={styles.title}>{title}</h1>

        <div className={styles.filterSection}>
          <div className={styles.filterGrid}>
            <div className={styles.filterField}>
              <span className={styles.filterLabel}>Employee No.</span>
              <TextInput
                value={draft.empNo}
                allowClear
                onChange={(e) => setDraft((prev) => ({ ...prev, empNo: e.target.value }))}
                onPressEnter={handleSearch}
              />
            </div>
            <div className={styles.filterField}>
              <span className={styles.filterLabel}>Employee Name</span>
              <TextInput
                value={draft.empNm}
                allowClear
                onChange={(e) => setDraft((prev) => ({ ...prev, empNm: e.target.value }))}
                onPressEnter={handleSearch}
              />
            </div>
            <div className={styles.filterField}>
              <span className={styles.filterLabel}>Department</span>
              <AppSelect<string>
                value={draft.department}
                options={departmentOptions}
                onChange={(val) => setDraft((prev) => ({ ...prev, department: val }))}
              />
            </div>
          </div>
          <div className={styles.filterActions}>
            <ActionButton action="reset" onClick={handleReset}>
              Reset
            </ActionButton>
            <ActionButton action="search" onClick={handleSearch}>
              Search
            </ActionButton>
          </div>
        </div>

        <div className={styles.resultsSection}>
          <div className={styles.resultsHeader}>
            <span className={styles.resultsTitle}>Search Results</span>
            <span className={styles.resultsDivider} aria-hidden="true" />
            <span className={styles.resultsTotal}>
              Total <strong>{filtered.length}</strong>
            </span>
          </div>

          <DataTable<StaffOption>
            rowKey="empNo"
            columns={columns}
            dataSource={pagedRows}
            loading={loading}
            scroll={{ y: 360 }}
            className={styles.table}
            rowClassName={(row) => (row.empNo === pickedEmpNo ? styles.selectedRow : '')}
            onRow={(row) => ({
              onClick: () => setPickedEmpNo(row.empNo),
            })}
          />

          <div className={styles.paginationWrap}>
            <Pagination
              page={page}
              pageSize={PAGE_SIZE}
              total={filtered.length}
              onChange={setPage}
            />
          </div>
        </div>

        <div className={styles.footer}>
          <ActionButton intent="primary" appearance="outlined" onClick={onClose}>
            Cancel
          </ActionButton>
          <ActionButton
            intent="primary"
            appearance="filled"
            disabled={!pickedCandidate}
            onClick={handleConfirm}
          >
            OK
          </ActionButton>
        </div>
      </div>
    </Popup>
  );
}
