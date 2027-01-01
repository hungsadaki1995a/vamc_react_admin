import { useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import dayjs from 'dayjs';
import customParseFormat from 'dayjs/plugin/customParseFormat';
import { search as searchIcon } from '@/assets/images';
import AppDatePicker from '@/components/inputs/AppDatePicker';
import AppSelect from '@/components/inputs/AppSelect';
import TextArea from '@/components/inputs/TextArea';
import TextInput from '@/components/inputs/TextInput';
import { SysButton } from '@/components/common/sys-ui/SysListUi';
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
import type { OcrJob } from '@/api/common/ocr-api';
import type { CollateralAssetDetail } from '@/api/npl/npl-api';
import CreditorSearchPopup from '../_shared/CreditorSearchPopup';
import NplFileSection from '../_shared/NplFileSection';
import OcrAutoFill from '../_shared/OcrAutoFill';
import { findCreditor } from '../_shared/find-creditor';
import type { OcrApplied } from '../_shared/ocr-box';
import { ocrReviewLabels } from '../_shared/ocr-result';
import { toLocalFile } from '../_shared/npl-file';
import type { NplFile } from '../_shared/npl-file';
import { documentError } from '../_shared/stored-files';
import AmountInput from '../npl-management/AmountInput';
import { NPL_LABEL_WIDTH, NPL_POPUP_WIDTH } from '../npl-management/npl-utils';
import shared from '../npl-management/npl-management.module.scss';
import CollateralFieldLabel from './CollateralFieldLabel';
import LinkedNplTable from './LinkedNplTable';
import MediaSection from './MediaSection';
import { toCollateralFiles, toStoredFiles } from './collateral-files';
import type { CollateralFiles, CollateralStoredFiles } from './collateral-files';
import {
  CLASSIFICATION_FIELDS,
  COLLATERAL_FIELDS,
  DESCRIPTION_FIELDS,
  LOCATION_FIELDS,
  MACHINERY_FIELDS,
  VALUE_FIELDS,
  VEHICLE_FIELDS,
  collateralLabelKey,
} from './collateral-fields';
import type { CollateralField, CollateralFieldKey } from './collateral-fields';
import {
  COLLATERAL_OCR_LIST,
  COLLATERAL_OCR_SCREEN,
  collateralOcrDocuments,
  collateralOcrLabels,
  collateralOcrValues,
  filledCount,
} from './collateral-ocr';
import {
  LEGAL_ETC,
  MACHINERY,
  OTHER_CATEGORY,
  VEHICLES,
  childrenOf,
  toOptions,
  toSaveRequest,
  toValues,
} from './collateral-utils';
import type { BranchValue, CollateralValues, JointCustomer } from './collateral-utils';
import {
  useCollateralFormCodes,
  useCollateralTypeTree,
  useDistricts,
  useProvinces,
  useSaveCollateralAsset,
} from './use-collateral-assets';
import styles from './collateral-asset.module.scss';

dayjs.extend(customParseFormat);

// Collateral Asset Register/Edit (VPA040300P01). Key = Credit Institution Branch Code + Credit Collateral Code: read
// only in edit mode; registering an existing key overwrites that collateral asset.
// An attached document is added to Legal Documents and read: see `collateral-ocr.ts`.
// TODO(schema): no AI price and address location (map) service yet; those buttons say so.

/** Label cells of the Description block (design). */
const DESCRIPTION_LABEL_WIDTH = 150;
const TEXT_AREA_STYLE = { height: 138, resize: 'none' } as const;

/** Values cleared when an upper level changes. */
const LOWER_LEVELS: Partial<Record<CollateralFieldKey, CollateralFieldKey[]>> = {
  cltrAstLclsfCd: ['cltrAstTypeCd', 'cltrAstClsfCd', 'cltrAstDtlClsfCd'],
  cltrAstTypeCd: ['cltrAstClsfCd', 'cltrAstDtlClsfCd'],
  cltrAstClsfCd: ['cltrAstDtlClsfCd'],
  mctpvCd: ['distCd'],
};

/** Long lists: typing filters the options. */
const SEARCHABLE = new Set<CollateralFieldKey>(['cltTypCd', 'mctpvCd', 'distCd']);

type BranchPicker = 'creditor' | 'joint';

const toBranch = (code?: number, rest: Omit<BranchValue, 'fnstBrnchCd'> = {}): BranchValue | null =>
  code == null ? null : { fnstBrnchCd: code, ...rest };

interface CollateralFormModalProps {
  /** Edit mode; omitted = register mode. */
  asset?: CollateralAssetDetail;
  onClose: () => void;
}

export default function CollateralFormModal({ asset, onClose }: CollateralFormModalProps) {
  const { t } = useTranslation();
  const { toast, dialog } = useNotify();
  const editing = Boolean(asset);

  const [values, setValues] = useState<CollateralValues>(() => toValues(asset));
  const [branch, setBranch] = useState<BranchValue | null>(() =>
    toBranch(asset?.fnstBrnchCd, {
      fnstCd: asset?.fnstCd,
      fnstNm: asset?.fnstNm,
      fnstBrnchNm: asset?.fnstBrnchNm,
    }),
  );
  const [jointBranch, setJointBranch] = useState<BranchValue | null>(() =>
    toBranch(asset?.jntBrnCd, { fnstBrnchNm: asset?.jntBrnNm }),
  );
  const [jointCustomer, setJointCustomer] = useState<JointCustomer>(() => ({
    number: asset?.jntCusNum ?? '',
    name: asset?.jntCusNam ?? '',
  }));
  const [files, setFiles] = useState<CollateralFiles>(() => toCollateralFiles(asset));
  const stored = useRef<CollateralStoredFiles | null>(null);
  const [picking, setPicking] = useState<BranchPicker | null>(null);
  const [checked, setChecked] = useState(false);
  const [serverErrors, setServerErrors] = useState<Record<string, string>>({});

  const tree = useCollateralTypeTree();
  const codes = useCollateralFormCodes();
  const provinces = useProvinces();
  const districts = useDistricts(values.mctpvCd);
  const save = useSaveCollateralAsset();

  const { cltrAstLclsfCd: category, cltrAstTypeCd: type, cltrAstClsfCd: subType } = values;
  const isVehicle = type === VEHICLES;
  const isMachinery = type === MACHINERY;

  // A legacy asset without a key can still get one.
  const branchLocked = asset?.fnstBrnchCd != null && asset.fnstCd != null;
  const codeLocked = Boolean(asset?.crdCltCd);

  const change = (key: CollateralFieldKey, value?: string) => {
    setServerErrors({});
    setValues((current) => {
      const next = { ...current, [key]: value };
      for (const lower of LOWER_LEVELS[key] ?? []) next[lower] = undefined;
      return next;
    });
  };

  /** Evaluation Files / Legal Documents: nothing is attached over the limits; returns the message then. */
  const changeDocuments = (group: 'evaluation' | 'legal', next: NplFile[]): string | undefined => {
    const problem = next.length > files[group].length ? documentError(next) : undefined;
    if (problem) return t(problem);
    setFiles((current) => ({ ...current, [group]: next }));
    return undefined;
  };
  const handleDocuments = (group: 'evaluation' | 'legal') => (next: NplFile[]) => {
    const problem = changeDocuments(group, next);
    if (problem) toast.error(problem);
  };

  /** Values read from a document replace the entered ones; the creditor branch is looked up by its codes. */
  const applyOcr = async (job: OcrJob): Promise<OcrApplied> => {
    const read = collateralOcrValues(job.fields, {
      branchLocked,
      categories: tree.map((node) => node.cd),
      weightUnits: codes.wgtUntCd.map((option) => option.value),
      current: values,
    });
    setServerErrors({});
    setValues((current) => ({ ...current, ...read.values }));
    const found = read.branch
      ? await findCreditor(read.branch.bank, read.branch.branch)
      : undefined;
    if (found)
      setBranch({
        fnstCd: found.fnstCd,
        fnstNm: found.fnstNm,
        fnstBrnchCd: found.fnstBrnchCd,
        fnstBrnchNm: found.fnstBrnchNm,
      });
    const labels = collateralOcrLabels(t);
    const check = ocrReviewLabels(job, labels, COLLATERAL_OCR_LIST);
    // Codes without an active branch: the branch is still to be selected
    if (read.branch && !found) check.push(labels.FNST_BRNCH_NM);
    return {
      filled: filledCount(read.values) + (found ? 1 : 0),
      check: [...new Set([...check, ...read.undecided.map((key) => t(collateralLabelKey(key)))])],
      notes:
        read.assets > 1 ? [t('messages.ocr.manyCollaterals', { total: read.assets })] : undefined,
    };
  };

  // ── Validation (shown after the first [Register]) ──────────────────────────
  const isRequired = (key: CollateralFieldKey) => {
    if (key === 'crdCltCd' || key === 'cltrAstLclsfCd') return true;
    if (key === 'cltrAstTypeCd') return category !== OTHER_CATEGORY;
    return key === 'cltrAstLglSttsEtcCn' && values.cltrAstLglSttsCd === LEGAL_ETC;
  };
  const requiredMessage = (key: CollateralFieldKey) =>
    t('messages.npl.cicRequired', { item: t(collateralLabelKey(key)) });
  const fieldError = (key: CollateralFieldKey): string | undefined => {
    if (isRequired(key) && !values[key]?.trim()) return requiredMessage(key);
    if (
      key === 'mnftrYr' &&
      (isVehicle || isMachinery) &&
      values.mnftrYr &&
      !/^\d{4}$/.test(values.mnftrYr)
    ) {
      return t('messages.npl.cltrYear');
    }
    return undefined;
  };
  const shownError = (key: CollateralFieldKey) =>
    checked ? (fieldError(key) ?? serverErrors[key]) : undefined;

  const handleSubmit = async () => {
    setChecked(true);
    const invalid = (Object.keys(COLLATERAL_FIELDS) as CollateralFieldKey[]).some((key) =>
      fieldError(key),
    );
    if (invalid || !branch || branch.fnstCd == null) return;
    stored.current ??= toStoredFiles(asset);
    try {
      const result = await save.mutateAsync({
        cltrAstCd: asset?.cltrAstCd,
        request: toSaveRequest({
          values,
          branch: { ...branch, fnstCd: branch.fnstCd },
          jointBranch,
          jointCustomer,
          asset,
        }),
        files,
        stored: stored.current,
      });
      if (result.fileError) {
        // Stays open: [Edit] again retries the remaining files.
        toast.error(t('messages.npl.cltrFilesNotSaved', { error: result.fileError }));
        return;
      }
      onClose();
      if (!editing && result.createdYn === 'N') {
        dialog.info({ content: t('messages.npl.cltrOverwritten', { code: result.cltrAstCd }) });
      } else {
        toast.success(editing ? SYS_MESSAGES.updated : SYS_MESSAGES.registered);
      }
    } catch (error) {
      setServerErrors(apiValidationErrors(error) ?? {});
      toast.error(errorMessage(error));
    }
  };

  // ── Controls ───────────────────────────────────────────────────────────────
  const selectOptions = (key: CollateralFieldKey): CodeSelectOption[] => {
    switch (key) {
      case 'cltrAstLclsfCd':
        return toOptions(tree);
      case 'cltrAstTypeCd':
        return toOptions(childrenOf(tree, category));
      case 'cltrAstClsfCd':
        return toOptions(childrenOf(tree, category, type));
      case 'cltrAstDtlClsfCd':
        return toOptions(childrenOf(tree, category, type, subType));
      case 'cltTypCd':
      case 'acinspYn':
      case 'ownTypCd':
      case 'cltrAstLglSttsCd':
      case 'notarYn':
      case 'cltrRghtStngRegYn':
      case 'wgtUntCd':
        return codes[key];
      case 'mctpvCd':
        return (provinces.data ?? []).map((row) => ({ value: row.mctpvCd, label: row.mctpvNm }));
      case 'distCd':
        return values.mctpvCd
          ? (districts.data ?? []).map((row) => ({ value: row.distCd, label: row.distNm }))
          : [];
      default:
        return [];
    }
  };

  const renderControl = (key: CollateralFieldKey) => {
    const field: CollateralField = COLLATERAL_FIELDS[key];
    const value = values[key] ?? '';

    if (key === 'cltrAstCd')
      return <TextInput value={value || t('npl.collateral.autoNumbered')} disabled />;
    if (key === 'lat' || key === 'lng') {
      return (
        <TextInput value={value} placeholder={t('npl.collateral.autoFilledLocation')} disabled />
      );
    }
    if (field.type === 'select') {
      const options = selectOptions(key);
      return (
        <AppSelect<string>
          value={value || undefined}
          placeholder={t('npl.collateral.select')}
          allowClear
          showSearch={SEARCHABLE.has(key) ? { optionFilterProp: 'label' } : false}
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
    if (field.type === 'amount') {
      const withUnit = key === 'expcDspslAmt';
      return (
        <>
          <AmountInput
            value={value}
            currency={field.vnd ? 'VND' : (asset?.crncCd ?? 'VND')}
            alignRight={withUnit}
            onChange={(next) => change(key, next)}
          />
          {withUnit && <span className={shared.amountUnit}>VND</span>}
        </>
      );
    }
    if (key === 'cltrAstLglSttsEtcCn') {
      const enabled = values.cltrAstLglSttsCd === LEGAL_ETC;
      return (
        <TextInput
          value={enabled ? value : ''}
          disabled={!enabled}
          placeholder={t(enabled ? 'npl.collateral.enter' : 'npl.collateral.enterLegalEtc')}
          maxLength={field.max}
          onChange={(event) => change(key, event.target.value)}
        />
      );
    }
    const normalize = (entered: string) => {
      if (key === 'mnftrYr') return entered.replace(/\D/g, '');
      return key === 'ladr' ? entered.replace(',', '.').replace(/[^\d.]/g, '') : entered;
    };
    return (
      <>
        <TextInput
          value={value}
          disabled={key === 'crdCltCd' && codeLocked}
          placeholder={t('npl.collateral.enter')}
          maxLength={field.max}
          onChange={(event) => change(key, normalize(event.target.value))}
        />
        {key === 'daddr' && (
          <SysButton
            className={styles.addressButton}
            onClick={() => dialog.info({ content: t('messages.npl.cltrAddressUnavailable') })}
          >
            {t('npl.collateral.checkAddress')}
          </SysButton>
        )}
      </>
    );
  };

  const renderFields = (keys: CollateralFieldKey[], fullRow: CollateralFieldKey[] = []) =>
    keys.map((key) => {
      const { full }: CollateralField = COLLATERAL_FIELDS[key];
      return (
        <SysField
          key={key}
          label={<CollateralFieldLabel name={key} />}
          required={isRequired(key)}
          span={full || fullRow.includes(key) ? 'full' : 1}
          error={shownError(key)}
        >
          {renderControl(key)}
        </SysField>
      );
    });
  const renderGrid = (keys: CollateralFieldKey[], fullRow?: CollateralFieldKey[]) => (
    <SysFieldGrid labelWidth={NPL_LABEL_WIDTH}>{renderFields(keys, fullRow)}</SysFieldGrid>
  );

  /** Branches come from Finance Code Management, so they are picked in Creditor Search instead of typed. */
  const renderBranchInput = (
    value: string,
    target: BranchPicker,
    locked: boolean,
    onClear?: () => void,
  ) =>
    locked ? (
      <TextInput value={value || '-'} disabled />
    ) : (
      <TextInput
        readOnly={!onClear}
        value={value}
        placeholder={t('npl.collateral.select')}
        allowClear={Boolean(onClear)}
        // Not typed: only the clear icon changes it.
        onChange={(event) => !event.target.value && onClear?.()}
        onClick={() => setPicking(target)}
        suffix={<img src={searchIcon} alt="" width={16} height={16} />}
      />
    );

  return (
    <SysFormModal
      open
      title={t(editing ? 'npl.collateral.editTitle' : 'npl.collateral.registerTitle')}
      width={NPL_POPUP_WIDTH}
      submitText={t(editing ? 'common.edit' : 'common.register')}
      submitting={save.isPending}
      onSubmit={() => void handleSubmit()}
      onCancel={onClose}
    >
      <div className={shared.sections}>
        <OcrAutoFill
          confirmReplace={editing}
          unavailableMessage={t('messages.npl.cltrOcrUnavailable')}
          onAttach={(added) =>
            changeDocuments('legal', [...files.legal, ...added.map(toLocalFile)])
          }
          screenId={COLLATERAL_OCR_SCREEN}
          documents={collateralOcrDocuments(t)}
          onValues={applyOcr}
        />

        <SysFormSection title={t('npl.collateral.basicInformation')}>
          <SysFieldGrid labelWidth={NPL_LABEL_WIDTH}>
            {renderFields(['cltrAstCd', 'crdCltCd', 'lonCtrNum'])}
            <SysField
              label={t('npl.collateral.fields.branchCd')}
              required
              error={checked && branch?.fnstCd == null ? requiredMessage('branchCd') : undefined}
            >
              {renderBranchInput(
                branch ? String(branch.fnstBrnchCd) : '',
                'creditor',
                branchLocked,
              )}
            </SysField>
            {renderFields(['cltrCtrtNo', 'ctrtDt'], ['cltrCtrtNo', 'ctrtDt'])}
            <SysField label={t('npl.collateral.fields.branchNm')}>
              {renderBranchInput(
                [branch?.fnstNm, branch?.fnstBrnchNm].filter(Boolean).join(' - '),
                'creditor',
                branchLocked,
              )}
            </SysField>
            {renderFields(['cltrAstNm', 'cltrAstEngNm'], ['cltrAstEngNm'])}
          </SysFieldGrid>
        </SysFormSection>

        <SysFormSection title={t('npl.collateral.sections.classification')}>
          {renderGrid(CLASSIFICATION_FIELDS)}
        </SysFormSection>

        <SysFormSection title={t('npl.collateral.sections.value')}>
          <div className={shared.stack}>
            <SysFieldGrid labelWidth={NPL_LABEL_WIDTH}>
              {renderFields(VALUE_FIELDS)}
              <SysField label={t('npl.collateral.aiPrice')} span="full">
                <div className={styles.aiPrice}>
                  <span>-</span>
                  <SysButton
                    onClick={() =>
                      dialog.info({ content: t('messages.npl.cltrAiPriceUnavailable') })
                    }
                  >
                    {t('npl.collateral.calculateAiPrice')}
                  </SysButton>
                </div>
              </SysField>
            </SysFieldGrid>
            <NplFileSection
              title={t('npl.collateral.sections.evaluationFiles')}
              files={files.evaluation}
              onChange={handleDocuments('evaluation')}
            />
          </div>
        </SysFormSection>

        <SysFormSection title={t('npl.collateral.sections.rights')}>
          <SysFieldGrid labelWidth={NPL_LABEL_WIDTH}>
            {renderFields(
              [
                'ownNam',
                'ownTypCd',
                'cltrAstLglSttsCd',
                'cltrAstLglSttsEtcCn',
                'notarYn',
                'cltrRghtStngRegYn',
                'cltrAplcnScpCn',
              ],
              ['cltrAstLglSttsCd'],
            )}
            <SysField label={t('npl.collateral.fields.jointBranch')}>
              {renderBranchInput(
                [jointBranch?.fnstBrnchCd, jointBranch?.fnstBrnchNm].filter(Boolean).join(' '),
                'joint',
                false,
                () => setJointBranch(null),
              )}
            </SysField>
            <SysField label={t('npl.collateral.fields.jointCustomer')}>
              <TextInput
                value={jointCustomer.number}
                placeholder={t('npl.collateral.customerNo')}
                maxLength={100}
                onChange={(event) =>
                  setJointCustomer((current) => ({ ...current, number: event.target.value }))
                }
              />
              <TextInput
                value={jointCustomer.name}
                placeholder={t('npl.collateral.customerName')}
                maxLength={200}
                onChange={(event) =>
                  setJointCustomer((current) => ({ ...current, name: event.target.value }))
                }
              />
            </SysField>
          </SysFieldGrid>
        </SysFormSection>

        <SysFormSection title={t('npl.collateral.sections.location')}>
          {renderGrid(LOCATION_FIELDS)}
        </SysFormSection>
        {isVehicle && (
          <SysFormSection title={t('npl.collateral.sections.vehicle')}>
            {renderGrid(VEHICLE_FIELDS)}
          </SysFormSection>
        )}
        {isMachinery && (
          <SysFormSection title={t('npl.collateral.sections.machinery')}>
            {renderGrid(MACHINERY_FIELDS, ['mnftrNtnNm'])}
          </SysFormSection>
        )}

        <SysFormSection title={t('npl.collateral.sections.description')}>
          <SysFieldGrid columns={1} labelWidth={DESCRIPTION_LABEL_WIDTH}>
            {DESCRIPTION_FIELDS.map((key) => {
              const { max = 0 }: CollateralField = COLLATERAL_FIELDS[key];
              const value = values[key] ?? '';
              return (
                <SysField key={key} label={t(collateralLabelKey(key))} error={shownError(key)}>
                  <div className={styles.textArea}>
                    <TextArea
                      value={value}
                      placeholder={t('npl.collateral.enter')}
                      maxLength={max}
                      style={TEXT_AREA_STYLE}
                      onChange={(event) => change(key, event.target.value)}
                    />
                    <div className={styles.count}>
                      <strong>
                        {value.length.toLocaleString('en-US')} / {max.toLocaleString('en-US')}
                      </strong>{' '}
                      {t('content.characters')}
                    </div>
                  </div>
                </SysField>
              );
            })}
          </SysFieldGrid>
        </SysFormSection>

        <SysFormSection title={t('npl.collateral.sections.link')}>
          <LinkedNplTable npls={asset?.linkedNpls} />
          <div className={styles.guide}>{t('messages.npl.cltrLinkGuide')}</div>
        </SysFormSection>

        <MediaSection
          files={files.media}
          onChange={(media) => setFiles((current) => ({ ...current, media }))}
        />
        <NplFileSection
          title={t('npl.collateral.sections.legalDocuments')}
          hint={t('messages.npl.cltrLegalGuide')}
          files={files.legal}
          onChange={handleDocuments('legal')}
        />
      </div>

      {picking && (
        <CreditorSearchPopup
          linkedBranchCd={
            String((picking === 'creditor' ? branch : jointBranch)?.fnstBrnchCd ?? '') || undefined
          }
          onClose={() => setPicking(null)}
          onSelect={(picked) => {
            const next: BranchValue = {
              fnstCd: picked.fnstCd,
              fnstNm: picked.fnstNm,
              fnstBrnchCd: picked.fnstBrnchCd,
              fnstBrnchNm: picked.fnstBrnchNm,
            };
            if (picking === 'creditor') setBranch(next);
            else setJointBranch(next);
            setPicking(null);
          }}
        />
      )}
    </SysFormModal>
  );
}
