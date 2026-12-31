import { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import type { TFunction } from 'i18next';
import { Controller, useForm, useWatch } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { fileX } from '@/assets/images';
import Popup from '@/components/common/popup/Popup';
import AppSelect from '@/components/inputs/AppSelect';
import Spinbox from '@/components/inputs/Spinbox';
import TextInput from '@/components/inputs/TextInput';
import { useNotify } from '@/hooks/use-notify';
import { BANNER_ERRORS } from '@/api/contents/banner-api';
import type { Banner, BannerPosition, BannerRequest } from '@/api/contents/banner-api';
import { SysField, SysFieldGrid, SysFormModal } from '@/components/common/sys-ui/SysFormUi';
import { SysButton } from '@/components/common/sys-ui/SysListUi';
import { SYS_MESSAGES } from '@/config/sys-messages';
import { apiErrorCode, apiValidationErrors, errorMessage } from '@/utils/system-utils';
import { useAttachmentPreview } from '../_shared/use-content-files';
import ImageUploadField from './ImageUploadField';
import {
  BANNER_HOME_POSITION,
  BANNER_IMAGE_EXTENSIONS,
  BANNER_IMAGE_MAX_BYTES,
  BANNER_TITLE_MAX,
} from './banner-constants';
import { useDeleteBanners, useSaveBanner, useUploadBannerImage } from './use-banners';
import styles from './banner-management.module.scss';

// Banner Management - Register / Edit popup (VPA070601P01).

interface BannerModalProps {
  /** null = register. */
  banner: Banner | null;
  positions: BannerPosition[];
  canWrite: boolean;
  onClose: () => void;
}

function createBannerSchema(maxOrder: number, t: TFunction) {
  const required = (label: string) => t('messages.sys.fieldRequired', { label });
  return z.object({
    positionId: z.string().min(1, required(t('content.bannerLocation'))),
    title: z
      .string()
      .trim()
      .min(1, required(t('messages.content.banner.fieldTitle')))
      .max(BANNER_TITLE_MAX, t('messages.content.banner.titleMax', { max: BANNER_TITLE_MAX })),
    imageFileId: z.string().min(1, required(t('messages.content.banner.fieldImage'))),
    order: z
      .number()
      .int(t('messages.content.banner.orderInt'))
      .min(1, t('messages.content.banner.orderMin'))
      .max(maxOrder, t('messages.content.banner.orderMax', { max: maxOrder }))
      .nullable()
      .transform((value, ctx) => {
        if (value === null) {
          ctx.addIssue({
            code: 'custom',
            message: required(t('messages.content.banner.fieldOrder')),
          });
          return z.NEVER;
        }
        return value;
      }),
  });
}

type BannerSchema = ReturnType<typeof createBannerSchema>;
type BannerFormInput = z.input<BannerSchema>;
type BannerFormOutput = z.output<BannerSchema>;

const BANNER_FIELD_MAP: Record<string, keyof BannerFormInput> = {
  positionId: 'positionId',
  title: 'title',
  imageFileId: 'imageFileId',
  order: 'order',
};

export default function BannerModal({ banner, positions, canWrite, onClose }: BannerModalProps) {
  const { t } = useTranslation();
  const isCreate = banner === null;
  const { toast } = useNotify();
  const [confirmDeleteOpen, setConfirmDeleteOpen] = useState(false);
  const saveBanner = useSaveBanner();
  const deleteBanners = useDeleteBanners();
  const uploadImage = useUploadBannerImage();

  const fieldsDisabled = !canWrite;
  const home = positions.find((p) => p.positionId === BANNER_HOME_POSITION);
  const initialPosition = banner?.positionId ?? positions.find((p) => !p.full)?.positionId ?? '';
  const maxOrder = Math.max(1, (home?.count ?? 0) + (isCreate ? 1 : 0));
  const schema = useMemo(() => createBannerSchema(maxOrder, t), [maxOrder, t]);

  const {
    control,
    handleSubmit,
    setValue,
    setError,
    clearErrors,
    formState: { errors },
  } = useForm<BannerFormInput, unknown, BannerFormOutput>({
    resolver: zodResolver(schema),
    defaultValues: {
      positionId: initialPosition,
      title: banner?.title ?? '',
      imageFileId: banner?.imageFileId ?? '',
      order: initialPosition === BANNER_HOME_POSITION ? (banner?.order ?? maxOrder) : 1,
    },
  });

  const [title, imageFileId, positionId] = useWatch({
    control,
    name: ['title', 'imageFileId', 'positionId'],
  });
  const isHome = positionId === BANNER_HOME_POSITION;
  const preview = useAttachmentPreview(imageFileId);

  const onValidSubmit = async (values: BannerFormOutput) => {
    const request: BannerRequest = {
      positionId: values.positionId,
      title: values.title,
      order: values.positionId === BANNER_HOME_POSITION ? values.order : 1,
      imageFileId: values.imageFileId,
    };
    try {
      await saveBanner.mutateAsync({ bannerId: banner?.bannerId ?? null, request });
      toast.success(isCreate ? SYS_MESSAGES.registered : SYS_MESSAGES.updated);
      onClose();
    } catch (e) {
      const code = apiErrorCode(e);
      if (code === BANNER_ERRORS.imageInvalid) {
        setError('imageFileId', {
          type: 'server',
          message: t('messages.content.banner.invalidImage'),
        });
        return;
      }
      if (code === BANNER_ERRORS.orderOutOfRange) {
        setError('order', { type: 'server', message: errorMessage(e) });
        return;
      }
      const validation = apiValidationErrors(e);
      if (validation) {
        let mapped = false;
        Object.entries(validation).forEach(([field, message]) => {
          const key = BANNER_FIELD_MAP[field];
          if (key) {
            setError(key, { type: 'server', message });
            mapped = true;
          }
        });
        if (mapped) return;
      }
      toast.error(errorMessage(e));
    }
  };

  const handleConfirmDelete = async () => {
    if (!banner) return;
    try {
      await deleteBanners.mutateAsync([banner.bannerId]);
      toast.success(SYS_MESSAGES.deleted);
      setConfirmDeleteOpen(false);
      onClose();
    } catch (e) {
      toast.error(errorMessage(e));
    }
  };

  return (
    <>
      <SysFormModal
        open
        width={1200}
        title={isCreate ? t('content.registerBanner') : t('content.editBanner')}
        submitText={isCreate ? t('common.register') : t('common.edit')}
        onSubmit={canWrite ? () => void handleSubmit(onValidSubmit)() : undefined}
        submitting={saveBanner.isPending}
        submitDisabled={
          uploadImage.isPending ||
          !positions.some((p) => p.positionId === positionId && (!isCreate || !p.full))
        }
        onCancel={onClose}
        notice={t('messages.content.banner.imageHint')}
        leftActions={
          !isCreate &&
          canWrite && (
            <SysButton
              look="danger"
              loading={deleteBanners.isPending}
              onClick={() => setConfirmDeleteOpen(true)}
            >
              {t('common.delete')}
            </SysButton>
          )
        }
      >
        <SysFieldGrid columns={1}>
          <SysField label={t('content.bannerLocation')} required error={errors.positionId?.message}>
            <Controller
              name="positionId"
              control={control}
              render={({ field }) => (
                <AppSelect
                  value={field.value}
                  disabled={fieldsDisabled || !isCreate}
                  options={positions.map((p) => ({
                    value: p.positionId,
                    label: p.positionName,
                    disabled: p.full,
                  }))}
                  onChange={(id: string) => {
                    field.onChange(id);
                    setValue('order', id === BANNER_HOME_POSITION ? maxOrder : 1);
                    clearErrors(['positionId', 'order']);
                  }}
                />
              )}
            />
          </SysField>
          <SysField label={t('content.bannerTitle')} required error={errors.title?.message}>
            <Controller
              name="title"
              control={control}
              render={({ field }) => (
                <TextInput
                  value={field.value}
                  placeholder={t('content.enterTheTitle')}
                  maxLength={BANNER_TITLE_MAX}
                  disabled={fieldsDisabled}
                  onChange={field.onChange}
                  onBlur={field.onBlur}
                />
              )}
            />
          </SysField>
          <SysField label={t('content.bannerImage')} required error={errors.imageFileId?.message}>
            <Controller
              name="imageFileId"
              control={control}
              render={({ field }) => (
                <ImageUploadField
                  fileUnqId={field.value}
                  initialFileName={banner?.imageFileName}
                  extensions={BANNER_IMAGE_EXTENSIONS}
                  maxBytes={BANNER_IMAGE_MAX_BYTES}
                  invalidMessage={t('messages.content.banner.invalidImage')}
                  disabled={fieldsDisabled}
                  upload={uploadImage.mutateAsync}
                  uploading={uploadImage.isPending}
                  onUploaded={(uploadedId) => {
                    field.onChange(uploadedId);
                    clearErrors('imageFileId');
                  }}
                  onError={(message) => setError('imageFileId', { type: 'manual', message })}
                />
              )}
            />
          </SysField>
          <SysField label={t('content.bannerPreview')}>
            <div className={styles.preview} data-empty={preview ? undefined : true}>
              {preview ? (
                <img src={preview} alt={title} className={styles.previewImage} />
              ) : (
                <span className={styles.previewEmpty}>
                  <img src={fileX} alt="" className={styles.previewIcon} />
                  {t('messages.content.banner.noImageAttached')}
                </span>
              )}
            </div>
          </SysField>
          <SysField label={t('content.displayOrder')} required error={errors.order?.message}>
            <div className={styles.orderBox}>
              <Controller
                name="order"
                control={control}
                render={({ field }) => (
                  <Spinbox
                    value={field.value}
                    min={1}
                    max={isHome ? maxOrder : 1}
                    precision={0}
                    disabled={fieldsDisabled || !isHome}
                    onChange={field.onChange}
                    onBlur={field.onBlur}
                  />
                )}
              />
            </div>
          </SysField>
        </SysFieldGrid>
      </SysFormModal>
      {banner && (
        <Popup
          open={confirmDeleteOpen}
          status="confirm"
          confirmText={t('messages.dialog.confirm')}
          cancelText={t('messages.dialog.cancel')}
          confirmLoading={deleteBanners.isPending}
          mask={{ closable: false }}
          onConfirm={() => void handleConfirmDelete()}
          onCancel={() => {
            if (!deleteBanners.isPending) setConfirmDeleteOpen(false);
          }}
        >
          {t('messages.content.banner.confirmDelete')}
        </Popup>
      )}
    </>
  );
}
