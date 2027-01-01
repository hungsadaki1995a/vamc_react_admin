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
import type { OcrDocType, OcrJob } from '@/api/common/ocr-api';
import type { DebtorDetail } from '@/api/npl/npl-api';
import CreditorSearchPopup from '../_shared/CreditorSearchPopup';
import NplFileSection from '../_shared/NplFileSection';
import OcrAutoFill from '../_shared/OcrAutoFill';
import type { OcrApplied } from '../_shared/ocr-box';
import { ocrReviewLabels } from '../_shared/ocr-result';
import { toLocalFile, toSavedFile } from '../_shared/npl-file';
import type { NplFile } from '../_shared/npl-file';
import { documentError, storedFileMap } from '../_shared/stored-files';
import { useDistricts, useProvinces } from '../collateral-asset-management/use-collateral-assets';
import AmountInput from '../npl-management/AmountInput';
import { NPL_LABEL_WIDTH, NPL_POPUP_WIDTH } from '../npl-management/npl-utils';
import shared from '../npl-management/npl-management.module.scss';
import styles from './debtor-management.module.scss';
import DebtorFieldLabel from './DebtorFieldLabel';
import { CORPORATE_FIELDS, DEBTOR_FIELDS, identityFields } from './debtor-fields';
import type { DebtorField, DebtorFieldKey } from './debtor-fields';
import {
  DEBTOR_OCR_SCREEN,
  debtorOcrDocuments,
  debtorOcrLabels,
  debtorOcrValues,
} from './debtor-ocr';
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

// Debtor Register/Edit (VPA040400P01). An attached document is added to the debtor's files and read: see
// `debtor-ocr.ts`.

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
  const fieldLabel = (key: DebtorFieldKey) => t(`npl.debtor.fields.${key}`);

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

  /** Values read from a document replace the entered ones. */
  const applyOcr = (job: OcrJob, docType: OcrDocType): OcrApplied => {
    const read = debtorOcrValues(job.fields, {
      docType,
      type: values.dbtrTypeCd,
      province: values.mctpvCd,
      enterpriseTypes: codes.enterpriseTypes.map((option) => option.value),
    });
    setServerErrors({});
    setValues((current) => ({ ...current, ...read.values }));
    return {
      filled: Object.values(read.values).filter((value) => value !== undefined).length,
      check: [
        ...new Set([
          ...ocrReviewLabels(job, debtorOcrLabels(t)),
          ...read.undecided.map(fieldLabel),
        ]),
      ],
    };
  };

  const isRequired = (key: DebtorFieldKey) => REQUIRED.includes(key);
  const missing = (key: DebtorFieldKey) => isRequired(key) && !values[key]?.trim();
  const shownError = (key: DebtorFieldKey) => {
    if (!checked) return undefined;
    return missing(key)
      ? t('messages.npl.cicRequired', { item: fieldLabel(key) })
      : serverErrors[key];
  };

  const handleSubmit = async () => {
    setChecked(true);
    if (REQUIRED.some(missing)) return;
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
      case 'uiiSeCd':
        return codes.idTypes;
      case 'entShpCd':
        return codes.enterpriseTypes;
      default:
        return [];
    }
  };

  const renderControl = (key: DebtorFieldKey) => {
    const field: DebtorField = DEBTOR_FIELDS[key];
    const value = values[key] ?? '';

    if (key === 'dbtrCd')
      return <TextInput value={value || t('npl.management.autoNumbered')} disabled />;
    if (field.type === 'select') {
      const options = selectOptions(key);
      return (
        <AppSelect<string>
          value={value || undefined}
          placeholder={t('npl.management.select')}
          allowClear={!isRequired(key) && key !== 'uiiSeCd'}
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
          placeholder={t('npl.management.enter')}
          // int32 on the server.
          maxLength={9}
          onChange={(event) => change(key, event.target.value.replace(/\D/g, ''))}
        />
      );
    }
    if (field.type === 'amount') {
      return (
        <AmountInput
          value={value}
          currency={debtor?.crncCd ?? 'VND'}
          onChange={(next) => change(key, next)}
        />
      );
    }
    return (
      <TextInput
        value={value}
        placeholder={t('npl.management.enter')}
        maxLength={field.max}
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
      title={t(editing ? 'npl.debtor.editTitle' : 'npl.debtor.registerTitle')}
      width={NPL_POPUP_WIDTH}
      submitText={t(editing ? 'common.edit' : 'common.register')}
      submitting={save.isPending}
      onSubmit={() => void handleSubmit()}
      onCancel={onClose}
    >
      <div className={shared.sections}>
        <OcrAutoFill
          confirmReplace={editing}
          unavailableMessage={t('messages.npl.nplOcrUnavailable')}
          onAttach={(added) => changeFiles([...files, ...added.map(toLocalFile)])}
          screenId={DEBTOR_OCR_SCREEN}
          documents={debtorOcrDocuments(t)}
          idType={values.uiiSeCd}
          onValues={applyOcr}
        />

        <SysFormSection title={t('npl.management.sections.basic')}>
          <SysFieldGrid labelWidth={NPL_LABEL_WIDTH}>
            {renderFields(['dbtrCd', 'dbtrTypeCd', 'crdtrDbtrCd', 'dbtrNm', 'dbtrEngNm', 'cicCd'])}
            <SysField label={t('npl.debtor.institutionCode')} error={serverErrors.fnstCd}>
              {/* Not typed: set only from Creditor Search, opened by the magnifier. */}
              <TextInput
                readOnly
                value={codeWithName(branch?.fnstCd, branch?.fnstNm)}
                placeholder={t('npl.debtor.searchInstitution')}
                suffix={
                  <span className={styles.pickerIcons}>
                    {branch && (
                      <button
                        type="button"
                        className={styles.clearIcon}
                        aria-label={t('npl.debtor.clearInstitution')}
                        onClick={() => changeBranch(null)}
                      >
                        <CloseCircleFilled />
                      </button>
                    )}
                    <button
                      type="button"
                      className={styles.searchIcon}
                      aria-label={t('npl.debtor.searchInstitution')}
                      onClick={() => setPicking(true)}
                    >
                      <img src={searchIcon} alt="" width={16} height={16} />
                    </button>
                  </span>
                }
              />
            </SysField>
            <SysField label={t('npl.debtor.branchCode')} error={serverErrors.fnstBrnchCd}>
              <TextInput
                value={codeWithName(branch?.fnstBrnchCd, branch?.fnstBrnchNm)}
                placeholder={t('npl.debtor.branchAutoFilled')}
                disabled
              />
            </SysField>
          </SysFieldGrid>
        </SysFormSection>

        <SysFormSection title={t('npl.debtor.sections.identity')}>
          <SysFieldGrid labelWidth={NPL_LABEL_WIDTH}>
            {renderFields(identityFields(corporate), corporate ? ['telNum'] : [])}
          </SysFieldGrid>
        </SysFormSection>

        {corporate && (
          <SysFormSection title={t('npl.debtor.sections.corporate')}>
            <SysFieldGrid labelWidth={NPL_LABEL_WIDTH}>
              {renderFields(CORPORATE_FIELDS)}
            </SysFieldGrid>
          </SysFormSection>
        )}

        <NplFileSection
          title={t('npl.management.sections.relatedFiles')}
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
