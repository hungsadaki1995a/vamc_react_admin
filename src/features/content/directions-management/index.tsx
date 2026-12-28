import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { FileImageOutlined } from '@ant-design/icons';
import LoadingSpinner from '@/components/common/loading/LoadingSpinner';
import TextInput from '@/components/inputs/TextInput';
import { useMenuPermission } from '@/hooks/use-menu-permission';
import { useNotify } from '@/hooks/use-notify';
import type { AboutDirections, AboutDirectionsRequest } from '@/api/contents/about-page-api';
import { SysButton, SysPage, SysTitleBar } from '@/components/common/sys-ui/SysListUi';
import { SysField, SysFieldGrid } from '@/components/common/sys-ui/SysFormUi';
import { SYS_MESSAGES } from '@/config/sys-messages';
import { errorMessage } from '@/utils/system-utils';
import { useFieldErrors } from '@/hooks/use-field-errors';
import { useAboutDirections, useSaveAboutDirections } from './use-directions';
import styles from './directions-management.module.scss';

// Directions Management (VPA07100301): address, map, contact and business hours of user About > Directions.
// EN values fall back to VN on the user EN screen; empty closed days are not shown there.
// [Find Location] shows the entered location on Google Maps (1 pin); "latitude,longitude" also moves the user map pin.

type FieldKey = keyof AboutDirectionsRequest;
type FormState = Record<FieldKey, string>;

const REQUIRED_FIELDS: FieldKey[] = [
  'addressVn',
  'mapLocation',
  'phone',
  'email',
  'businessHoursVn',
];
const MAX_LENGTH: Record<FieldKey, number> = {
  addressVn: 500,
  addressEn: 500,
  mapLocation: 256,
  phone: 50,
  email: 256,
  businessHoursVn: 200,
  businessHoursEn: 200,
  closedDaysVn: 200,
  closedDaysEn: 200,
};
const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function toState(d: AboutDirections): FormState {
  return {
    addressVn: d.addressVn ?? '',
    addressEn: d.addressEn ?? '',
    mapLocation: d.mapLocation ?? d.coordinates ?? '',
    phone: d.phone ?? '',
    email: d.email ?? '',
    businessHoursVn: d.businessHoursVn ?? '',
    businessHoursEn: d.businessHoursEn ?? '',
    closedDaysVn: d.closedDaysVn ?? '',
    closedDaysEn: d.closedDaysEn ?? '',
  };
}

function toRequest(values: FormState): AboutDirectionsRequest {
  const optional = (v: string) => v.trim() || undefined;
  return {
    addressVn: values.addressVn.trim(),
    addressEn: optional(values.addressEn),
    mapLocation: values.mapLocation.trim(),
    phone: values.phone.trim(),
    email: values.email.trim(),
    businessHoursVn: values.businessHoursVn.trim(),
    businessHoursEn: optional(values.businessHoursEn),
    closedDaysVn: optional(values.closedDaysVn),
    closedDaysEn: optional(values.closedDaysEn),
  };
}

/** Google Maps embed (no API key) centred on the query with one pin. */
function mapEmbedUrl(query: string): string {
  return `https://www.google.com/maps?q=${encodeURIComponent(query)}&z=16&output=embed`;
}

export default function DirectionsManagement() {
  const { t } = useTranslation();
  const title = t('messages.content.directions.title');
  const { data, isFetching, isError } = useAboutDirections();

  return (
    <SysPage>
      <SysTitleBar
        title={title}
        breadcrumb={[
          t('messages.content.about.contentManagement'),
          t('messages.content.about.aboutManagement'),
          title,
        ]}
      />
      {data ? (
        <DirectionsForm key={data.pstNo ?? 'new'} directions={data} />
      ) : (
        <LoadingSpinner spinning={isFetching}>
          <div className={styles.loading}>
            {isError ? t('messages.content.directions.loadFailed') : null}
          </div>
        </LoadingSpinner>
      )}
    </SysPage>
  );
}

