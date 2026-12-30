import i18n from '@/lib/i18n';
import type { NotiChannel, NotiRecipientType } from '@/api/system/notification-api';
import { NOTI_CHANNEL_LABELS, getNotiRecipientLabels } from '@/api/system/notification-api';
import { ALL } from '@/config/sys-constants';

// Options and texts of Notification Message Management (v0.8 wording).

/** Channels offered by the v0.8 design (PUSH is legacy and only shown for existing rows). */
export const CHANNEL_OPTIONS: { value: NotiChannel; label: string }[] = [
  { value: 'MAIL', label: NOTI_CHANNEL_LABELS.MAIL },
  { value: 'ZALO', label: NOTI_CHANNEL_LABELS.ZALO },
];

export const getChannelFilterOptions = (): { value: NotiChannel | ''; label: string }[] => [
  { value: ALL, label: i18n.t('common.all') },
  ...CHANNEL_OPTIONS,
];

export const getRecipientTypeOptions = (): { value: NotiRecipientType; label: string }[] => [
  { value: 'MBR', label: getNotiRecipientLabels().MBR },
  { value: 'EMP', label: getNotiRecipientLabels().EMP },
];

export const getRecipientTypeFilterOptions = (): {
  value: NotiRecipientType | '';
  label: string;
}[] => [{ value: ALL, label: i18n.t('common.all') }, ...getRecipientTypeOptions()];

/** Variables shown until the server list (GET /variables) is loaded; the three drawn in the v0.8 frame. */
export const getFallbackTemplateVariables = () =>
  [
    {
      name: 'mbrName',
      placeholder: '{mbrName}',
      description: i18n.t('system.memberName'),
      secret: false,
    },
    {
      name: 'otpCode',
      placeholder: '{otpCode}',
      description: i18n.t('system.n6DigitVerificationCode'),
      secret: true,
    },
    {
      name: 'expireTime',
      placeholder: '{expireTime}',
      description: i18n.t('system.expiryTimeOfTheCodeOrLink'),
      secret: false,
    },
  ] as const;

/** Web role groups (Web Menu Permission: logged-out visitor, member types), not staff groups: hidden from Recipient. */
export const HIDDEN_ROLE_GROUP_IDS: readonly string[] = ['RG00100', 'RG00200'];
