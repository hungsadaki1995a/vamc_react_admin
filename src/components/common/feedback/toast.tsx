import type { ReactNode } from 'react';
import type { MessageInstance, ArgsProps, NoticeType } from 'antd/es/message/interface';
import { statusCheckCircleFilled, statusInfoFilled, statusWarningFilled } from '@/assets/images';

/**
 * Toast — Figma design system "Toast" (34241:4363).
 *
 * - Dark pill (bg-inverse-primary, white text, shadow/M), max width 480 — styled in global.scss (`.ant-message`).
 * - Position: 160px above the bottom, centered in the content area (excluding LNB) — see `useToastArea`.
 * - Auto-dismiss after 3s (Error: 5s). Only one toast at a time — `maxCount: 1` on <AntApp message>.
 *
 * Types (Figma "Usage - Messages" 34241:4379):
 * - success — green CheckCircle (#149048): "Created / Updated / Deleted successfully." (`SYS_MESSAGES.registered` /
 *   `updated` / `deleted`), 3s.
 * - warning — red Warning triangle (#FF334B): a failed action the user can retry, e.g. "Failed to save. Please try
 *   again." (`SYS_MESSAGES.saveFailed` / `deleteFailed`), 5s.
 * - error — same look as warning (5s), for server / unexpected errors with their own text.
 * - info — not shown in the design (kept for compatibility).
 */

export const TOAST_DURATION = 3;
export const TOAST_ERROR_DURATION = 5;

type ToastType = Exclude<NoticeType, 'loading'>;

const TOAST_ICON: Record<ToastType, string> = {
  success: statusCheckCircleFilled,
  error: statusWarningFilled,
  warning: statusWarningFilled,
  info: statusInfoFilled,
};

const TOAST_DURATION_BY_TYPE: Record<ToastType, number> = {
  success: TOAST_DURATION,
  error: TOAST_ERROR_DURATION,
  warning: TOAST_ERROR_DURATION,
  info: TOAST_DURATION,
};

type TypeOpen = MessageInstance['success'];

function isArgsProps(content: unknown): content is ArgsProps {
  return !!content && typeof content === 'object' && 'content' in (content as object);
}

function renderToastIcon(type: ToastType) {
  return <img className="app-toast-icon" src={TOAST_ICON[type]} alt="" width={20} height={20} />;
}

/** Wraps an antd message instance so every toast follows the design system. API is unchanged. */
export function createToast(api: MessageInstance): MessageInstance {
  const open =
    (type: ToastType): TypeOpen =>
    (content, duration, onClose) => {
      const args: ArgsProps = isArgsProps(content) ? content : { content: content as ReactNode };
      return api.open({
        icon: renderToastIcon(type),
        duration: TOAST_DURATION_BY_TYPE[type],
        ...args,
        type,
        ...(typeof duration === 'number' ? { duration } : {}),
        onClose: typeof duration === 'function' ? duration : (onClose ?? args.onClose),
      });
    };

  return {
    ...api,
    success: open('success'),
    error: open('error'),
    warning: open('warning'),
    info: open('info'),
  };
}