function DirectionsForm({ directions }: { directions: AboutDirections }) {
  const { t } = useTranslation();
  const { canWrite } = useMenuPermission();
  const { toast } = useNotify();
  const save = useSaveAboutDirections();
  const { errors, setError, clearError, clearAll, applyApiError } = useFieldErrors<FieldKey>();
  const [values, setValues] = useState<FormState>(() => toState(directions));
  // Location shown in the preview; set on load and by [Find Location]
  const [preview, setPreview] = useState(() => ({ query: values.mapLocation.trim(), revision: 0 }));
  const fieldLabel = (key: FieldKey) => t(`messages.content.directions.${key}`);

  const patch = (key: FieldKey, value: string) => {
    setValues((prev) => ({ ...prev, [key]: value }));
    clearError(key);
  };

  const findLocation = () => {
    const query = values.mapLocation.trim() || values.addressVn.trim();
    if (!query) {
      setError('mapLocation', t('messages.content.directions.mapLocationRequired'));
      return;
    }
    if (!values.mapLocation.trim()) patch('mapLocation', query);
    // A repeated search must also reload a previously blocked or failed frame.
    setPreview((prev) => ({ query, revision: prev.revision + 1 }));
    toast.info(t('messages.content.directions.searching', { query }));
  };

  const validate = (): boolean => {
    clearAll();
    let valid = true;
    REQUIRED_FIELDS.forEach((key) => {
      if (!values[key].trim()) {
        setError(key, t('messages.sys.fieldRequired', { label: fieldLabel(key) }));
        valid = false;
      }
    });
    if (values.email.trim() && !EMAIL_PATTERN.test(values.email.trim())) {
      setError('email', t('messages.content.directions.emailInvalid'));
      valid = false;
    }
    return valid;
  };

  const submit = async () => {
    if (!validate()) return;
    try {
      await save.mutateAsync(toRequest(values));
      toast.success(SYS_MESSAGES.updated);
    } catch (error) {
      if (!applyApiError(error)) toast.error(errorMessage(error));
    }
  };

  const input = (key: FieldKey) => (
    <TextInput
      aria-label={fieldLabel(key)}
      value={values[key]}
      maxLength={MAX_LENGTH[key]}
      disabled={!canWrite}
      onChange={(e) => patch(key, e.target.value)}
    />
  );

  const field = (key: FieldKey) => (
    <SysField
      key={key}
      label={fieldLabel(key)}
      required={REQUIRED_FIELDS.includes(key)}
      error={errors[key]}
    >
      {input(key)}
      {key === 'mapLocation' && canWrite && (
        <SysButton onClick={findLocation}>
          {t('messages.content.directions.findLocation')}
        </SysButton>
      )}
    </SysField>
  );

  return (
    <>
      <form noValidate onSubmit={(e) => e.preventDefault()}>
        <SysFieldGrid columns={1} labelWidth={150}>
          {field('addressVn')}
          {field('addressEn')}
          {field('mapLocation')}
          <SysField label={t('messages.content.directions.mapPreview')}>
            <div className={styles.mapPreview}>
              {preview.query ? (
                <iframe
                  className={styles.mapFrame}
                  key={preview.revision}
                  title={t('messages.content.directions.mapPreview')}
                  src={mapEmbedUrl(preview.query)}
                  referrerPolicy="strict-origin-when-cross-origin"
                />
              ) : (
                <div className={styles.mapEmpty}>
                  <FileImageOutlined className={styles.mapEmptyIcon} />
                  <span>{t('messages.content.directions.emptyPreview')}</span>
                </div>
              )}
            </div>
          </SysField>
          {field('phone')}
          {field('email')}
          {field('businessHoursVn')}
          {field('businessHoursEn')}
          {field('closedDaysVn')}
          {field('closedDaysEn')}
        </SysFieldGrid>
      </form>
      {canWrite && (
        <div className={styles.footer}>
          <SysButton look="primary" loading={save.isPending} onClick={submit}>
            {t('common.save')}
          </SysButton>
        </div>
      )}
    </>
  );
}
