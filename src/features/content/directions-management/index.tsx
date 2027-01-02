import { useState } from 'react';
import i18n from '@/lib/i18n';
import { useTranslation } from 'react-i18next';
import { z } from 'zod';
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

const getTitle = () => i18n.t('content.directionsManagement');
const getBreadcrumb = () => [
  i18n.t('content.contentManagement'),
  i18n.t('content.aboutVamcManagement'),
  getTitle(),
];

type FieldKey = keyof AboutDirectionsRequest;
type FormState = Record<FieldKey, string>;

const getFields = (): { key: FieldKey; label: string; required?: boolean }[] => [
  { key: 'addressVn', label: i18n.t('content.addressVn'), required: true },
  { key: 'addressEn', label: i18n.t('content.addressEn') },
  { key: 'mapLocation', label: i18n.t('content.mapLocation'), required: true },
  { key: 'phone', label: i18n.t('content.phone'), required: true },
  { key: 'email', label: i18n.t('common.email'), required: true },
  { key: 'businessHoursVn', label: i18n.t('content.businessHoursVn'), required: true },
  { key: 'businessHoursEn', label: i18n.t('content.businessHoursEn') },
  { key: 'closedDaysVn', label: i18n.t('content.closedDaysVn') },
  { key: 'closedDaysEn', label: i18n.t('content.closedDaysEn') },
];
const getFieldByKey = () =>
  Object.fromEntries(getFields().map((f) => [f.key, f])) as Record<
    FieldKey,
    ReturnType<typeof getFields>[number]
  >;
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
const EMAIL = z.email();
// Allow international prefixes, local formatting and optional extensions.
const PHONE_PATTERN = /^\+?\d(?:[\s./-]*\d)*(?:\s*(?:ext\.?|x|#)\s*\d+)?$/i;

function isValidPhone(value: string) {
  const number = value.replace(/\((\+?\d[\d\s./-]*)\)/g, '$1');
  return PHONE_PATTERN.test(number);
}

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
  const { data, isFetching, isError } = useAboutDirections();

  return (
    <SysPage>
      <SysTitleBar title={getTitle()} breadcrumb={getBreadcrumb()} />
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

  const patch = (key: FieldKey, value: string) => {
    setValues((prev) => ({ ...prev, [key]: value }));
    clearError(key);
  };

  const withinLimit = (key: FieldKey, value: string) => {
    const max = MAX_LENGTH[key];
    if (value.length <= max) return true;
    setError(key, t('messages.content.directions.maxLength', { max }));
    return false;
  };

  const findLocation = () => {
    const query = values.mapLocation.trim() || values.addressVn.trim();
    if (!query) {
      setError('mapLocation', t('messages.content.directions.mapLocationRequired'));
      return;
    }
    if (!withinLimit('mapLocation', query)) return;
    if (!values.mapLocation.trim()) patch('mapLocation', query);
    // Reload the frame even when the same location is requested again.
    setPreview((prev) => ({ query, revision: prev.revision + 1 }));
    toast.info(t('messages.content.directions.searching', { query }));
  };

  const validate = (): boolean => {
    clearAll();
    let valid = true;
    getFields().forEach(({ key, label, required }) => {
      if (required && !values[key].trim()) {
        setError(key, t('messages.sys.fieldRequired', { label }));
        valid = false;
      }
      if (!withinLimit(key, values[key].trim())) valid = false;
    });
    if (values.phone.trim() && !isValidPhone(values.phone.trim())) {
      setError('phone', t('messages.content.directions.phoneInvalid'));
      valid = false;
    }
    if (values.email.trim() && !EMAIL.safeParse(values.email.trim()).success) {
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

  const input = (key: FieldKey, label: string) => (
    <TextInput
      aria-label={label}
      value={values[key]}
      maxLength={MAX_LENGTH[key]}
      disabled={!canWrite}
      onChange={(e) => patch(key, e.target.value)}
    />
  );

  const field = (key: FieldKey) => {
    const { label, required } = getFieldByKey()[key];
    return (
      <SysField key={key} label={label} required={required} error={errors[key]}>
        {input(key, label)}
      </SysField>
    );
  };

  return (
    <>
      <form noValidate onSubmit={(e) => e.preventDefault()}>
        <SysFieldGrid columns={1} labelWidth={150}>
          {field('addressVn')}
          {field('addressEn')}
          <SysField label={t('content.mapLocation')} required error={errors.mapLocation}>
            {input('mapLocation', t('content.mapLocation'))}
            {canWrite && <SysButton onClick={findLocation}>{t('content.findLocation')}</SysButton>}
          </SysField>
          <SysField label={t('content.mapPreview')}>
            <div className={styles.mapPreview}>
              {preview.query ? (
                <iframe
                  key={preview.revision}
                  className={styles.mapFrame}
                  title={t('content.googleMapPreview')}
                  src={mapEmbedUrl(preview.query)}
                  referrerPolicy="strict-origin-when-cross-origin"
                />
              ) : (
                <div className={styles.mapEmpty}>
                  <FileImageOutlined className={styles.mapEmptyIcon} />
                  <span>{t('content.googleMapPreview1Pin')}</span>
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
