import { apiClient } from '@/lib/api/client';
import { apiDelete } from '@/api/common/api-utils';
import type { TradeFile } from '@/api/trade/trade-api';
import i18n from '@/lib/i18n';

// Attachments of NPLs, collateral assets and debtors (/api/v1/npl-files). Files live in groups; a record keeps the
// group ids. `files` = documents (50MB, 10 per group), `media` = collateral photos and videos.

export type NplFileTarget = 'npl' | 'collateral' | 'debtor';
export type NplFileKind = 'files' | 'media';

export interface NplFileGroup {
  fileUnqId: string;
  files: TradeFile[];
}

const BASE = '/api/v1/npl-files';
/** Videos are up to 200MB each. */
const UPLOAD_TIMEOUT_MS = 15 * 60 * 1000;

/** Uploads into a new group, or appends to `fileUnqId`; answers the whole group. */
export async function uploadNplFiles(
  target: NplFileTarget,
  kind: NplFileKind,
  files: File[],
  fileUnqId?: string,
): Promise<NplFileGroup> {
  const body = new FormData();
  files.forEach((file) => body.append('files', file));
  const { data } = await apiClient.post<{ data?: NplFileGroup }>(BASE, body, {
    params: { target, kind, ...(fileUnqId ? { fileUnqId } : {}) },
    headers: { 'Content-Type': 'multipart/form-data' },
    timeout: UPLOAD_TIMEOUT_MS,
  });
  if (!data.data) throw new Error(i18n.t('messages.api.uploadNoFileGroup'));
  return data.data;
}

export const deleteNplFile = (target: NplFileTarget, file: TradeFile) =>
  apiDelete<void>(
    `${BASE}/${encodeURIComponent(file.fileUnqId)}/${file.fileSeq ?? 0}?target=${target}`,
  );

/** Photo / video content for a thumbnail or player (needs the bearer token, so an `<img src>` cannot load it). */
export async function getNplFileBlob(url: string): Promise<Blob> {
  const { data } = await apiClient.get<Blob>(url, {
    responseType: 'blob',
    blockUi: false,
    timeout: UPLOAD_TIMEOUT_MS,
  });
  return data;
}
