import { useMemo, useState } from 'react';
import i18n from '@/lib/i18n';
import { useTranslation } from 'react-i18next';
import type { TFunction } from 'i18next';
import { Controller, useForm, useWatch } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { fileX } from '@/assets/images';
import LoadingSpinner from '@/components/common/loading/LoadingSpinner';
import { useMenuPermission } from '@/hooks/use-menu-permission';
import { useNotify } from '@/hooks/use-notify';
import { SITE_DISPLAY_ERRORS } from '@/api/contents/site-display-api';
import type { LogoSetting } from '@/api/contents/site-display-api';
import { SysButton, SysPage, SysTitleBar } from '@/components/common/sys-ui/SysListUi';
import { SysField, SysFieldGrid } from '@/components/common/sys-ui/SysFormUi';
import { apiErrorCode, apiValidationErrors, errorMessage } from '@/utils/system-utils';
import { isValidContentFile } from '../_shared/content-validation';
import { useAttachmentPreview, useLocalFileUrl } from '../_shared/use-content-files';
import ImageUploadField, { ImageFilePicker } from '../banner-management/ImageUploadField';
import { useCurrentLogo, useSaveLogo, useUploadLogoImage } from './use-logos';
import styles from './logo-management.module.scss';

const getTitle = () => i18n.t('content.logoManagement');
const getBreadcrumb = () => [
  i18n.t('content.contentManagement'),
  i18n.t('content.siteDisplayManagement'),
  getTitle(),
];

const LOGO_EXTENSIONS = ['png', 'svg'];
const FAVICON_EXTENSIONS = ['ico', 'png'];
const LOGO_MAX_BYTES = 2 * 1024 * 1024;

function createLogoSchema(t: TFunction) {
  return z.object({
    imageFileId: z.string().min(1, t('messages.content.logo.required')),
  });
}

type LogoFormValues = z.infer<ReturnType<typeof createLogoSchema>>;

export default function LogoManagement() {
  const { t } = useTranslation();
  const { data, isFetching, isError } = useCurrentLogo();

  return (
    <SysPage>
      <SysTitleBar title={getTitle()} breadcrumb={getBreadcrumb()} />
      {data ? (
        <LogoForm key={data.logoId ?? 'new'} logo={data} />
      ) : (
        <LoadingSpinner spinning={isFetching}>
          <div className={styles.loading}>
            {isError ? t('messages.content.logo.loadFailed') : null}
          </div>
        </LoadingSpinner>
      )}
    </SysPage>
  );
}

function LogoPreview({
  label,
  src,
  variant,
  onInvalid,
}: {
  label: string;
  src: string | null;
  variant: 'header' | 'footer' | 'favicon';
  onInvalid?: () => void;
}) {
  const { t } = useTranslation();
  return (
    <SysField label={label}>
      <div className={styles.preview} data-variant={variant} data-empty={src ? undefined : true}>
        {src ? (
          <img
            src={src}
            alt={label}
            className={styles.previewImage}
            onError={onInvalid}
            onLoad={({ currentTarget }) => {
              if (
                variant === 'favicon' &&
                currentTarget.naturalWidth !== currentTarget.naturalHeight
              ) {
                onInvalid?.();
              }
            }}
          />
        ) : (
          <span className={styles.previewEmpty}>
            <img src={fileX} alt="" className={styles.previewIcon} />
            {variant === 'header'
              ? t('messages.content.logo.emptyPreview')
              : t('messages.content.logo.noPreview')}
          </span>
        )}
      </div>
    </SysField>
  );
}

