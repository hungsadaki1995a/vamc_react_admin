import { Fragment, useRef, useState } from 'react';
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
import type { OcrJob } from '@/api/common/ocr-api';
import type { NplDetail } from '@/api/npl/npl-api';
import { apiValidationErrors, errorMessage } from '@/utils/system-utils';
import CreditorSearchPopup from '../_shared/CreditorSearchPopup';
import NplFileSection from '../_shared/NplFileSection';
import OcrAutoFill from '../_shared/OcrAutoFill';
import { findCreditor } from '../_shared/find-creditor';
import type { OcrApplied } from '../_shared/ocr-box';
import { ocrReviewLabels } from '../_shared/ocr-result';
import { toLocalFile } from '../_shared/npl-file';
import type { NplFile } from '../_shared/npl-file';
import { documentError } from '../_shared/stored-files';
import AmountInput from './AmountInput';
import NplFieldLabel from './NplFieldLabel';
import {
  AMOUNT_FIELDS,
  BLANK_AFTER_FIELDS,
  DEBTOR_LINK_FIELDS,
  EVALUATION_FIELDS,
  FULL_ROW_FIELDS,
  LOAN_FIELDS,
  NPL_FIELDS,
  PLATFORM_TERM_GROUP,
} from './npl-fields';
import type { NplField, NplFieldKey, NplValues } from './npl-fields';
import {
  NPL_OCR_LIST,
  NPL_OCR_SCREEN,
  nplOcrDocuments,
  nplOcrLabels,
  nplOcrValues,
} from './npl-ocr';
import {
  DEFAULT_CURRENCY,
  hasLoanPeriod,
  outstandingPrincipal,
  principalSum,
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
  creditorOfBranch,
  debtorType,
  formatMoney,
  parseMoney,
  toCreditor,
} from './npl-utils';
import type { CreditorValue } from './npl-utils';
import { useNplFormCodes, useSaveNpl } from './use-npls';
import styles from './npl-management.module.scss';

dayjs.extend(customParseFormat);

// NPL Register/Edit (VPA040200P01): POST /npls, PUT /npls/{bndCd}. Required: Asset Category, Loan Contract No. and the
// creditor; Credit Term only when the loan dates do not tell it; every other item may stay empty. Key = Credit Institution Branch Code + Loan Contract No. + Debt Assumption
// Agreement No.: read only in edit mode. NPL Code, LOT and Debtor are system values;
// the server links the debtor by FI Customer No., then by CIC Customer No.
// An attached document (Form 04) is added to Related Files and read: see `npl-ocr.ts`.

const REQUIRED_FIELDS: readonly NplFieldKey[] = ['category', 'loanCtrtNo'];
const KEY_FIELDS: readonly NplFieldKey[] = ['loanCtrtNo', 'assumAgrNo'];
const READ_ONLY_FIELDS: readonly NplFieldKey[] = ['nplCd', 'lotNo'];
/** One stored amount: see `outstandingPrincipal`. */
const OUTSTANDING_FIELDS: readonly NplFieldKey[] = ['outstanding', 'totalPrin'];
const AMOUNT_KEYS = (Object.keys(NPL_FIELDS) as NplFieldKey[]).filter(
  (key) => NPL_FIELDS[key].type === 'amount',
);
const TEXT_MAX = 200;

/** Restructuring Count: digits; Interest Rate: digits with one decimal point. */
function numberText(key: NplFieldKey, text: string): string {
  if (key === 'restructCnt') return text.replace(/\D/g, '');
  const [whole, ...decimals] = text.replace(/[^\d.]/g, '').split('.');
  return decimals.length ? `${whole}.${decimals.join('')}` : whole;
}

/** VND has no decimals: drops them from the entered amounts. */
function withoutDecimals(values: NplValues): NplValues {
  const next = { ...values };
  for (const amount of AMOUNT_KEYS) {
    const entered = next[amount];
    if (entered) next[amount] = parseMoney(entered.split('.')[0], 'VND');
  }
  return next;
}

const NO_CREDITOR: CreditorValue = { branchNm: '-', branchCd: '-' };

interface DebtorRow {
  code: string;
  type: string;
  linked?: number;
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

  const currency = values.currency ?? DEFAULT_CURRENCY;
  const debtor = npl?.debtors?.[0];
  const fieldLabel = (key: NplFieldKey) => t(`npl.management.fields.${key}`);

  const creditorColumns: TableColumnsType<CreditorValue> = [
    { title: t('npl.management.branch.name'), dataIndex: 'branchNm', width: '36%' },
    {
      title: t('npl.management.branch.code'),
      dataIndex: 'branchCd',
      width: '18%',
      align: 'center',
    },
    {
      title: t('member.columns.memberName'),
      dataIndex: 'memberNm',
      width: '29%',
      render: (v?: string) => v || '-',
    },
    {
      title: t('member.columns.memberCode'),
      dataIndex: 'memberCd',
      align: 'center',
      render: (v?: string) => v || '-',
    },
  ];
  const debtorColumns: TableColumnsType<DebtorRow> = [
    { title: t('npl.management.debtorCode'), dataIndex: 'code', width: '23%', align: 'center' },
    { title: t('npl.management.type'), dataIndex: 'type', width: '29%', align: 'center' },
    {
      title: t('npl.management.linkedNpls'),
      dataIndex: 'linked',
      align: 'right',
      render: (v?: number) => v ?? '-',
    },
  ];

