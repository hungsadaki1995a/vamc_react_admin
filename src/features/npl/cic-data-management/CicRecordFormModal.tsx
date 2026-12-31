import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import {
  SysField,
  SysFieldGrid,
  SysFormModal,
  SysFormSection,
} from '@/components/common/sys-ui/SysFormUi';
import { SYS_MESSAGES } from '@/config/sys-messages';
import type { CodeSelectOption } from '@/hooks/use-common-codes';
import { useNotify } from '@/hooks/use-notify';
import { apiErrorCode, apiValidationErrors, errorMessage } from '@/utils/system-utils';
import type { CicRow } from '@/api/npl/cic-api';
import CreditorSearchPopup from '../_shared/CreditorSearchPopup';
import { useDateValidation } from '../_shared/use-date-validation';
import { useCodeGroups } from '../_shared/use-code-groups';
import { useDistricts, useProvinces } from '../collateral-asset-management/use-collateral-assets';
import CicFieldInput from './CicFieldInput';
import type { CicSheetConfig, CicValues } from './cic-fields';
import {
  CIC_CODE_GROUPS,
  CIC_LABEL_WIDTH,
  CIC_POPUP_WIDTH,
  cicFieldLabel,
  cicGroupTitle,
  cicNumberError,
  fieldOptions,
  storedLabel,
  toCicRequest,
  toCicValues,
  visibleSections,
} from './cic-utils';
import { useSaveCicRow } from './use-cic-data';

// CIC Data Register/Edit (VPA040100P02): the Integrated Form debt (50) / collateral asset (61) columns.
// No. is auto-numbered; the key (debt: Credit Institution Branch Code + Loan Contract No. + Debt Assumption
// Agreement No. / collateral: Credit Institution Branch Code + Credit Collateral Code + Credit Contract No.) is
// required and read only in edit mode. Registering an existing key overwrites it after C01 (last applied wins).

/** 409: the key is registered already. */
const KEY_DUPLICATE = 'CIC010';

interface CicRecordFormModalProps {
  config: CicSheetConfig;
  /** Edit mode; omitted = register mode. */
  row?: CicRow;
  onClose: () => void;
}

export default function CicRecordFormModal({ config, row, onClose }: CicRecordFormModalProps) {
  const { t } = useTranslation();
  const { toast, dialog } = useNotify();
  const [values, setValues] = useState<CicValues>(() => toCicValues(config, row));
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [picking, setPicking] = useState(false);

  const codes = useCodeGroups(CIC_CODE_GROUPS);
  const provinces = useProvinces();
  const wards = useDistricts(values.mctpvCd);
  const save = useSaveCicRow(config.sheet);

  const dates = useDateValidation();
  const sections = visibleSections(config, values);
  const isKey = (key: string) => config.keyFields.includes(key);
  const isRequired = (key: string) => Boolean(config.fields[key].required);

  const change = (patch: CicValues) => {
    setValues((current) => ({ ...current, ...patch }));
    setErrors((current) =>
      Object.fromEntries(Object.entries(current).filter(([key]) => !(key in patch))),
    );
  };

  const changeField = (key: string, value: string) => {
    // The ward belongs to the province: a changed province clears it.
    if (key === 'mctpvCd') change({ mctpvCd: value, distCd: '', wardCd: '' });
    else change({ [key]: value });
  };

  const inputError = (key: string) =>
    dates.error(key) ?? cicNumberError(config.fields[key], values[key], key);
  /** E01 for every empty required (*) item of the shown areas; the key of an edited row cannot change. */
  const validate = (): boolean => {
    const next: Record<string, string> = {};
    const visible = sections.flatMap((section) => section.fields);
    for (const key of visible) {
      if (!isRequired(key) || (row && isKey(key)) || (values[key] ?? '').trim()) continue;
      next[key] = t('messages.npl.cicRequired', { item: cicFieldLabel(key, config.fields[key]) });
    }
    setErrors(next);
    return Object.keys(next).length === 0 && !visible.some(inputError);
  };

  const submit = async (overwrite: boolean) => {
    try {
      await save.mutateAsync({
        id: row && Number(row[config.idField]),
        row: toCicRequest(config, values),
        overwrite,
      });
      onClose();
      toast.success(row || overwrite ? SYS_MESSAGES.updated : SYS_MESSAGES.registered);
    } catch (error) {
      if (!overwrite && apiErrorCode(error) === KEY_DUPLICATE) {
        // C01: same key already registered → overwrite with the entered values.
        dialog.confirm({
          content: t('messages.npl.cicOverwrite'),
          okText: t('messages.npl.cicOverwriteOk'),
          cancelText: t('common.cancel'),
          onOk: () => submit(true),
        });
        return;
      }
      setErrors(apiValidationErrors(error) ?? {});
      toast.error(errorMessage(error));
    }
  };

  const selectOptions = (key: string): CodeSelectOption[] => {
    const field = config.fields[key];
    const value = values[key];
    let options: CodeSelectOption[];
    if (field.type === 'province') {
      options = (provinces.data ?? []).map((item) => ({
        value: item.mctpvCd,
        label: item.mctpvNm,
      }));
    } else if (field.type === 'ward') {
      options = values.mctpvCd
        ? (wards.data ?? []).map((item) => ({ value: item.distCd, label: item.distNm }))
        : [];
    } else {
      options = fieldOptions(field, codes);
    }
    return value && !options.some((option) => option.value === value)
      ? [{ value, label: storedLabel(row, key, value) }, ...options]
      : options;
  };

  return (
    <SysFormModal
      open
      title={row ? t('npl.cic.editTitle') : t('npl.cic.registerTitle')}
      width={CIC_POPUP_WIDTH}
      submitText={row ? t('npl.common.edit') : t('npl.common.register')}
      submitting={save.isPending}
      onSubmit={() => {
        if (validate()) void submit(false);
      }}
      onCancel={onClose}
    >
      {sections.map((section) => (
        <SysFormSection
          key={section.title}
          title={cicGroupTitle(section.formTitle ?? section.title)}
        >
          <SysFieldGrid labelWidth={CIC_LABEL_WIDTH}>
            {section.fields.map((key) => {
              const field = config.fields[key];
              const err = inputError(key) ?? errors[key];
              return (
                <SysField
                  key={key}
                  label={cicFieldLabel(key, field)}
                  required={isRequired(key)}
                  error={err}
                >
                  <CicFieldInput
                    fieldKey={key}
                    field={field}
                    dateProps={field.type === 'date' ? dates.inputProps(key) : undefined}
                    value={values[key] ?? (key === 'rowNo' ? t('npl.common.autoNumbered') : '')}
                    disabled={Boolean(row) && isKey(key)}
                    invalid={Boolean(err)}
                    options={selectOptions(key)}
                    onChange={(value) => changeField(key, value)}
                    onPickBranch={() => setPicking(true)}
                  />
                </SysField>
              );
            })}
            {/* Odd item count: the design closes the row with an empty label | value pair. */}
            {section.fields.length % 2 === 1 && <SysField label="">{null}</SysField>}
          </SysFieldGrid>
        </SysFormSection>
      ))}

      {picking && (
        <CreditorSearchPopup
          linkedBranchCd={values.fnstBrnchCd || undefined}
          onClose={() => setPicking(false)}
          onSelect={({ fnstBrnchCd, fnstBrnchNm }) => {
            change({ fnstBrnchCd: String(fnstBrnchCd ?? ''), fnstBrnchNm: fnstBrnchNm ?? '' });
            setPicking(false);
          }}
        />
      )}
    </SysFormModal>
  );
}
