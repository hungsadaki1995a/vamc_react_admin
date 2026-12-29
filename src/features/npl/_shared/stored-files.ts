import { deleteNplFile, uploadNplFiles } from '@/api/npl/npl-file-api';
import type { NplFileKind, NplFileTarget } from '@/api/npl/npl-file-api';
import type { TradeFile } from '@/api/trade/trade-api';
import { toSavedFile } from './npl-file';
import type { NplFile } from './npl-file';

// Saving the file groups of a record. Order: upload groups the record does not have yet → save the record with their
// ids → delete and add files in the groups it already had, so a refused save changes no stored file.

const DOCUMENT_MAX_BYTES = 50 * 1024 * 1024;
const DOCUMENT_MAX_COUNT = 10;

/** Message key when the documents of one group are over a server limit. */
export function documentError(files: NplFile[]) {
  const tooLarge = files.some((file) => (file.local?.size ?? 0) > DOCUMENT_MAX_BYTES);
  return tooLarge || files.length > DOCUMENT_MAX_COUNT
    ? ('messages.npl.cltrFileLimit' as const)
    : undefined;
}

/** What the server has, updated after each call so a retry does not upload or delete twice. Keyed by request field. */
export interface StoredFiles<Group extends string> {
  groups: Partial<Record<Group, string>>;
  files: Map<string, TradeFile>;
}

export function storedFileMap(files: NplFile[]): Map<string, TradeFile> {
  const map = new Map<string, TradeFile>();
  for (const { key, saved } of files) if (saved) map.set(key, saved);
  return map;
}

/** Uploads the picked files that are not on the server yet into one group (created when missing). */
export async function uploadPending<Group extends string>(
  target: NplFileTarget,
  kind: NplFileKind,
  stored: StoredFiles<Group>,
  group: Group,
  files: NplFile[],
): Promise<void> {
  const pending = files.filter((file) => file.local && !stored.files.has(file.key));
  if (pending.length === 0) return;
  const known = new Set([...stored.files.values()].map((file) => toSavedFile(file).key));
  const result = await uploadNplFiles(
    target,
    kind,
    pending.map((file) => file.local as File),
    stored.groups[group],
  );
  stored.groups[group] = result.fileUnqId;
  const added = result.files.filter((file) => !known.has(toSavedFile(file).key));
  pending.forEach((file, index) =>
    stored.files.set(file.key, added[index] ?? { fileUnqId: result.fileUnqId }),
  );
}

/** Deletes the stored files that are no longer in the form. */
export async function deleteRemoved<Group extends string>(
  target: NplFileTarget,
  stored: StoredFiles<Group>,
  kept: NplFile[],
): Promise<void> {
  const keys = new Set(kept.map((file) => file.key));
  for (const [key, file] of [...stored.files]) {
    if (keys.has(key)) continue;
    await deleteNplFile(target, file);
    stored.files.delete(key);
  }
}