  const change = (key: NplFieldKey, value?: string) => {
    setServerErrors((current) => (current[key] ? { ...current, [key]: undefined } : current));
    setValues((current) => {
      const next = { ...current, [key]: value };
      // The currency changes to VND: the amounts lose their decimals.
      return key === 'currency' && value === 'VND' ? withoutDecimals(next) : next;
    });
  };

  /** Nothing is attached over the server limits (10 files of 50MB per group); returns the message then. */
  const changeFiles = (group: keyof NplFormFiles, next: NplFile[]): string | undefined => {
    const problem = next.length > files[group].length ? documentError(next) : undefined;
    if (problem) return t(problem);
    setFiles((current) => ({ ...current, [group]: next }));
    return undefined;
  };
  const handleFiles = (group: keyof NplFormFiles) => (next: NplFile[]) => {
    const problem = changeFiles(group, next);
    if (problem) toast.error(problem);
  };

  /** Values read from Form 04 replace the entered ones; the creditor is looked up by its codes. */
  const applyOcr = async (job: OcrJob): Promise<OcrApplied> => {
    const read = nplOcrValues(job.fields, {
      editing,
      currency,
      currencies: (codes[NPL_FIELDS.currency.group] ?? []).map((option) => option.value),
    });
    setServerErrors({});
    setValues((current) => {
      const next = { ...current, ...read.values };
      return read.values.currency === 'VND' ? withoutDecimals(next) : next;
    });
    const branch = read.creditor
      ? await findCreditor(read.creditor.bank, read.creditor.branch)
      : undefined;
    if (branch) setCreditor(creditorOfBranch(branch));
    const check = ocrReviewLabels(job, nplOcrLabels(t), NPL_OCR_LIST);
    // Codes without an active branch: the creditor is still to be selected
    if (read.creditor && !branch) check.push(t('npl.management.creditor'));
    return {
      filled: Object.keys(read.values).length + (branch ? 1 : 0),
      check: [...new Set([...check, ...read.undecided.map(fieldLabel)])],
      notes: read.loans > 1 ? [t('messages.ocr.manyLoans', { total: read.loans })] : undefined,
    };
  };

