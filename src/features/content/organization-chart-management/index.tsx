import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Controller, useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { useMenuPermission } from '@/hooks/use-menu-permission';
import { useNotify } from '@/hooks/use-notify';
import { ABOUT_PAGE_ERRORS } from '@/api/contents/about-page-api';
import type { AboutOrgChart } from '@/api/contents/about-page-api';
import { ApiError } from '@/lib/api/error';
import { SysButton, SysPage, SysTitleBar } from '@/components/common/sys-ui/SysListUi';
import { SysField, SysFieldGrid } from '@/components/common/sys-ui/SysFormUi';
import { SYS_MESSAGES } from '@/config/sys-messages';
import { apiErrorCode, apiValidationErrors, errorMessage } from '@/utils/system-utils';
import RichTextEditor from '../_shared/RichTextEditor';
import { originalFileName } from '../_shared/use-content-files';
import { isValidChartImage } from './chart-image';
import ChartImageField from './ChartImageField';
import {
  useAboutOrgChart,
  useImagePreviewUrl,
  useSaveAboutOrgChart,
  useUploadChartImage,
} from './use-organization-chart';
import styles from './organization-chart-management.module.scss';

// Organization Chart Management (VPA07100101): chart images and body of user About > About VAMC >
// Organization Chart (VPW03010601). Image (VN) and Body (VN) are required; EN values fall back to VN there.

type ImageKey = 'chartImageVnFileId' | 'chartImageEnFileId';
interface ImageInfo {
  name: string;
  fileSeq?: number;
}

function savedImageInfo(file: AboutOrgChart['chartImageVn']): ImageInfo {
  return { name: file?.fileNm ? originalFileName(file.fileNm) : '', fileSeq: file?.fileSeq };
}

// Translate local errors at render time so switching languages preserves the draft and its errors.
const orgChartSchema = z.object({
  chartImageVnFileId: z.string().min(1, 'imageVnRequired'),
  chartImageEnFileId: z.string(),
  bodyVn: z.string().trim().min(1, 'bodyVnRequired'),
  bodyEn: z.string(),
});

type OrgChartFormValues = z.infer<typeof orgChartSchema>;

export default function OrganizationChartManagement() {
  const { t } = useTranslation();
  const { data, isError } = useAboutOrgChart();
  const title = t('messages.content.orgChart.title');

  return (
    <SysPage>
      <SysTitleBar
        title={title}
        breadcrumb={[
          t('messages.content.orgChart.contentManagement'),
          t('messages.content.orgChart.aboutManagement'),
          title,
        ]}
      />
      {data ? (
        <OrgChartForm key={data.pstNo ?? 'new'} chart={data} />
      ) : isError ? (
        <div>{t('messages.content.orgChart.loadFailed')}</div>
      ) : null}
    </SysPage>
  );
}

