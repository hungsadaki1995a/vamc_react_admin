import { useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import type { TableColumnsType } from 'antd';
import dayjs from 'dayjs';
import customParseFormat from 'dayjs/plugin/customParseFormat';
import { aiEditSpark } from '@/assets/images';
import { fileExtension } from '@/components/common/file/file-extension';
import AppDatePicker from '@/components/inputs/AppDatePicker';
import AppSelect from '@/components/inputs/AppSelect';
import TextInput from '@/components/inputs/TextInput';
import { SysButton, SysSectionHeader, SysTable } from '@/components/common/sys-ui/SysListUi';
import { SysField, SysFieldGrid, SysFormModal, SysFormSection } from '@/components/common/sys-ui/SysFormUi';
import { SYS_DATE_FORMAT } from '@/config/sys-constants';
import { useNotify } from '@/hooks/use-notify';
import type { NplDetail } from '@/api/npl/npl-api';
import CreditorSearchPopup from '../_shared/CreditorSearchPopup';
import NplFileSection from '../_shared/NplFileSection';
import { toLocalFile, toSavedFile } from '../_shared/npl-file';
import type { NplFile } from '../_shared/npl-file';
import AmountInput from './AmountInput';
import NplFieldLabel from './NplFieldLabel';
import { AMOUNT_FIELDS, EVALUATION_FIELDS, FULL_ROW_FIELDS, LOAN_FIELDS, NPL_FIELDS } from './npl-fields';
import type { NplField, NplFieldKey, NplValues } from './npl-fields';
import { NPL_LABEL_WIDTH, NPL_POPUP_WIDTH, SOLD, debtorType, parseMoney, toCreditor, toNplValues } from './npl-utils';
import type { CreditorValue } from './npl-utils';
import styles from './npl-management.module.scss';

dayjs.extend(customParseFormat);

// NPL Register/Edit (VPA040200P01). Key = Credit Institution Branch Code + Loan Contract No. + Debt Assumption
// Agreement No.: read only in edit mode. NPL Code, LOT and Debtor are system values.
// TODO(schema): the server has no NPL save API and no OCR service yet. The form checks its input (E01, E03, C02) and
// then says that nothing was saved; an attached document is only added to Related Files.

const KEY_FIELDS: readonly NplFieldKey[] = ['loanCtrtNo', 'assumAgrNo'];
const READ_ONLY_FIELDS: readonly NplFieldKey[] = ['nplCd', 'lotNo'];
const AMOUNT_KEYS = (Object.keys(NPL_FIELDS) as NplFieldKey[]).filter((key) => NPL_FIELDS[key].type === 'amount');
const TEXT_MAX = 200;

const OCR_EXTENSIONS = ['jpg', 'jpeg', 'png', 'pdf'];
const OCR_MAX_BYTES = 10 * 1024 * 1024;

const creditorColumns: TableColumnsType<CreditorValue> = [
  { title: 'Credit Institution Branch Name', dataIndex: 'branchNm', width: '36%' },
  { title: 'Credit Institution Branch Code', dataIndex: 'branchCd', width: '18%', align: 'center' },
  { title: 'Member Name', dataIndex: 'memberNm', width: '29%', render: (v?: string) => v || '-' },
  { title: 'Member Code', dataIndex: 'memberCd', align: 'center', render: (v?: string) => v || '-' },
];
const NO_CREDITOR: CreditorValue = { branchNm: '-', branchCd: '-' };

interface DebtorRow {
  code: string;
  type: string;
}

const debtorColumns: TableColumnsType<DebtorRow> = [
  { title: 'Debtor Code', dataIndex: 'code', width: '23%', align: 'center' },
  { title: 'Type', dataIndex: 'type', width: '29%', align: 'center' },
  // TODO(schema): the detail API does not return the number of linked NPLs.
  { title: 'Linked NPLs', key: 'linked', align: 'right', render: () => '-' },
];

/** Server values the selects can show; an unknown category is left for the user to choose. */
function initialValues(npl?: NplDetail): NplValues {
  if (!npl) return { category: 'VAMC Asset', currency: 'VND' };
  const values = toNplValues(npl);
  const known = NPL_FIELDS.category.options.includes(values.category ?? '');
  return { ...values, category: known ? values.category : undefined, currency: values.currency ?? 'VND' };
}

interface NplFormModalProps {
  /** Edit mode; omitted = register mode. */
  npl?: NplDetail;
  onClose: () => void;
}

export default function NplFormModal({ npl, onClose }: NplFormModalProps) {
  const { t } = useTranslation();
  const { dialog } = useNotify();
  const editing = Boolean(npl);
  const ocrInput = useRef<HTMLInputElement>(null);

  const [values, setValues] = useState<NplValues>(() => initialValues(npl));
  const [creditor, setCreditor] = useState<CreditorValue | null>(() => (npl ? toCreditor(npl) : null));
  const [evaluationFiles, setEvaluationFiles] = useState<NplFile[]>(() =>
    (npl?.files ?? [])
      .filter((file) => npl?.evaluation?.evlFileUnqId && file.fileUnqId === npl.evaluation.evlFileUnqId)
      .map(toSavedFile),
  );
  const [relatedFiles, setRelatedFiles] = useState<NplFile[]>(() =>
    (npl?.files ?? [])
      .filter((file) => !npl?.evaluation?.evlFileUnqId || file.fileUnqId !== npl.evaluation.evlFileUnqId)
      .map(toSavedFile),
  );
  const [selectingCreditor, setSelectingCreditor] = useState(false);
  const [checked, setChecked] = useState(false);
  const [ocrMessage, setOcrMessage] = useState<{ error: boolean; text: string } | null>(null);

  const currency = values.currency ?? 'VND';
  const debtor = npl?.debtors?.[0];

  const change = (key: NplFieldKey, value?: string) => {
    setValues((current) => {
      const next = { ...current, [key]: value };
      if (key !== 'currency' || !value) return next;
      // VND has no decimals: drop them when the currency changes.
      for (const amount of AMOUNT_KEYS) {
        const entered = next[amount];
        if (entered && value === 'VND') next[amount] = parseMoney(entered.split('.')[0], value);
      }
      return next;
    });
  };

  // ── Validation (shown after the first [Register]) ──────────────────────────
  const isRequired = (key: NplFieldKey) => key === 'category' || key === 'loanCtrtNo';
  const fieldError = (key: NplFieldKey) =>
    isRequired(key) && !values[key]?.trim()
      ? t('messages.npl.cicRequired', { item: NPL_FIELDS[key].label })
      : undefined;
  const creditorError = creditor ? undefined : t('messages.npl.cicRequired', { item: 'Creditor' });
  const salePairError = Boolean(values.saleDt) !== Boolean(values.finalPrice) ? t('messages.npl.nplSalePair') : undefined;

  const notSaved = () => dialog.info({ content: t('messages.npl.nplSaveUnavailable') });

  const handleSubmit = () => {
    setChecked(true);
    if (fieldError('category') || fieldError('loanCtrtNo') || creditorError || salePairError) return;
    // C02: the sale result turns the NPL into Sale Completed.
    if (values.saleDt && values.finalPrice && npl?.bndSttsCd !== SOLD) {
      dialog.confirm({
        content: t('messages.npl.nplSoldConfirm'),
        okText: 'Sale Completed',
        cancelText: t('common.cancel'),
        onOk: notSaved,
      });
      return;
    }
    notSaved();
  };

  // ── AI OCR Auto-fill ───────────────────────────────────────────────────────
  const handleAttachClick = () => {
    if (!editing) {
      ocrInput.current?.click();
      return;
    }
    // C04: recognized values replace the entered ones.
    dialog.confirm({
      content: t('messages.npl.nplOcrReplace'),
      okText: 'Attach',
      cancelText: t('common.cancel'),
      onOk: () => ocrInput.current?.click(),
    });
  };

  const handleAttach = (files: File[]) => {
    if (files.length === 0) return;
    // E06: nothing is attached when one file has another format or is too large.
    if (files.some((file) => !OCR_EXTENSIONS.includes(fileExtension(file.name)) || file.size > OCR_MAX_BYTES)) {
      setOcrMessage({ error: true, text: t('messages.npl.nplOcrInvalidFile') });
      return;
    }
    setRelatedFiles((current) => [...current, ...files.map(toLocalFile)]);
    setOcrMessage({ error: false, text: t('messages.npl.nplOcrUnavailable') });
  };

  // ── Fields ─────────────────────────────────────────────────────────────────
  const renderControl = (key: NplFieldKey) => {
    const field: NplField = NPL_FIELDS[key];
    const value = values[key] ?? '';
    const disabled = READ_ONLY_FIELDS.includes(key) || (editing && KEY_FIELDS.includes(key));
    if (disabled) {
      return <TextInput value={value || (key === 'nplCd' ? 'Auto-numbered' : '-')} disabled />;
    }
    if (field.type === 'select') {
      // Asset Category and Currency always have a value.
      const fixed = key === 'category' || key === 'currency';
      // A server value outside the list stays selectable.
      const options = value && !field.options?.includes(value) ? [value, ...(field.options ?? [])] : (field.options ?? []);
      return (
        <AppSelect<string>
          value={value || undefined}
          placeholder="Select"
          allowClear={!fixed}
          options={options.map((option) => ({ value: option, label: option }))}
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
    if (field.type === 'amount') {
      const withUnit = key === 'proposedPrice';
      return (
        <>
          <AmountInput value={value} currency={currency} alignRight={withUnit} onChange={(next) => change(key, next)} />
          {withUnit && <span className={styles.amountUnit}>{currency}</span>}
        </>
      );
    }
    const isCount = key === 'restructCnt';
    return (
      <TextInput
        value={value}
        placeholder="Enter"
        maxLength={field.type === 'number' ? 10 : TEXT_MAX}
        onChange={(event) =>
          change(
            key,
            field.type === 'number' ? event.target.value.replace(isCount ? /\D/g : /[^\d.,]/g, '') : event.target.value,
          )
        }
      />
    );
  };

  const renderGrid = (fields: NplFieldKey[], fullRow: ReadonlySet<NplFieldKey> = FULL_ROW_FIELDS) => (
    <SysFieldGrid labelWidth={NPL_LABEL_WIDTH}>
      {fields.map((key) => (
        <SysField
          key={key}
          label={<NplFieldLabel name={key} />}
          required={isRequired(key)}
          span={fullRow.has(key) ? 'full' : 1}
          error={checked ? fieldError(key) : undefined}
        >
          {renderControl(key)}
        </SysField>
      ))}
    </SysFieldGrid>
  );

  return (
    <SysFormModal
      open
      title="NPL Register/Edit"
      width={NPL_POPUP_WIDTH}
      submitText={editing ? 'Edit' : 'Register'}
      onSubmit={handleSubmit}
      onCancel={onClose}
    >
      <div className={styles.sections}>
        <div className={styles.ocr}>
          <div className={styles.ocrBox}>
            <span className={styles.ocrIcon}>
              <img src={aiEditSpark} alt="" width={16} height={16} />
            </span>
            <div className={styles.ocrText}>
              <strong>AI OCR Auto-fill</strong>
              <span>Attach a document to review the recognized values and apply them to the form.</span>
            </div>
            <input
              ref={ocrInput}
              type="file"
              multiple
              accept={OCR_EXTENSIONS.map((extension) => `.${extension}`).join(',')}
              className={styles.hiddenInput}
              onChange={(event) => {
                handleAttach(Array.from(event.target.files ?? []));
                event.target.value = '';
              }}
            />
            <SysButton onClick={handleAttachClick}>Attach Document</SysButton>
          </div>
          {ocrMessage && <div className={ocrMessage.error ? styles.error : styles.ocrInfo}>{ocrMessage.text}</div>}
        </div>

        <SysFormSection title="Basic Information">
          {renderGrid(['nplCd', 'category', 'nplNm', 'nplEngNm'], new Set<NplFieldKey>(['nplNm', 'nplEngNm']))}
        </SysFormSection>

        <SysFormSection
          title={
            <>
              Creditor Information<span className={styles.required}>*</span>
            </>
          }
          actions={
            <SysButton disabled={editing} onClick={() => setSelectingCreditor(true)}>
              Select Creditor
            </SysButton>
          }
        >
          <SysTable<CreditorValue>
            rowKey="branchCd"
            tableLayout="fixed"
            columns={creditorColumns}
            dataSource={[creditor ?? NO_CREDITOR]}
          />
          {checked && creditorError && <div className={styles.error}>{creditorError}</div>}
        </SysFormSection>

        <SysFormSection title="Loan Information">{renderGrid(LOAN_FIELDS)}</SysFormSection>
        <SysFormSection title="NPL Amount">{renderGrid(AMOUNT_FIELDS)}</SysFormSection>
        <SysFormSection title="Evaluation Information">
          <div className={styles.stack}>
            {renderGrid(EVALUATION_FIELDS)}
            <NplFileSection title="Evaluation Files" files={evaluationFiles} onChange={setEvaluationFiles} />
          </div>
        </SysFormSection>

        <SysFormSection title="Sale Information">
          {renderGrid(['proposedPrice', 'lotNo', 'saleDt', 'finalPrice'], new Set<NplFieldKey>(['saleDt', 'finalPrice']))}
          {checked && salePairError && <div className={styles.error}>{salePairError}</div>}
        </SysFormSection>

        <SysFormSection title="Link Information">
          <div className={styles.subSection}>
            <SysSectionHeader title="Debtor" total={debtor ? 1 : 0} />
            <SysTable<DebtorRow>
              rowKey="code"
              tableLayout="fixed"
              columns={debtorColumns}
              dataSource={[{ code: debtor?.dbtrCd ?? '-', type: debtorType(debtor?.dbtrTypeCd) }]}
            />
          </div>
        </SysFormSection>

        <NplFileSection title="Related Files" files={relatedFiles} onChange={setRelatedFiles} />
      </div>

      {selectingCreditor && (
        <CreditorSearchPopup
          linkedBranchCd={creditor?.branchCd}
          onClose={() => setSelectingCreditor(false)}
          onSelect={(branch) => {
            setCreditor({
              branchNm: [branch.fnstNm, branch.fnstBrnchNm].filter(Boolean).join(' - '),
              branchCd: String(branch.fnstBrnchCd),
            });
            setSelectingCreditor(false);
          }}
        />
      )}
    </SysFormModal>
  );
}