  // ── Validation (shown after the first [Register]) ──────────────────────────
  const isRequired = (key: NplFieldKey) => REQUIRED_FIELDS.includes(key);
  const fieldError = (key: NplFieldKey) =>
    isRequired(key) && !values[key]?.trim()
      ? t('messages.npl.cicRequired', { item: fieldLabel(key) })
      : undefined;
  const creditTermError =
    values.creditTerm?.trim() || hasLoanPeriod(values)
      ? undefined
      : t('messages.npl.nplTermRequired');
  const creditorError = creditor
    ? undefined
    : t('messages.npl.cicRequired', { item: t('npl.management.creditor') });
  const salePairError =
    Boolean(values.saleDt) !== Boolean(values.finalPrice)
      ? t('messages.npl.nplSalePair')
      : undefined;
  const shownError = (key: NplFieldKey) => {
    if (!checked) return undefined;
    const error = key === 'creditTerm' ? creditTermError : fieldError(key);
    return error ?? serverErrors[key];
  };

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
    if (REQUIRED_FIELDS.some(fieldError) || creditTermError || creditorError || salePairError)
      return;
    // C02: the sale result turns the NPL into Sale Completed.
    if (values.saleDt && values.finalPrice && npl?.bndSttsCd !== SOLD) {
      dialog.confirm({
        content: t('messages.npl.nplSoldConfirm'),
        okText: t('npl.management.statuses.SD'),
        cancelText: t('common.cancel'),
        onOk: () => void submit(),
      });
      return;
    }
    void submit();
  };

  const valueOf = (key: NplFieldKey) =>
    OUTSTANDING_FIELDS.includes(key) ? outstandingPrincipal(values) : values[key];

  // ── Fields ─────────────────────────────────────────────────────────────────
  const renderControl = (key: NplFieldKey) => {
    const field: NplField = NPL_FIELDS[key];
    const value = valueOf(key) ?? '';
    const disabled = READ_ONLY_FIELDS.includes(key) || (editing && KEY_FIELDS.includes(key));
    if (disabled) {
      return (
        <TextInput
          value={value || (key === 'nplCd' ? t('npl.management.autoNumbered') : '-')}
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
      // An NPL saved before the CIC codes keeps its platform term as an option of Credit Term.
      const platformTerm =
        key === 'creditTerm' && npl && !npl.crdTrmCd
          ? codes[PLATFORM_TERM_GROUP]?.find((option) => option.value === npl.bndMtrySeCd)
          : undefined;
      const offered = platformTerm ? [platformTerm, ...listed] : listed;
      // A server value outside the list stays selectable.
      const options =
        value && !offered.some((option) => option.value === value)
          ? [{ value, label: value }, ...offered]
          : offered;
      return (
        <AppSelect<string>
          value={value || undefined}
          placeholder={t('npl.management.select')}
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
          value={date.isValid() ? date : null}
          format={SYS_DATE_FORMAT}
          placeholder={SYS_DATE_FORMAT}
          onChange={(next) => change(key, next ? next.format(SYS_DATE_FORMAT) : undefined)}
        />
      );
    }
    // Summed from the on-book and off-book balances: typed only when both are empty.
    if (OUTSTANDING_FIELDS.includes(key) && principalSum(values) !== undefined) {
      return <TextInput value={value ? formatMoney(value, currency) : '-'} disabled />;
    }
    if (field.type === 'amount') {
      const withUnit = key === 'proposedPrice';
      return (
        <>
          <AmountInput
            value={value}
            currency={currency}
            alignRight={withUnit}
            placeholder={key === 'totalPrin' ? t('npl.management.autoSum') : undefined}
            onChange={(next) => change(key === 'totalPrin' ? 'outstanding' : key, next)}
          />
          {withUnit && <span className={styles.amountUnit}>{currency}</span>}
        </>
      );
    }
    return (
      <TextInput
        value={value}
        placeholder={t('npl.management.enter')}
        maxLength={field.type === 'number' ? 10 : (field.max ?? TEXT_MAX)}
        onChange={(event) =>
          change(
            key,
            field.type === 'number' ? numberText(key, event.target.value) : event.target.value,
          )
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
        <Fragment key={key}>
          <SysField
            label={<NplFieldLabel name={key} />}
            required={isRequired(key)}
            span={fullRow.has(key) ? 'full' : 1}
            error={shownError(key)}
          >
            {renderControl(key)}
          </SysField>
          {BLANK_AFTER_FIELDS.has(key) && <SysField label="">{null}</SysField>}
        </Fragment>
      ))}
    </SysFieldGrid>
  );

  return (
    <SysFormModal
      open
      title={t(editing ? 'npl.management.editTitle' : 'npl.management.registerTitle')}
      width={NPL_POPUP_WIDTH}
      submitText={t(editing ? 'common.edit' : 'common.register')}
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
          screenId={NPL_OCR_SCREEN}
          documents={nplOcrDocuments(t)}
          onValues={applyOcr}
        />

        <SysFormSection title={t('npl.management.sections.basic')}>
          {renderGrid(
            ['nplCd', 'category', 'nplNm', 'nplEngNm'],
            new Set<NplFieldKey>(['nplNm', 'nplEngNm']),
          )}
        </SysFormSection>

        <SysFormSection
          title={
            <>
              {t('npl.management.sections.creditor')}
              <span className={styles.required}>*</span>
            </>
          }
          actions={
            <SysButton disabled={editing} onClick={() => setSelectingCreditor(true)}>
              {t('npl.management.selectCreditor')}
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

        <SysFormSection title={t('npl.management.sections.loan')}>
          {renderGrid(LOAN_FIELDS)}
        </SysFormSection>
        <SysFormSection title={t('npl.management.sections.amount')}>
          {renderGrid(AMOUNT_FIELDS)}
        </SysFormSection>
        <SysFormSection title={t('npl.management.sections.evaluation')}>
          <div className={styles.stack}>
            {renderGrid(EVALUATION_FIELDS)}
            <NplFileSection
              title={t('npl.management.sections.evaluationFiles')}
              files={files.evaluation}
              onChange={handleFiles('evaluation')}
            />
          </div>
        </SysFormSection>

        <SysFormSection title={t('npl.management.sections.sale')}>
          {renderGrid(
            ['proposedPrice', 'lotNo', 'saleDt', 'finalPrice'],
            new Set<NplFieldKey>(['saleDt', 'finalPrice']),
          )}
          {checked && salePairError && <div className={styles.error}>{salePairError}</div>}
        </SysFormSection>

        <SysFormSection title={t('npl.management.sections.link')}>
          <div className={styles.subSection}>
            <SysSectionHeader title={t('npl.management.debtor')} total={debtor ? 1 : 0} />
            {renderGrid(DEBTOR_LINK_FIELDS)}
            <SysTable<DebtorRow>
              rowKey="code"
              tableLayout="fixed"
              columns={debtorColumns}
              dataSource={[
                {
                  code: debtor?.dbtrCd ?? '-',
                  type: debtorType(debtor?.dbtrTypeCd),
                  linked: debtor?.lnkdBndCnt,
                },
              ]}
            />
          </div>
        </SysFormSection>

        <NplFileSection
          title={t('npl.management.sections.relatedFiles')}
          files={files.related}
          onChange={handleFiles('related')}
        />
      </div>

      {selectingCreditor && (
        <CreditorSearchPopup
          linkedBranchCd={creditor?.branchCd}
          onClose={() => setSelectingCreditor(false)}
          onSelect={(branch) => {
            setCreditor(creditorOfBranch(branch));
            setServerErrors((current) => ({ ...current, creditor: undefined }));
            setSelectingCreditor(false);
          }}
        />
      )}
    </SysFormModal>
  );
}