function OrgChartForm({ chart }: { chart: AboutOrgChart }) {
  const { t } = useTranslation();
  const { canWrite } = useMenuPermission();
  const { toast } = useNotify();
  const save = useSaveAboutOrgChart();
  const upload = useUploadChartImage();
  const preview = useImagePreviewUrl();
  const [images, setImages] = useState<Record<ImageKey, ImageInfo>>(() => ({
    chartImageVnFileId: savedImageInfo(chart.chartImageVn),
    chartImageEnFileId: savedImageInfo(chart.chartImageEn),
  }));
  const imageVnLabel = t('messages.content.orgChart.chartImage', { lang: 'VN' });
  const imageEnLabel = t('messages.content.orgChart.chartImage', { lang: 'EN' });
  const bodyVnLabel = t('messages.content.orgChart.body', { lang: 'VN' });
  const bodyEnLabel = t('messages.content.orgChart.body', { lang: 'EN' });

  const {
    control,
    handleSubmit,
    setValue,
    setError,
    clearErrors,
    getValues,
    formState: { errors },
  } = useForm<OrgChartFormValues>({
    resolver: zodResolver(orgChartSchema),
    defaultValues: {
      chartImageVnFileId: chart.chartImageVnFileId ?? '',
      chartImageEnFileId: chart.chartImageEnFileId ?? '',
      bodyVn: chart.bodyVn ?? '',
      bodyEn: chart.bodyEn ?? '',
    },
  });

  const fieldError = (key: keyof OrgChartFormValues) => {
    const message = errors[key]?.message;
    if (
      message === 'imageVnRequired' ||
      message === 'bodyVnRequired' ||
      message === 'invalidImage'
    ) {
      return t(`messages.content.orgChart.${message}`);
    }
    return message;
  };

  const changeImage = (key: ImageKey, fileId: string, image: ImageInfo) => {
    setValue(key, fileId, { shouldDirty: true, shouldValidate: true });
    setImages((prev) => ({ ...prev, [key]: image }));
  };

  const uploadImage = async (key: ImageKey, file: File) => {
    if (!isValidChartImage(file)) {
      setError(key, { type: 'manual', message: 'invalidImage' });
      return;
    }
    clearErrors(key);
    try {
      const group = await upload.mutateAsync(file);
      changeImage(key, group.fileUnqId, { name: file.name, fileSeq: group.files?.[0]?.fileSeq });
    } catch (error) {
      toast.error(errorMessage(error));
    }
  };

  const openPreview = async (key: ImageKey) => {
    const fileId = getValues(key);
    if (!fileId) return;
    // Open the window in the click handler so the popup is not blocked, then load the image
    const win = window.open('', '_blank');
    if (win) win.opener = null;
    try {
      const url = await preview.mutateAsync({ fileId, fileSeq: images[key].fileSeq });
      if (win) win.location.href = url;
      window.setTimeout(() => window.URL.revokeObjectURL(url), 60_000);
    } catch (error) {
      win?.close();
      if (error instanceof ApiError && error.isNotFound) {
        toast.error(
          canWrite
            ? t('messages.content.orgChart.reuploadImage')
            : t('messages.content.orgChart.imageNotFound'),
        );
        return;
      }
      toast.error(errorMessage(error));
    }
  };

  const onValidSubmit = async (values: OrgChartFormValues) => {
    try {
      await save.mutateAsync({
        chartImageVnFileId: values.chartImageVnFileId,
        chartImageEnFileId: values.chartImageEnFileId || undefined,
        bodyVn: values.bodyVn,
        bodyEn: values.bodyEn || undefined,
      });
      toast.success(SYS_MESSAGES.updated);
    } catch (error) {
      if (apiErrorCode(error) === ABOUT_PAGE_ERRORS.imageInvalid) {
        setError('chartImageVnFileId', { type: 'server', message: 'invalidImage' });
        return;
      }
      const validation = apiValidationErrors(error);
      if (validation) {
        let mapped = false;
        (['chartImageVnFileId', 'chartImageEnFileId', 'bodyVn', 'bodyEn'] as const).forEach(
          (key) => {
            const message = validation[key];
            if (message) {
              setError(key, { type: 'server', message });
              mapped = true;
            }
          },
        );
        if (mapped) return;
      }
      toast.error(errorMessage(error));
    }
  };

  const imageField = (key: ImageKey, label: string) => (
    <Controller
      name={key}
      control={control}
      render={({ field }) => (
        <ChartImageField
          ariaLabel={label}
          fileName={images[key].name}
          hasFile={!!field.value}
          disabled={!canWrite}
          busy={upload.isPending || save.isPending}
          previewing={preview.isPending}
          onFile={(file) => void uploadImage(key, file)}
          onRemove={() => changeImage(key, '', { name: '' })}
          onPreview={() => void openPreview(key)}
        />
      )}
    />
  );

  return (
    <form className={styles.form} noValidate onSubmit={(e) => e.preventDefault()}>
      <SysFieldGrid columns={1} labelWidth={130}>
        <SysField label={imageVnLabel} required error={fieldError('chartImageVnFileId')}>
          {imageField('chartImageVnFileId', imageVnLabel)}
        </SysField>
        <SysField label={imageEnLabel} error={fieldError('chartImageEnFileId')}>
          {imageField('chartImageEnFileId', imageEnLabel)}
        </SysField>
        <SysField label={bodyVnLabel} required error={fieldError('bodyVn')}>
          <Controller
            name="bodyVn"
            control={control}
            render={({ field }) => (
              <RichTextEditor
                ariaLabel={bodyVnLabel}
                value={field.value}
                disabled={!canWrite}
                invalid={!!errors.bodyVn}
                onChange={field.onChange}
              />
            )}
          />
        </SysField>
        <SysField label={bodyEnLabel} error={fieldError('bodyEn')}>
          <Controller
            name="bodyEn"
            control={control}
            render={({ field }) => (
              <RichTextEditor
                ariaLabel={bodyEnLabel}
                value={field.value}
                disabled={!canWrite}
                invalid={!!errors.bodyEn}
                onChange={field.onChange}
              />
            )}
          />
        </SysField>
      </SysFieldGrid>
      {canWrite && (
        <div className={styles.footer}>
          <SysButton
            look="primary"
            disabled={save.isPending || upload.isPending}
            onClick={() => void handleSubmit(onValidSubmit)()}
          >
            {t('common.save')}
          </SysButton>
        </div>
      )}
    </form>
  );
}
