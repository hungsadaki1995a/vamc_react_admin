import type { CSSProperties, ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import ActionButton from '@/components/common/actions/ActionButton';
import Popup from '@/components/common/popup/Popup';
import styles from './sys-ui.module.scss';

// Register / edit popup and label-value field grid of the v0.8 design.
//
// <SysFormModal open title="Register Form" submitText="Register" onSubmit={save} onCancel={close}>
//   <SysFieldGrid columns={3}>
//     <SysField label="Form No." required error={errors.formNo}><Input … /></SysField>
//     <SysField label="Form Name" required span="full">…</SysField>
//   </SysFieldGrid>
// </SysFormModal>

interface SysFormModalProps {
  open: boolean;
  /** Heading, e.g. "Register Form" / "Edit Form"; also shown small in the top bar. */
  title: string;
  /** Top bar text when it differs from the heading (e.g. "Request Deletion" / "Request NPL Deletion"). */
  barTitle?: string;
  children: ReactNode;
  onCancel: () => void;
  /** Omit for a read-only popup — the footer then shows only [Close]. */
  onSubmit?: () => void;
  /** "Register" / "Edit" (design wording). */
  submitText?: string;
  /** Filled red submit, e.g. [Request Deletion]. */
  submitDanger?: boolean;
  /** Label of the outlined button next to the submit (default "Cancel"; detail popups use "Close"). */
  cancelText?: string;
  /** false = only the small title in the top bar (Upload File, Failure Details), no H1 heading. */
  heading?: boolean;
  /** Read-only popup: [Close] filled (default) or outlined (Failure Details). */
  closeLook?: 'filled' | 'outline';
  submitting?: boolean;
  submitDisabled?: boolean;
  /** Buttons placed before [Cancel], e.g. [Run Now], [Execution History]. */
  extraActions?: ReactNode;
  /** Buttons aligned to the left of the footer, e.g. [Delete], [Reset Password]. */
  leftActions?: ReactNode;
  /** Fixed guide text above the footer (e.g. Batch "Use and Cron changes are applied …"). */
  notice?: ReactNode;
  width?: number;
}

export function SysFormModal({
  open,
  title,
  barTitle,
  children,
  onCancel,
  onSubmit,
  submitText,
  submitDanger = false,
  cancelText,
  heading = true,
  closeLook = 'filled',
  submitting = false,
  submitDisabled = false,
  extraActions,
  leftActions,
  notice,
  width = 960,
}: SysFormModalProps) {
  const { t } = useTranslation();
  const footer = (
    <div className={styles.modalFooter}>
      {leftActions && <div className={styles.modalFooterLeft}>{leftActions}</div>}
      {extraActions}
      {onSubmit ? (
        <>
          {/* Design: [Cancel] is the outlined blue button next to the filled submit. */}
          <ActionButton action="cancel" intent="primary" appearance="outlined" onClick={onCancel}>
            {cancelText ?? t('common.cancel')}
          </ActionButton>
          <ActionButton
            action="confirm"
            intent={submitDanger ? 'danger' : 'primary'}
            appearance="filled"
            loading={submitting}
            disabled={submitDisabled}
            onClick={onSubmit}
          >
            {submitText ?? t('common.save')}
          </ActionButton>
        </>
      ) : (
        <ActionButton
          intent="primary"
          appearance={closeLook === 'outline' ? 'outlined' : 'filled'}
          onClick={onCancel}
        >
          {t('common.close')}
        </ActionButton>
      )}
    </div>
  );

  return (
    <Popup
      open={open}
      title={<span className={styles.modalBarTitle}>{barTitle ?? title}</span>}
      onCancel={onCancel}
      footer={footer}
      width={width}
      mask={{ closable: false }}
      className={styles.modal}
    >
      {heading && <h2 className={styles.modalHeading}>{title}</h2>}
      {children}
      {notice && <div className={styles.modalNotice}>{notice}</div>}
    </Popup>
  );
}

/** Bordered label | value grid; `columns` = label-value pairs per row. */
export function SysFieldGrid({
  children,
  columns = 2,
  labelWidth,
}: {
  children: ReactNode;
  columns?: 1 | 2 | 3;
  /** Label column width in px when a design label needs more than the default 120px. */
  labelWidth?: number;
}) {
  return (
    <div
      className={styles.fieldGrid}
      data-cols={columns}
      style={
        labelWidth ? ({ '--field-label-width': `${labelWidth}px` } as CSSProperties) : undefined
      }
    >
      {children}
    </div>
  );
}

interface SysFieldProps {
  label: ReactNode;
  required?: boolean;
  /** E0x message shown under the control with a red border. */
  error?: string;
  /** Pairs the field spans (2, 3) or `full` = a row of its own. */
  span?: 1 | 2 | 3 | 'full';
  /** Grey hint under the control (format examples, policy notes). */
  hint?: ReactNode;
  children: ReactNode;
}

export function SysField({ label, required, error, span = 1, hint, children }: SysFieldProps) {
  return (
    <>
      <div className={styles.fieldLabel} data-span={span === 'full' ? span : undefined}>
        {/* One inline box so a wrapped label keeps the * right after the text. */}
        <span>
          {label}
          {required && <span className={styles.requiredMark}>*</span>}
        </span>
      </div>
      <div className={styles.fieldValue} data-span={span} data-error={error ? true : undefined}>
        <div className={styles.fieldControl}>{children}</div>
        {hint && <div className={styles.fieldHint}>{hint}</div>}
        {error && <div className={styles.fieldError}>{error}</div>}
      </div>
    </>
  );
}

/** Titled block inside a popup or detail panel (e.g. "Send Information", "Job Information"). */
export function SysFormSection({
  title,
  children,
  actions,
}: {
  title: ReactNode;
  children: ReactNode;
  actions?: ReactNode;
}) {
  return (
    <section className={styles.formSection}>
      <div className={styles.formSectionHeader}>
        <h3 className={styles.formSectionTitle}>{title}</h3>
        {actions && <div className={styles.sectionActions}>{actions}</div>}
      </div>
      {children}
    </section>
  );
}
