import { useState } from 'react';
import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { SysButton } from '@/components/common/sys-ui/SysListUi';
import Popup from '@/components/common/popup/Popup';
import form from '@/features/trade/_shared/application-form.module.scss';
import { useScrollbarWidth } from './use-scrollbar-width';
import styles from './auction.module.scss';

export interface AuctionPopupProps {
  /** Text of the top bar; also the H1 unless `heading` is given. */
  title: string;
  /** H1 when it differs from the bar title; null = none. */
  heading?: ReactNode;
  /** `center` = the title of a form document. */
  headingAlign?: 'center';
  /** Buttons on the right of the H1, e.g. [View History]. */
  headingActions?: ReactNode;
  width?: number;
  onCancel: () => void;
  /** Outlined button; [Cancel] next to a submit, [Close] otherwise. */
  cancelText?: string;
  /** Omit for a view-only popup. */
  onSubmit?: () => void;
  submitText?: string;
  submitting?: boolean;
  submitDisabled?: boolean;
  /** Left side of the footer, e.g. [Delete]. */
  leftActions?: ReactNode;
  /** Before [Cancel] / [Close]. */
  extraActions?: ReactNode;
  children: ReactNode;
}

/** Popup frame of the auction screens (v0.8): 32px sides, H1 row, footer buttons right under the content. */
export default function AuctionPopup({
  title,
  heading = title,
  headingAlign,
  headingActions,
  width = 1200,
  onCancel,
  cancelText,
  onSubmit,
  submitText,
  submitting,
  submitDisabled,
  leftActions,
  extraActions,
  children,
}: AuctionPopupProps) {
  const { t } = useTranslation();
  const [content, setContent] = useState<HTMLDivElement | null>(null);
  // The scrollbar narrows the content, not the footer: the buttons move by its width to stay on the table edge.
  const scrollbarWidth = useScrollbarWidth(content);
  return (
    <Popup
      open
      title={title}
      width={width}
      mask={{ closable: false }}
      className={`${form.popup} ${styles.popup}`}
      onCancel={onCancel}
      footer={
        <div className={styles.footer} style={{ paddingRight: scrollbarWidth }}>
          {leftActions && <div className={styles.footerLeft}>{leftActions}</div>}
          {extraActions}
          <SysButton look="outline" onClick={onCancel}>
            {cancelText ?? (onSubmit ? t('common.cancel') : t('common.close'))}
          </SysButton>
          {onSubmit && (
            <SysButton
              look="primary"
              loading={submitting}
              disabled={submitDisabled}
              onClick={onSubmit}
            >
              {submitText ?? t('common.save')}
            </SysButton>
          )}
        </div>
      }
    >
      <div ref={setContent} className={form.content}>
        {heading && (
          <div
            className={form.titleRow}
            data-align={headingAlign}
            data-actions={headingActions ? '' : undefined}
          >
            <h2>{heading}</h2>
            {headingActions}
          </div>
        )}
        {children}
      </div>
    </Popup>
  );
}
