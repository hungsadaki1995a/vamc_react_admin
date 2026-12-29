import { useTranslation } from 'react-i18next';
import { Controller, useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { useMenuPermission } from '@/hooks/use-menu-permission';
import { useNotify } from '@/hooks/use-notify';
import type { AboutOverview } from '@/api/contents/about-page-api';
import { SysButton, SysPage, SysTitleBar } from '@/components/common/sys-ui/SysListUi';
import { SysField, SysFieldGrid } from '@/components/common/sys-ui/SysFormUi';
import { SYS_MESSAGES } from '@/config/sys-messages';
import { apiValidationErrors, errorMessage } from '@/utils/system-utils';
import RichTextEditor from '../_shared/RichTextEditor';
import { useAboutOverview, useSaveAboutOverview } from './use-overview';
import styles from './overview-management.module.scss';

// Overview Management (VPA07100401): body of user About > About VAMC > Overview (VPW03010201).
// Saved content applies to the user screen immediately; Body (EN) falls back to Body (VN) there.

// Treat empty paragraphs, spaces and line breaks as blank without discarding media-only bodies.
const bodySchema = z
  .string()
  .trim()
  .transform((html) => {
    const template = document.createElement('template');
    template.innerHTML = html;
    const { content } = template;
    return content.textContent?.trim() || content.querySelector('img, iframe, table, hr')
      ? html
      : '';
  });

const overviewSchema = z.object({
  bodyVn: bodySchema.pipe(z.string().min(1)),
  bodyEn: bodySchema,
});

type OverviewFormValues = z.infer<typeof overviewSchema>;

export default function OverviewManagement() {
  const { t } = useTranslation();
  const { data, isError } = useAboutOverview();
  const title = t('content.overview.title');

  return (
    <SysPage>
      <SysTitleBar
        title={title}
        breadcrumb={[
          t('content.overview.contentManagement'),
          t('content.overview.aboutVamc'),
          title,
        ]}
      />
      {data ? (
        <OverviewForm key={data.pstNo ?? 'new'} overview={data} />
      ) : isError ? (
        <div>{t('messages.content.overview.loadFailed')}</div>
      ) : null}
    </SysPage>
  );
}

function OverviewForm({ overview }: { overview: AboutOverview }) {
  const { t } = useTranslation();
  const { canWrite } = useMenuPermission();
  const { toast } = useNotify();
  const save = useSaveAboutOverview();
  const bodyVnLabel = t('content.overview.bodyVn');
  const bodyEnLabel = t('content.overview.bodyEn');
  const toolbarLabels = t('content.editor', { returnObjects: true });

  const {
    control,
    handleSubmit,
    setError,
    formState: { errors, isDirty },
  } = useForm<OverviewFormValues>({
    resolver: zodResolver(overviewSchema),
    defaultValues: {
      bodyVn: overview.bodyVn ?? '',
      bodyEn: overview.bodyEn ?? '',
    },
  });

  const onValidSubmit = async (values: OverviewFormValues) => {
    try {
      await save.mutateAsync({
        bodyVn: values.bodyVn,
        bodyEn: values.bodyEn || undefined,
      });
      toast.success(SYS_MESSAGES.updated);
    } catch (error) {
      const validation = apiValidationErrors(error);
      if (validation) {
        let mapped = false;
        (['bodyVn', 'bodyEn'] as const).forEach((key) => {
          const message = validation[key];
          if (message) {
            setError(key, { type: 'server', message });
            mapped = true;
          }
        });
        if (mapped) return;
      }
      toast.error(errorMessage(error));
    }
  };

  return (
    <form className={styles.form} noValidate onSubmit={(e) => e.preventDefault()}>
      <SysFieldGrid columns={1}>
        <SysField
          label={bodyVnLabel}
          required
          error={
            errors.bodyVn?.type === 'too_small'
              ? t('messages.content.overview.bodyVnRequired')
              : errors.bodyVn?.message
          }
        >
          <Controller
            name="bodyVn"
            control={control}
            render={({ field }) => (
              <RichTextEditor
                ariaLabel={bodyVnLabel}
                toolbarLabels={toolbarLabels}
                value={field.value}
                disabled={!canWrite}
                invalid={!!errors.bodyVn}
                onChange={field.onChange}
              />
            )}
          />
        </SysField>
        <SysField label={bodyEnLabel} error={errors.bodyEn?.message}>
          <Controller
            name="bodyEn"
            control={control}
            render={({ field }) => (
              <RichTextEditor
                ariaLabel={bodyEnLabel}
                toolbarLabels={toolbarLabels}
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
            disabled={save.isPending || !isDirty}
            onClick={() => void handleSubmit(onValidSubmit)()}
          >
            {t('common.save')}
          </SysButton>
        </div>
      )}
    </form>
  );
}
