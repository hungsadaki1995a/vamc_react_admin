import { useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import { keepPreviousData } from '@tanstack/react-query';
import { useApiQuery } from '@/hooks/use-api-query';
import { useApiDownload, useApiTask } from '@/hooks/use-api-action';
import type { PageQuery, PageResponse } from '@/api/common/api-utils';
import {
  createNotificationMessage,
  downloadNotificationMessagesExcel,
  getNotificationMessage,
  getNotificationMessages,
  getNotificationVariables,
  updateNotificationMessage,
} from '@/api/system/notification-api';
import type {
  NotificationMessageItem,
  NotificationMessageRequest,
  NotificationMessageSearch,
  NotificationVariable,
} from '@/api/system/notification-api';
import { getRoleGroups } from '@/api/system/role-group-api';
import type { RoleGroup } from '@/api/system/role-group-api';
import { roleName } from '@/utils/system-utils';
import {
  getFallbackTemplateVariables,
  HIDDEN_ROLE_GROUP_IDS,
} from './notification-message-constants';

// Data hooks of Notification Message Management (VPA09050101 / VPA090501P01).

const NOTIFICATION_MESSAGE_KEYS = {
  all: ['system', 'notification-messages'] as const,
  lists: ['system', 'notification-messages', 'list'] as const,
  list: (search: NotificationMessageSearch, query: PageQuery) =>
    ['system', 'notification-messages', 'list', search, query] as const,
  details: ['system', 'notification-messages', 'detail'] as const,
  detail: (id: string | null) => ['system', 'notification-messages', 'detail', id] as const,
  roleGroups: ['system', 'notification-messages', 'role-groups'] as const,
  variables: ['system', 'notification-messages', 'variables'] as const,
};

export function useNotificationMessages(search: NotificationMessageSearch, query: PageQuery) {
  return useApiQuery<PageResponse<NotificationMessageItem>>(
    NOTIFICATION_MESSAGE_KEYS.list(search, query),
    () => getNotificationMessages(search, query),
    { placeholderData: keepPreviousData },
  );
}

/** Template with its content for the edit popup; skipped while `id` is null (register). */
export function useNotificationMessage(id: string | null) {
  return useApiQuery<NotificationMessageItem>(
    NOTIFICATION_MESSAGE_KEYS.detail(id),
    () => getNotificationMessage(id as string),
    { enabled: id !== null, gcTime: 0 },
  );
}

/** Active staff groups (Recipient select) and an id → name lookup for the list. */
export function useRecipientGroups() {
  const query = useApiQuery<RoleGroup[]>(NOTIFICATION_MESSAGE_KEYS.roleGroups, () =>
    getRoleGroups({ useYn: 'Y' }),
  );
  const groups = query.data;
  return useMemo(() => {
    const list = groups ?? [];
    return {
      options: list
        .filter((group) => !HIDDEN_ROLE_GROUP_IDS.includes(group.roleGroupId))
        .map((group) => ({
          value: group.roleGroupId,
          label: roleName(group.roleGroupNm) ?? group.roleGroupId,
        })),
      nameOf: (id?: string) =>
        roleName(list.find((group) => group.roleGroupId === id)?.roleGroupNm),
      loading: query.isFetching,
    };
  }, [groups, query.isFetching]);
}

/** Variables of the [Insert Variable] buttons (server list; the frame's three until it loads). */
export function useTemplateVariables(): readonly NotificationVariable[] {
  useTranslation();
  const { data } = useApiQuery<NotificationVariable[]>(
    NOTIFICATION_MESSAGE_KEYS.variables,
    getNotificationVariables,
  );
  return data ?? getFallbackTemplateVariables();
}

/** [Excel Download] of the searched list. */
export function useDownloadNotificationMessagesExcel() {
  return useApiDownload(
    ({ search, query }: { search: NotificationMessageSearch; query: PageQuery }) =>
      downloadNotificationMessagesExcel(search, query),
  );
}

export interface SaveNotificationMessageVariables {
  /** null = register. */
  current: NotificationMessageItem | null;
  request: NotificationMessageRequest;
}

/** Registers or edits a template; active templates are edited directly (v0.8).
 * Reloads the list only; the detail is marked stale and fetched again only when it is next opened. */
export function useSaveNotificationMessage() {
  return useApiTask(
    ({ current, request }: SaveNotificationMessageVariables) =>
      current === null
        ? createNotificationMessage(request)
        : updateNotificationMessage(current.notiMsgId, request),
    {
      invalidate: [NOTIFICATION_MESSAGE_KEYS.lists],
      markStale: [NOTIFICATION_MESSAGE_KEYS.details],
    },
  );
}
