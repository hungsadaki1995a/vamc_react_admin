import { deleteNplFile, uploadNplFiles } from '@/api/npl/npl-file-api';
import { fileExtension } from '@/components/common/file/file-extension';
import type { CollateralAssetDetail } from '@/api/npl/npl-api';
import type { TradeFile } from '@/api/trade/trade-api';
import { toSavedFile } from '../_shared/npl-file';
import type { NplFile } from '../_shared/npl-file';

// Files of a collateral asset: Evaluation Files, Legal Documents and Photos / Videos. The server keeps the main photo in
// a group of its own, so the photos and videos use two groups.

const MB = 1024 * 1024;
const PHOTO_EXTENSIONS = ['jpg', 'jpeg', 'png'];
const VIDEO_EXTENSIONS = ['mp4'];
const PHOTO_MAX_BYTES = 10 * MB;
const VIDEO_MAX_BYTES = 200 * MB;
const PHOTO_MAX_COUNT = 20;
const VIDEO_MAX_COUNT = 3;
const DOCUMENT_MAX_BYTES = 50 * MB;
const DOCUMENT_MAX_COUNT = 10;

export const MEDIA_ACCEPT = [...PHOTO_EXTENSIONS, ...VIDEO_EXTENSIONS].map((extension) => `.${extension}`).join(',');

export const isVideo = (name: string) => VIDEO_EXTENSIONS.includes(fileExtension(name));
const isPhoto = (name: string) => PHOTO_EXTENSIONS.includes(fileExtension(name));

/** Main photo = the first photo; videos cannot be main. */
export const mainPhoto = (media: NplFile[]) => media.find((file) => !isVideo(file.name));

/** Message key when the files together are over a limit. */
export function mediaError(current: NplFile[], added: File[]) {
  const allowed = (file: File) =>
    isVideo(file.name) ? file.size <= VIDEO_MAX_BYTES : isPhoto(file.name) && file.size <= PHOTO_MAX_BYTES;
  if (!added.every(allowed)) return 'messages.npl.cltrMediaInvalid' as const;
  const names = [...current, ...added].map((file) => file.name);
  const videos = names.filter(isVideo).length;
  const tooMany = videos > VIDEO_MAX_COUNT || names.length - videos > PHOTO_MAX_COUNT;
  return tooMany ? ('messages.npl.cltrMediaCount' as const) : undefined;
}

export function documentError(files: NplFile[]) {
  const tooLarge = files.some((file) => (file.local?.size ?? 0) > DOCUMENT_MAX_BYTES);
  return tooLarge || files.length > DOCUMENT_MAX_COUNT ? ('messages.npl.cltrFileLimit' as const) : undefined;
}

// ── Saving ───────────────────────────────────────────────────────────────────

/** Request fields holding the file groups. */
type FileGroup = 'evlFileUnqId' | 'lglDcmntFileUnqId' | 'rprsImgFileUnqId' | 'cltrAstImgMltFile';
const GROUPS: FileGroup[] = ['evlFileUnqId', 'lglDcmntFileUnqId', 'rprsImgFileUnqId', 'cltrAstImgMltFile'];

export interface CollateralFiles {
  evaluation: NplFile[];
  legal: NplFile[];
  media: NplFile[];
}

/** What the server has, updated after each call so a retry does not upload or delete twice. */
export interface StoredFiles {
  groups: Partial<Record<FileGroup, string>>;
  files: Map<string, TradeFile>;
}

const toFiles = (files?: TradeFile[]) => (files ?? []).map(toSavedFile);

export const toCollateralFiles = (asset?: CollateralAssetDetail): CollateralFiles => ({
  evaluation: toFiles(asset?.evlFiles),
  legal: toFiles(asset?.legalFiles),
  media: toFiles(asset?.imageFiles),
});

export function toStoredFiles(asset?: CollateralAssetDetail): StoredFiles {
  const { evaluation, legal, media } = toCollateralFiles(asset);
  const files = new Map<string, TradeFile>();
  for (const { key, saved } of [...evaluation, ...legal, ...media]) if (saved) files.set(key, saved);
  return {
    groups: Object.fromEntries(GROUPS.map((group) => [group, asset?.[group] || undefined])),
    files,
  };
}

function filesOf(group: FileGroup, { evaluation, legal, media }: CollateralFiles): NplFile[] {
  if (group === 'evlFileUnqId') return evaluation;
  if (group === 'lglDcmntFileUnqId') return legal;
  const main = mainPhoto(media);
  return media.filter((file) => (file === main) === (group === 'rprsImgFileUnqId'));
}

async function upload(stored: StoredFiles, files: CollateralFiles, groups: FileGroup[]): Promise<void> {
  for (const group of groups) {
    const pending = filesOf(group, files).filter((file) => file.local && !stored.files.has(file.key));
    if (pending.length === 0) continue;
    const known = new Set([...stored.files.values()].map((file) => toSavedFile(file).key));
    const kind = group === 'evlFileUnqId' || group === 'lglDcmntFileUnqId' ? 'files' : 'media';
    const result = await uploadNplFiles(
      'collateral',
      kind,
      pending.map((file) => file.local as File),
      stored.groups[group],
    );
    stored.groups[group] = result.fileUnqId;
    const added = result.files.filter((file) => !known.has(toSavedFile(file).key));
    pending.forEach((file, index) => stored.files.set(file.key, added[index] ?? { fileUnqId: result.fileUnqId }));
  }
}

/** Before saving: files of groups the record does not have yet. They belong to nothing until the save succeeds. */
export const uploadNewGroups = (stored: StoredFiles, files: CollateralFiles) =>
  upload(stored, files, GROUPS.filter((group) => !stored.groups[group]));

/** After saving: the groups of the record change only once the save went through. */
export async function syncStoredGroups(stored: StoredFiles, files: CollateralFiles): Promise<void> {
  const kept = new Set([...files.evaluation, ...files.legal, ...files.media].map((file) => file.key));
  for (const [key, file] of [...stored.files]) {
    if (kept.has(key)) continue;
    await deleteNplFile('collateral', file);
    stored.files.delete(key);
  }
  await upload(stored, files, GROUPS);
}
