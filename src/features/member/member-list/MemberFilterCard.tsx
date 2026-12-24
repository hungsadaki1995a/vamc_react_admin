import { useTranslation } from 'react-i18next';
import type { CheckboxChangeEvent } from 'antd/es/checkbox';
import { chevronDown } from '@/assets/images';
import ActionButton from '@/components/common/actions/ActionButton';
import AppCheckbox from '@/components/inputs/AppCheckbox';
import { AppRangePicker } from '@/components/inputs/AppDatePicker';
import AppSelect from '@/components/inputs/AppSelect';
import TextInput from '@/components/inputs/TextInput';
import {
  ALL_MEMBER_GRADES,
  DEFAULT_MEMBERSHIPS,
  DEFAULT_MEMBER_TYPES,
  DEFAULT_STATUSES,
  MEMBERSHIP_OPTIONS,
  MEMBER_GRADE_OPTIONS,
  MEMBER_TYPE_OPTIONS,
  SEARCH_FIELD_OPTIONS,
  STATUS_OPTIONS,
} from './member-list-constants';
import type { MemberListFilter } from './member-list-constants';
import styles from './member-list.module.scss';

interface MemberFilterCardProps {
  draft: MemberListFilter;
  onChange: (patch: Partial<MemberListFilter>) => void;
  onSearch: () => void;
  onReset: () => void;
}

/** Builds "All" + group handlers where at least 1 sub-item always stays selected. */
function makeCheckboxHandlers<T extends string>(
  allValues: T[],
  onUpdate: (all: boolean, selected: T[]) => void,
) {
  return {
    onAllChange: (e: CheckboxChangeEvent) => {
      if (!e.target.checked) return;
      onUpdate(true, allValues);
    },
    onGroupChange: (values: T[]) => {
      if (values.length === 0) return;
      onUpdate(values.length === allValues.length, values);
    },
  };
}

/** Search condition box + Reset/Search bar (Figma 1:5112). */
export default function MemberFilterCard({
  draft,
  onChange,
  onSearch,
  onReset,
}: MemberFilterCardProps) {
  const { t } = useTranslation();

  const memberGradeHandlers = makeCheckboxHandlers(ALL_MEMBER_GRADES, (all, selected) =>
    onChange({ memberGradeAll: all, selectedMemberGrades: selected }),
  );
  const memberTypeHandlers = makeCheckboxHandlers(DEFAULT_MEMBER_TYPES, (all, selected) =>
    onChange({ memberTypeAll: all, selectedMemberTypes: selected }),
  );
  const statusHandlers = makeCheckboxHandlers(DEFAULT_STATUSES, (all, selected) =>
    onChange({ statusAll: all, selectedStatuses: selected }),
  );
  const membershipHandlers = makeCheckboxHandlers(DEFAULT_MEMBERSHIPS, (all, selected) =>
    onChange({ membershipAll: all, selectedMemberships: selected }),
  );

  return (
    <div className={styles.filterCard}>
      <div className={styles.filterTable}>
        {/* Row 1: Approval Period | Member Grade | Member Type */}
        <div className={styles.filterRow}>
          <div className={styles.filterField}>
            <span className={styles.filterLabel}>Approval Period</span>
            <div className={styles.filterControl}>
              <AppRangePicker
                className={styles.dateRangeGroup}
                format="DD-MM-YYYY"
                placeholder={['DD-MM-YYYY', 'DD-MM-YYYY']}
                value={draft.dateRange}
                onChange={(dates) => onChange({ dateRange: dates })}
              />
            </div>
          </div>

          <div className={styles.filterField}>
            <span className={styles.filterLabel}>Member Grade</span>
            <div className={styles.filterControl}>
              <div className={styles.filterCheckboxGroup}>
                <AppCheckbox
                  checked={draft.memberGradeAll}
                  onChange={memberGradeHandlers.onAllChange}
                >
                  All
                </AppCheckbox>
                <AppCheckbox.Group
                  options={MEMBER_GRADE_OPTIONS}
                  value={draft.selectedMemberGrades}
                  onChange={memberGradeHandlers.onGroupChange}
                />
              </div>
            </div>
          </div>

          <div className={styles.filterField}>
            <span className={styles.filterLabel}>Member Type</span>
            <div className={styles.filterControl}>
              <div className={styles.filterCheckboxGroup}>
                <AppCheckbox
                  checked={draft.memberTypeAll}
                  onChange={memberTypeHandlers.onAllChange}
                >
                  All
                </AppCheckbox>
                <AppCheckbox.Group
                  options={MEMBER_TYPE_OPTIONS}
                  value={draft.selectedMemberTypes}
                  onChange={memberTypeHandlers.onGroupChange}
                />
              </div>
            </div>
          </div>
        </div>

        {/* Row 2: Search | Status | Membership */}
        <div className={styles.filterRow}>
          <div className={styles.filterField}>
            <span className={styles.filterLabel}>Search</span>
            <div className={styles.filterControl}>
              <div className={styles.filterSearchGroup}>
                <AppSelect
                  className={styles.filterSearchSelect}
                  value={draft.searchField}
                  options={SEARCH_FIELD_OPTIONS}
                  suffixIcon={<img src={chevronDown} alt="" width={16} height={16} />}
                  onChange={(val) => onChange({ searchField: val })}
                />
                <TextInput
                  placeholder="Enter keyword"
                  value={draft.searchText}
                  onChange={(e) => onChange({ searchText: e.target.value })}
                  onPressEnter={onSearch}
                  allowClear
                />
              </div>
            </div>
          </div>

          <div className={styles.filterField}>
            <span className={styles.filterLabel}>Status</span>
            <div className={styles.filterControl}>
              <div className={`${styles.filterCheckboxGroup} ${styles.filterCheckboxGroupCompact}`}>
                <AppCheckbox checked={draft.statusAll} onChange={statusHandlers.onAllChange}>
                  All
                </AppCheckbox>
                <AppCheckbox.Group
                  options={STATUS_OPTIONS}
                  value={draft.selectedStatuses}
                  onChange={statusHandlers.onGroupChange}
                />
              </div>
            </div>
          </div>

          <div className={styles.filterField}>
            <span className={styles.filterLabel}>Membership</span>
            <div className={styles.filterControl}>
              <div className={`${styles.filterCheckboxGroup} ${styles.filterCheckboxGroupCompact}`}>
                <AppCheckbox
                  checked={draft.membershipAll}
                  onChange={membershipHandlers.onAllChange}
                >
                  All
                </AppCheckbox>
                <AppCheckbox.Group
                  options={MEMBERSHIP_OPTIONS}
                  value={draft.selectedMemberships}
                  onChange={membershipHandlers.onGroupChange}
                />
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Filter Action Buttons */}
      <div className={styles.filterActionRow}>
        <div className={styles.filterActionButtons}>
          <ActionButton action="reset" onClick={onReset}>
            {t('common.reset')}
          </ActionButton>
          <ActionButton action="search" onClick={onSearch}>
            {t('common.search')}
          </ActionButton>
        </div>
      </div>
    </div>
  );
}
