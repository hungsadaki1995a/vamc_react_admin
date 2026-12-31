import { useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import type { TableColumnsType } from 'antd';
import dayjs from 'dayjs';
import customParseFormat from 'dayjs/plugin/customParseFormat';
import AppDatePicker from '@/components/inputs/AppDatePicker';
import AppSelect from '@/components/inputs/AppSelect';
import TextInput from '@/components/inputs/TextInput';
import { SysButton, SysSectionHeader, SysTable } from '@/components/common/sys-ui/SysListUi';
import {
  SysField,
  SysFieldGrid,
  SysFormModal,
  SysFormSection,
} from '@/components/common/sys-ui/SysFormUi';
import { SYS_DATE_FORMAT } from '@/config/sys-constants';
import { SYS_MESSAGES } from '@/config/sys-messages';
import { useNotify } from '@/hooks/use-notify';
import type { NplDetail } from '@/api/npl/npl-api';
import { apiValidationErrors, errorMessage } from '@/utils/system-utils';
import CreditorSearchPopup from '../_shared/CreditorSearchPopup';
import NplFileSection from '../_shared/NplFileSection';
import OcrAutoFill from '../_shared/OcrAutoFill';
import { toLocalFile } from '../_shared/npl-file';
import type { NplFile } from '../_shared/npl-file';
import { documentError } from '../_shared/stored-files';
import {
  decimalText,
  interestRateError,
  moneyError,
  numericError,
} from '../_shared/numeric-validation';
import { safeTextError } from '../_shared/text-validation';
import { dateOrderError, dateYearError, useDateValidation } from '../_shared/use-date-validation';
import AmountInput from './AmountInput';
import NplFieldLabel from './NplFieldLabel';
import {
  AMOUNT_FIELDS,
  DEBTOR_LINK_FIELDS,
  EVALUATION_FIELDS,
  FULL_ROW_FIELDS,
  LOAN_FIELDS,
  NPL_FIELDS,
} from './npl-fields';
import type { NplField, NplFieldKey, NplValues } from './npl-fields';
import {
  DEFAULT_CURRENCY,
  toFieldErrors,
  toFormFiles,
  toFormValues,
  toSaveNplRequest,
  toStoredFiles,
} from './npl-save';
import type { NplFieldErrors, NplFormFiles, NplStoredFiles } from './npl-save';
import {
  MEMBER_REGISTERED,
  NPL_LABEL_WIDTH,
  NPL_POPUP_WIDTH,
  SOLD,
  debtorType,
  toCreditor,
} from './npl-utils';
import type { CreditorValue } from './npl-utils';
import { useNplFormCodes, useSaveNpl } from './use-npls';
import styles from './npl-management.module.scss';

dayjs.extend(customParseFormat);

// NPL Register/Edit (VPA040200P01): POST /npls, PUT /npls/{bndCd}. Required: Asset Category, Loan Contract No., Credit
// Term and the creditor; every other item may stay empty. Key = Credit Institution Branch Code + Loan Contract No. + Debt Assumption
// Agreement No.: read only in edit mode. NPL Code, LOT and Debtor are system values;
// the server links the debtor by FI Customer No., then by CIC Customer No.
// TODO(schema): no OCR service yet: an attached document is only added to Related Files.

const REQUIRED_FIELDS: readonly NplFieldKey[] = ['category', 'loanCtrtNo', 'creditTerm'];
const KEY_FIELDS: readonly NplFieldKey[] = ['loanCtrtNo', 'assumAgrNo'];
const READ_ONLY_FIELDS: readonly NplFieldKey[] = ['nplCd', 'lotNo'];
const FIELD_KEYS = Object.keys(NPL_FIELDS) as NplFieldKey[];
const TEXT_MAX = 200;

const NO_CREDITOR: CreditorValue = { branchNm: '-', branchCd: '-' };

interface DebtorRow {
  code: string;
  type: string;
}

interface NplFormModalProps {
  /** Edit mode; omitted = register mode. */
  npl?: NplDetail;
  onClose: () => void;
}

export default function NplFormModal({ npl, onClose }: NplFormModalProps) {
  const { t } = useTranslation();
  const { toast, dialog } = useNotify();
  const editing = Boolean(npl);

  const codes = useNplFormCodes();
  const save = useSaveNpl();
  const [values, setValues] = useState<NplValues>(() => toFormValues(npl));
  const [creditor, setCreditor] = useState<CreditorValue | null>(() =>
    npl ? toCreditor(npl) : null,
  );
  const [files, setFiles] = useState<NplFormFiles>(() => toFormFiles(npl));
  /** What the server has: kept across attempts so a retry does not upload twice. */
  const stored = useRef<NplStoredFiles | null>(null);
  const [selectingCreditor, setSelectingCreditor] = useState(false);
  const [checked, setChecked] = useState(false);
  const [serverErrors, setServerErrors] = useState<NplFieldErrors>({});

  const dates = useDateValidation();
  const currency = values.currency ?? DEFAULT_CURRENCY;
  const debtor = npl?.debtors?.[0];

  const change = (key: NplFieldKey, value?: string) => {
    setServerErrors((current) => (current[key] ? { ...current, [key]: undefined } : current));
    setValues((current) => ({ ...current, [key]: value }));
  };

  /** Nothing is attached over the server limits (10 files of 50MB per group). */
  const changeFiles = (group: keyof NplFormFiles, next: NplFile[]) => {
    const problem = next.length > files[group].length ? documentError(next) : undefined;
    if (problem) {
      toast.error(t(problem));
      return;
    }
    setFiles((current) => ({ ...current, [group]: next }));
  };

  const creditorColumns: TableColumnsType<CreditorValue> = [
    { title: t('npl.common.creditor.creditBranchName'), dataIndex: 'branchNm', width: '36%' },
    {
      title: t('npl.common.creditor.creditBranchCode'),
      dataIndex: 'branchCd',
      width: '18%',
      align: 'center',
    },
    {
      title: t('npl.common.creditor.memberName'),
      dataIndex: 'memberNm',
      width: '29%',
      render: (v?: string) => v || '-',
    },
    {
      title: t('npl.common.creditor.memberCode'),
      dataIndex: 'memberCd',
      align: 'center',
      render: (v?: string) => v || '-',
    },
  ];

  const debtorColumns: TableColumnsType<DebtorRow> = [
    {
      title: t('npl.management.columns.debtorCode'),
      dataIndex: 'code',
      width: '23%',
      align: 'center',
    },
    { title: t('npl.management.columns.type'), dataIndex: 'type', width: '29%', align: 'center' },
    // TODO(schema): the detail API does not return the number of linked NPLs.
    {
      title: t('npl.management.columns.linkedNpls'),
      key: 'linked',
      align: 'right',
      render: () => '-',
    },
  ];

  // ── Validation (shown after the first [Register]) ──────────────────────────
  const isRequired = (key: NplFieldKey) => REQUIRED_FIELDS.includes(key);
  const inputError = (key: NplFieldKey) => {
    const value = values[key];
    const fieldType = NPL_FIELDS[key].type;
    if (fieldType === 'amount') return moneyError(value, currency);
    if (key === 'interestRate') return interestRateError(value);
    if (key === 'restructCnt') return numericError(value, 'integer', 10);
    if (fieldType === 'text') return safeTextError(value);
    if (fieldType === 'date') {
      const dateErr = dates.error(key) ?? dateYearError(value);
      if (dateErr) return dateErr;
      if (key === 'loanDisbDt') {
        return dateOrderError(
          values.loanCtrtDt,
          value,
          'messages.npl.validation.disbBeforeContract',
        );
      }
      if (key === 'assumEndDt') {
        return dateOrderError(
          values.loanCtrtDt,
          value,
          'messages.npl.validation.endBeforeContract',
        );
      }
      if (key === 'balanceDt') {
        return (
          dateOrderError(values.loanDisbDt, value, 'messages.npl.validation.balanceBeforeDisb') ??
          dateOrderError(values.loanCtrtDt, value, 'messages.npl.validation.balanceBeforeContract')
        );
      }
    }
    return dates.error(key);
  };
  const fieldLabel = (key: NplFieldKey) =>
    t(`npl.management.fields.${key}`, { defaultValue: NPL_FIELDS[key].label });
  const fieldError = (key: NplFieldKey) =>
    isRequired(key) && !values[key]?.trim()
      ? t('messages.npl.cicRequired', { item: fieldLabel(key) })
      : undefined;
  const creditorError = creditor
    ? undefined
    : t('messages.npl.cicRequired', { item: t('npl.common.creditor.creditor') });
  const salePairError =
    Boolean(values.saleDt) !== Boolean(values.finalPrice)
      ? t('messages.npl.nplSalePair')
      : undefined;
  const shownError = (key: NplFieldKey) =>
    inputError(key) ?? (checked ? (fieldError(key) ?? serverErrors[key]) : undefined);

  const submit = async () => {
    if (!creditor) return;
    stored.current ??= toStoredFiles(npl);
    try {
      const result = await save.mutateAsync({
        bndCd: npl?.bndCd,
        request: toSaveNplRequest(values, creditor, npl),
        files,
        stored: stored.current,
      });
      if (result.fileError) {
        // Stays open: [Edit] again retries the remaining files.
        toast.error(t('messages.npl.nplFilesNotSaved', { error: result.fileError }));
        return;
      }
      onClose();
      toast.success(editing ? SYS_MESSAGES.updated : SYS_MESSAGES.registered);
      if (!result.dbtrCd && DEBTOR_LINK_FIELDS.some((key) => values[key]?.trim())) {
        toast.warning(t('messages.npl.nplDebtorNotFound'));
      }
    } catch (error) {
      setServerErrors(toFieldErrors(apiValidationErrors(error)));
      toast.error(errorMessage(error));
    }
  };

  const handleSubmit = () => {
    setChecked(true);
    if (
      FIELD_KEYS.some(inputError) ||
      REQUIRED_FIELDS.some(fieldError) ||
      creditorError ||
      salePairError
    )
      return;
    // C02: the sale result turns the NPL into Sale Completed.
    if (values.saleDt && values.finalPrice && npl?.bndSttsCd !== SOLD) {
      dialog.confirm({
        content: t('messages.npl.nplSoldConfirm'),
        okText: t('npl.common.saleStatus.SD'),
        cancelText: t('common.cancel'),
        onOk: () => void submit(),
      });
      return;
    }
    void submit();
  };

  // ── Fields ─────────────────────────────────────────────────────────────────
  const renderControl = (key: NplFieldKey) => {
    const field: NplField = NPL_FIELDS[key];
    const value = values[key] ?? '';
    const disabled = READ_ONLY_FIELDS.includes(key) || (editing && KEY_FIELDS.includes(key));
    if (disabled) {
      return (
        <TextInput
          value={value || (key === 'nplCd' ? t('npl.common.autoNumbered') : '-')}
          disabled
        />
      );
    }
    if (field.type === 'select') {
      // Asset Category and Currency always have a value.
      const fixed = key === 'category' || key === 'currency';
      const groupOptions = codes[field.group ?? ''] ?? [];
      // Member Registered is not offered, unless it is the saved category.
      const listed =
        key === 'category'
          ? groupOptions.filter(
              (option) => option.value !== MEMBER_REGISTERED || option.value === value,
            )
          : groupOptions;
      // A server value outside the list stays selectable.
      const options =
        value && !listed.some((option) => option.value === value)
          ? [{ value, label: value }, ...listed]
          : listed;
      return (
        <AppSelect<string>
          value={value || undefined}
          placeholder={t('npl.common.select')}
          allowClear={!fixed}
          options={options}
          onChange={(next) => change(key, next)}
        />
      );
    }
    if (field.type === 'date') {
      const date = dayjs(value, SYS_DATE_FORMAT, true);
      return (
        <AppDatePicker
          {...dates.inputProps(key)}
          value={date.isValid() ? date : null}
          format={SYS_DATE_FORMAT}
          placeholder={SYS_DATE_FORMAT}
          onChange={(next) => change(key, next ? next.format(SYS_DATE_FORMAT) : undefined)}
        />
      );
    }
    if (field.type === 'amount') {
      const withUnit = key === 'proposedPrice';
      return (
        <>
          <AmountInput
            invalid={Boolean(inputError(key))}
            value={value}
            currency={currency}
            alignRight={withUnit}
            onChange={(next) => change(key, next)}
          />
          {withUnit && <span className={styles.amountUnit}>{currency}</span>}
        </>
      );
    }
    return (
      <TextInput
        value={value}
        placeholder={t('npl.common.enter')}
        maxLength={field.type === 'number' ? undefined : (field.max ?? TEXT_MAX)}
        showCount={key === 'loanCtrtNo'}
        status={shownError(key) ? 'error' : undefined}
        inputMode={
          key === 'interestRate' ? 'decimal' : key === 'restructCnt' ? 'numeric' : undefined
        }
        onChange={(event) =>
          change(key, key === 'interestRate' ? decimalText(event.target.value) : event.target.value)
        }
      />
    );
  };

  const renderGrid = (
    fields: NplFieldKey[],
    fullRow: ReadonlySet<NplFieldKey> = FULL_ROW_FIELDS,
  ) => (
    <SysFieldGrid labelWidth={NPL_LABEL_WIDTH}>
      {fields.map((key) => (
        <SysField
          key={key}
          label={<NplFieldLabel name={key} />}
          required={isRequired(key)}
          span={fullRow.has(key) ? 'full' : 1}
          error={shownError(key)}
        >
          {renderControl(key)}
        </SysField>
      ))}
    </SysFieldGrid>
  );

  return (
    <SysFormModal
      open
      title={editing ? t('npl.management.editTitle') : t('npl.management.registerTitle')}
      width={NPL_POPUP_WIDTH}
      submitText={editing ? t('npl.common.edit') : t('npl.common.register')}
      submitting={save.isPending}
      onSubmit={handleSubmit}
      onCancel={onClose}
    >
      <div className={styles.sections}>
        <OcrAutoFill
          confirmReplace={editing}
          unavailableMessage={t('messages.npl.nplOcrUnavailable')}
          onAttach={(attached) =>
            changeFiles('related', [...files.related, ...attached.map(toLocalFile)])
          }
        />

        <SysFormSection title={t('npl.management.sections.basicInfo')}>
          {renderGrid(
            ['nplCd', 'category', 'nplNm', 'nplEngNm'],
            new Set<NplFieldKey>(['nplNm', 'nplEngNm']),
          )}
        </SysFormSection>

        <SysFormSection
          title={
            <>
              {t('npl.management.sections.creditorInfo')}
              <span className={styles.required}>*</span>
            </>
          }
          actions={
            <SysButton disabled={editing} onClick={() => setSelectingCreditor(true)}>
              {t('npl.common.creditor.selectCreditor')}
            </SysButton>
          }
        >
          <SysTable<CreditorValue>
            rowKey="branchCd"
            tableLayout="fixed"
            columns={creditorColumns}
            dataSource={[creditor ?? NO_CREDITOR]}
          />
          {checked && (creditorError ?? serverErrors.creditor) && (
            <div className={styles.error}>{creditorError ?? serverErrors.creditor}</div>
          )}
        </SysFormSection>

        <SysFormSection title={t('npl.management.sections.loanInfo')}>
          {renderGrid(LOAN_FIELDS)}
        </SysFormSection>
        <SysFormSection title={t('npl.management.sections.nplAmount')}>
          {renderGrid(AMOUNT_FIELDS)}
        </SysFormSection>
        <SysFormSection title={t('npl.management.sections.evaluationInfo')}>
          <div className={styles.stack}>
            {renderGrid(EVALUATION_FIELDS)}
            <NplFileSection
              title={t('npl.management.sections.evaluationFiles')}
              files={files.evaluation}
              onChange={(next) => changeFiles('evaluation', next)}
            />
          </div>
        </SysFormSection>

        <SysFormSection title={t('npl.management.sections.saleInfo')}>
          {renderGrid(
            ['proposedPrice', 'lotNo', 'saleDt', 'finalPrice'],
            new Set<NplFieldKey>(['saleDt', 'finalPrice']),
          )}
          {checked && salePairError && <div className={styles.error}>{salePairError}</div>}
        </SysFormSection>

        <SysFormSection title={t('npl.management.sections.linkInfo')}>
          <div className={styles.subSection}>
            <SysSectionHeader title={t('npl.management.sections.debtor')} total={debtor ? 1 : 0} />
            {renderGrid(DEBTOR_LINK_FIELDS)}
            <SysTable<DebtorRow>
              rowKey="code"
              tableLayout="fixed"
              columns={debtorColumns}
              dataSource={[{ code: debtor?.dbtrCd ?? '-', type: debtorType(debtor?.dbtrTypeCd) }]}
            />
          </div>
        </SysFormSection>

        <NplFileSection
          title={t('npl.management.sections.relatedFiles')}
          files={files.related}
          onChange={(next) => changeFiles('related', next)}
        />
      </div>

      {selectingCreditor && (
        <CreditorSearchPopup
          linkedBranchCd={creditor?.branchCd}
          onClose={() => setSelectingCreditor(false)}
          onSelect={(branch) => {
            setCreditor({
              branchNm: [branch.fnstNm, branch.fnstBrnchNm].filter(Boolean).join(' - '),
              branchCd: String(branch.fnstBrnchCd),
              crdtrCd: String(branch.fnstCd),
              memberNm: branch.fnstNm,
              memberCd: String(branch.fnstCd),
            });
            setServerErrors((current) => ({ ...current, creditor: undefined }));
            setSelectingCreditor(false);
          }}
        />
      )}
    </SysFormModal>
  );
}