function LocalLogoFields({
  variant,
  disabled,
}: {
  variant: 'footer' | 'favicon';
  disabled: boolean;
}) {
  const { t } = useTranslation();
  const [file, setFile] = useState<File>();
  const [invalid, setInvalid] = useState(false);
  const preview = useLocalFileUrl(file);
  const favicon = variant === 'favicon';
  const extensions = favicon ? FAVICON_EXTENSIONS : LOGO_EXTENSIONS;
  const invalidMessage = favicon
    ? t('messages.content.logo.invalidFavicon')
    : t('messages.content.logo.invalidImage');

  const rejectFile = () => {
    setFile(undefined);
    setInvalid(true);
  };

  return (
    <>
      <LogoPreview
        label={favicon ? t('content.currentFavicon') : t('content.currentFooterLogo')}
        src={preview}
        variant={variant}
        onInvalid={rejectFile}
      />
      <SysField
        label={favicon ? t('content.faviconFile') : t('content.footerLogoFile')}
        required
        hint={
          favicon ? t('messages.content.logo.faviconHint') : t('messages.content.logo.footerHint')
        }
        error={invalid ? invalidMessage : undefined}
      >
        <ImageFilePicker
          fileName={file?.name ?? ''}
          extensions={extensions}
          disabled={disabled}
          buttonLabel={t('messages.content.logo.chooseFile')}
          onPick={(picked) => {
            if (!isValidContentFile(picked, extensions, favicon ? undefined : LOGO_MAX_BYTES)) {
              rejectFile();
              return;
            }
            setInvalid(false);
            setFile(picked);
          }}
        />
      </SysField>
    </>
  );
}

function LogoForm({ logo }: { logo: LogoSetting }) {
  const { t } = useTranslation();
  const { canWrite } = useMenuPermission();
  const { toast } = useNotify();
  const save = useSaveLogo();
  const upload = useUploadLogoImage();
  const schema = useMemo(() => createLogoSchema(t), [t]);

  const {
    control,
    handleSubmit,
    setError,
    clearErrors,
    formState: { errors },
  } = useForm<LogoFormValues>({
    resolver: zodResolver(schema),
    defaultValues: {
      imageFileId: logo.imageFileId ?? '',
    },
  });

  const imageFileId = useWatch({ control, name: 'imageFileId' });
  const preview = useAttachmentPreview(imageFileId);

  const onValidSubmit = async (values: LogoFormValues) => {
    try {
      await save.mutateAsync(values.imageFileId);
      toast.success(t('messages.content.logo.headerSaved'));
    } catch (e) {
      if (apiErrorCode(e) === SITE_DISPLAY_ERRORS.logoImageInvalid) {
        setError('imageFileId', {
          type: 'server',
          message: t('messages.content.logo.invalidImage'),
        });
        return;
      }
      const validation = apiValidationErrors(e);
      if (validation?.imageFileId) {
        setError('imageFileId', { type: 'server', message: validation.imageFileId });
        return;
      }
      toast.error(errorMessage(e));
    }
  };

  return (
    <form noValidate onSubmit={(e) => e.preventDefault()}>
      <SysFieldGrid columns={1} labelWidth={180}>
        <LogoPreview label={t('content.currentLogo')} src={preview} variant="header" />
        <SysField
          label={t('content.logoFile')}
          required
          error={errors.imageFileId?.message}
          hint={t('messages.content.logo.imageHint')}
        >
          <Controller
            name="imageFileId"
            control={control}
            render={({ field }) => (
              <ImageUploadField
                fileUnqId={field.value}
                initialFileName={logo.imageFileName}
                extensions={LOGO_EXTENSIONS}
                maxBytes={LOGO_MAX_BYTES}
                invalidMessage={t('messages.content.logo.invalidImage')}
                disabled={!canWrite || save.isPending}
                upload={upload.mutateAsync}
                uploading={upload.isPending}
                onUploaded={(id) => {
                  field.onChange(id);
                  clearErrors('imageFileId');
                }}
                onError={(message) => setError('imageFileId', { type: 'manual', message })}
              />
            )}
          />
        </SysField>
        <LocalLogoFields variant="footer" disabled={!canWrite} />
        <LocalLogoFields variant="favicon" disabled={!canWrite} />
      </SysFieldGrid>
      <p className={styles.notice}>{t('messages.content.logo.previewOnly')}</p>
      {canWrite && (
        <div className={styles.footer}>
          <SysButton
            look="primary"
            loading={save.isPending}
            disabled={upload.isPending || (!!imageFileId && imageFileId === logo.imageFileId)}
            onClick={() => void handleSubmit(onValidSubmit)()}
          >
            {t('messages.content.logo.saveHeader')}
          </SysButton>
        </div>
      )}
    </form>
  );
}
