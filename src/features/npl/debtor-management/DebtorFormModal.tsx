import { useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import dayjs from 'dayjs';
import { CloseCircleFilled } from '@ant-design/icons';
import customParseFormat from 'dayjs/plugin/customParseFormat';
import { search as searchIcon } from '@/assets/images';
import AppDatePicker from '@/components/inputs/AppDatePicker';
import AppSelect from '@/components/inputs/AppSelect';
import TextInput from '@/components/inputs/TextInput';
import {
  SysField,
  SysFieldGrid,
  SysFormModal,
  SysFormSection,
} from '@/components/common/sys-ui/SysFormUi';
import { SYS_DATE_FORMAT } from '@/config/sys-constants';
import { SYS_MESSAGES } from '@/config/sys-messages';
import type { CodeSelectOption } from '@/hooks/use-common-codes';
import { useNotify } from '@/hooks/use-notify';
import { apiValidationErrors, errorMessage } from '@/utils/system-utils';
import type { DebtorDetail } from '@/api/npl/npl-api';
import CreditorSearchPopup from '../_shared/CreditorSearchPopup';
import NplFileSection from '../_shared/NplFileSection';
import OcrAutoFill from '../_shared/OcrAutoFill';
import { toLocalFile, toSavedFile } from '../_shared/npl-file';
import type { NplFile } from '../_shared/npl-file';
import { documentError, storedFileMap } from '../_shared/stored-files';
import { useDistricts, useProvinces } from '../collateral-asset-management/use-collateral-assets';
import { moneyError, numericError } from '../_shared/numeric-validation';
import { personalIdError, phoneError, safeTextError } from '../_shared/text-validation';
import {
  dateYearError,
  notFutureDateError,
  useDateValidation,
} from '../_shared/use-date-validation';
import AmountInput from '../npl-management/AmountInput';
import { NPL_LABEL_WIDTH, NPL_POPUP_WIDTH } from '../npl-management/npl-utils';
import shared from '../npl-management/npl-management.module.scss';
import styles from './debtor-management.module.scss';
import DebtorFieldLabel from './DebtorFieldLabel';
import { CORPORATE_FIELDS, DEBTOR_FIELDS, identityFields } from './debtor-fields';
import type { DebtorField, DebtorFieldKey } from './debtor-fields';
import {
  CORPORATE,
  codeWithName,
  toDebtorBranch,
  toDebtorFormValues,
  toSaveDebtorRequest,
} from './debtor-utils';
import type { DebtorBranch, DebtorValues } from './debtor-utils';
import { useDebtorFormCodes, useSaveDebtor } from './use-debtors';
import type { DebtorStoredFiles } from './use-debtors';

dayjs.extend(customParseFormat);

// Debtor Register/Edit (VPA040400P01).
// TODO(schema): no OCR service yet.

const REQUIRED: DebtorFieldKey[] = ['dbtrTypeCd', 'dbtrNm'];

const savedFiles = (debtor?: DebtorDetail): NplFile[] => (debtor?.files ?? []).map(toSavedFile);

interface DebtorFormModalProps {
  /** Edit mode; omitted = register mode. */
  debtor?: DebtorDetail;
  onClose: () => void;
}

export default function DebtorFormModal({ debtor, onClose }: DebtorFormModalProps) {
  const { t } = useTranslation();
  const { toast } = useNotify();
  const editing = Boolean(debtor);

  const [values, setValues] = useState<DebtorValues>(() => toDebtorFormValues(debtor));
  const [branch, setBranch] = useState<DebtorBranch | null>(() => toDebtorBranch(debtor));
  const [files, setFiles] = useState<NplFile[]>(() => savedFiles(debtor));
  const stored = useRef<DebtorStoredFiles | null>(null);
  const [picking, setPicking] = useState(false);
  const [checked, setChecked] = useState(false);
  const [serverErrors, setServerErrors] = useState<Record<string, string>>({});

  const codes = useDebtorFormCodes();
  const provinces = useProvinces();
  const districts = useDistricts(values.mctpvCd);
  const save = useSaveDebtor();

  const corporate = values.dbtrTypeCd === CORPORATE;

  const change = (key: DebtorFieldKey, value?: string) => {
    setServerErrors({});
    setValues((current) => ({
      ...current,
      [key]: value,
      ...(key === 'mctpvCd' ? { distCd: undefined } : {}),
    }));
  };

  const changeBranch = (next: DebtorBranch | null) => {
    setServerErrors({});
    setBranch(next);
  };

  /** Nothing is attached over the limits; returns the message then. */
  const changeFiles = (next: NplFile[]): string | undefined => {
    const problem = next.length > files.length ? documentError(next) : undefined;
    if (problem) return t(problem);
    setFiles(next);
    return undefined;
  };

  const BASIC_FIELDS: DebtorFieldKey[] = [
    'dbtrCd',
    'dbtrTypeCd',
    'crdtrDbtrCd',
    'dbtrNm',
    'dbtrEngNm',
    'cicCd',
  ];
  const isRequired = (key: DebtorFieldKey) => REQUIRED.includes(key);
  const missing = (key: DebtorFieldKey) => isRequired(key) && !values[key]?.trim();
  const fieldLabel = (key: DebtorFieldKey) =>
    t(`npl.debtor.fields.${key}`, { defaultValue: DEBTOR_FIELDS[key].label });
  const dates = useDateValidation();
  const inputError = (key: DebtorFieldKey) => {
    const value = values[key];
    const field: DebtorField = DEBTOR_FIELDS[key];
    if (key === 'cptl') return moneyError(value, debtor?.crncCd ?? 'VND');
    if (key === 'empCnt') return numericError(value, 'integer', 9);
    if (key === 'telNum') return phoneError(value);
    if (key === 'uiiNo') {
      return values.uiiSeCd === 'PSPT' ? safeTextError(value) : personalIdError(value);
    }
    if (key === 'rprIdn') return personalIdError(value);
    if (field.type === 'date') {
      return dates.error(key) ?? dateYearError(value) ?? notFutureDateError(value);
    }
    if (!field.type || field.type === 'text') return safeTextError(value);
    return dates.error(key);
  };
  const shownError = (key: DebtorFieldKey) => {
    const problem = inputError(key);
    if (problem) return problem;
    if (!checked) return undefined;
    return missing(key)
      ? t('messages.npl.cicRequired', { item: fieldLabel(key) })
      : serverErrors[key];
  };

  const handleSubmit = async () => {
    setChecked(true);
    if (
      REQUIRED.some(missing) ||
      BASIC_FIELDS.some(inputError) ||
      identityFields(corporate).some(inputError) ||
      (corporate && CORPORATE_FIELDS.some(inputError))
    )
      return;
    stored.current ??= {
      groups: { atchFile: debtor?.atchFileUnqId || undefined },
      files: storedFileMap(savedFiles(debtor)),
    };
    try {
      const result = await save.mutateAsync({
        dbtrCd: debtor?.dbtrCd,
        request: toSaveDebtorRequest(values, branch, debtor),
        files,
        stored: stored.current,
      });
      if (result.fileError) {
        // Stays open: [Edit] again retries the remaining files.
        toast.error(t('messages.npl.dbtrFilesNotSaved', { error: result.fileError }));
        return;
      }
      onClose();
      toast.success(editing ? SYS_MESSAGES.updated : SYS_MESSAGES.registered);
    } catch (error) {
      setServerErrors(apiValidationErrors(error) ?? {});
      toast.error(errorMessage(error));
    }
  };

  // ── Controls ───────────────────────────────────────────────────────────────
  const selectOptions = (key: DebtorFieldKey): CodeSelectOption[] => {
    switch (key) {
      case 'dbtrTypeCd':
        return codes.types;
      case 'uiiSeCd':
        return codes.idTypes;
      case 'mctpvCd':
        return (provinces.data ?? []).map((row) => ({ value: row.mctpvCd, label: row.mctpvNm }));
      case 'distCd':
        return values.mctpvCd
          ? (districts.data ?? []).map((row) => ({ value: row.distCd, label: row.distNm }))
          : [];
      case 'dbtrCrdntAttGrdNo':
        return codes.attitudes;
      case 'entSalsSttsYn':
        return codes.businessStatuses;
      case 'actTknCd':
        return codes.actions;
      case 'entShpCd':
        return codes.enterpriseTypes;
      default:
        return [];
    }
  };

  const renderControl = (key: DebtorFieldKey) => {
    const field: DebtorField = DEBTOR_FIELDS[key];
    const value = values[key] ?? '';

    if (key === 'dbtrCd') {
      return <TextInput value={value || t('npl.common.autoNumbered')} disabled />;
    }
    if (field.type === 'select') {
      const options = selectOptions(key);
      return (
        <AppSelect<string>
          value={value || undefined}
          placeholder={t('npl.common.select')}
          allowClear={!isRequired(key)}
          showSearch={key === 'mctpvCd' || key === 'distCd' ? { optionFilterProp: 'label' } : false}
          disabled={options.length === 0}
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
    if (field.type === 'count') {
      return (
        <TextInput
          inputMode="numeric"
          value={value}
          placeholder={t('npl.common.enter')}
          status={shownError(key) ? 'error' : undefined}
          onChange={(event) => change(key, event.target.value)}
        />
      );
    }
    if (field.type === 'amount') {
      return (
        <AmountInput
          invalid={Boolean(inputError(key))}
          value={value}
          currency={debtor?.crncCd ?? 'VND'}
          onChange={(next) => change(key, next)}
        />
      );
    }
    return (
      <TextInput
        value={value}
        placeholder={t('npl.common.enter')}
        maxLength={field.max}
        inputMode={
          key === 'telNum'
            ? 'tel'
            : (key === 'uiiNo' && values.uiiSeCd !== 'PSPT') || key === 'rprIdn'
              ? 'numeric'
              : undefined
        }
        status={shownError(key) ? 'error' : undefined}
        onChange={(event) => change(key, event.target.value)}
      />
    );
  };

  const renderFields = (keys: DebtorFieldKey[], fullRow: DebtorFieldKey[] = []) =>
    keys.map((key) => {
      const { full }: DebtorField = DEBTOR_FIELDS[key];
      return (
        <SysField
          key={key}
          label={<DebtorFieldLabel name={key} />}
          required={isRequired(key)}
          span={full || fullRow.includes(key) ? 'full' : 1}
          error={shownError(key)}
        >
          {renderControl(key)}
        </SysField>
      );
    });

  return (
    <SysFormModal
      open
      title={editing ? t('npl.debtor.editTitle') : t('npl.debtor.registerTitle')}
      width={NPL_POPUP_WIDTH}
      submitText={editing ? t('npl.common.edit') : t('npl.common.register')}
      submitting={save.isPending}
      onSubmit={() => void handleSubmit()}
      onCancel={onClose}
    >
      <div className={shared.sections}>
        <OcrAutoFill
          confirmReplace={editing}
          unavailableMessage={t('messages.npl.nplOcrUnavailable')}
          onAttach={(added) => changeFiles([...files, ...added.map(toLocalFile)])}
        />

        <SysFormSection title={t('npl.debtor.sections.basicInfo')}>
          <SysFieldGrid labelWidth={NPL_LABEL_WIDTH}>
            {renderFields(BASIC_FIELDS)}
            <SysField label={t('npl.common.creditor.fiCode')} error={serverErrors.fnstCd}>
              {/* Not typed: set only from Creditor Search, opened by the magnifier. */}
              <TextInput
                readOnly
                value={codeWithName(branch?.fnstCd, branch?.fnstNm)}
                placeholder={t('npl.debtor.searchFiPlaceholder')}
                suffix={
                  <span className={styles.pickerIcons}>
                    {branch && (
                      <button
                        type="button"
                        className={styles.clearIcon}
                        aria-label={t('npl.debtor.clearFiAria')}
                        onClick={() => changeBranch(null)}
                      >
                        <CloseCircleFilled />
                      </button>
                    )}
                    <button
                      type="button"
                      className={styles.searchIcon}
                      aria-label={t('npl.debtor.searchFiPlaceholder')}
                      onClick={() => setPicking(true)}
                    >
                      <img src={searchIcon} alt="" width={16} height={16} />
                    </button>
                  </span>
                }
              />
            </SysField>
            <SysField label={t('npl.common.creditor.branchCode')} error={serverErrors.fnstBrnchCd}>
              <TextInput
                value={codeWithName(branch?.fnstBrnchCd, branch?.fnstBrnchNm)}
                placeholder={t('npl.debtor.autoFilledBranch')}
                disabled
              />
            </SysField>
          </SysFieldGrid>
        </SysFormSection>

        <SysFormSection title={t('npl.debtor.sections.identityContact')}>
          <SysFieldGrid labelWidth={NPL_LABEL_WIDTH}>
            {renderFields(identityFields(corporate), corporate ? ['telNum'] : [])}
          </SysFieldGrid>
        </SysFormSection>

        {corporate && (
          <SysFormSection title={t('npl.debtor.sections.corporateInfo')}>
            <SysFieldGrid labelWidth={NPL_LABEL_WIDTH}>
              {renderFields(CORPORATE_FIELDS)}
            </SysFieldGrid>
          </SysFormSection>
        )}

        <NplFileSection
          title={t('npl.debtor.sections.relatedFiles')}
          files={files}
          onChange={(next) => {
            const problem = changeFiles(next);
            if (problem) toast.error(problem);
          }}
        />
      </div>

      {picking && (
        <CreditorSearchPopup
          linkedBranchCd={branch?.fnstBrnchCd == null ? undefined : String(branch.fnstBrnchCd)}
          onClose={() => setPicking(false)}
          onSelect={({ fnstCd, fnstNm, fnstBrnchCd, fnstBrnchNm }) => {
            changeBranch({ fnstCd, fnstNm, fnstBrnchCd, fnstBrnchNm });
            setPicking(false);
          }}
        />
      )}
    </SysFormModal>
  );
}
