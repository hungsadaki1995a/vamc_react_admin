import { fileExtension } from '@/components/common/file/file-extension';
import type { CollateralAssetDetail } from '@/api/npl/npl-api';
import type { TradeFile } from '@/api/trade/trade-api';
import { toSavedFile } from '../_shared/npl-file';
import type { NplFile } from '../_shared/npl-file';
import { deleteRemoved, storedFileMap, uploadPending } from '../_shared/stored-files';
import type { StoredFiles } from '../_shared/stored-files';

// Files of a collateral asset: Evaluation Files, Legal Documents and Photos / Videos. The server keeps the main photo in
// a group of its own, so the photos and videos use two groups.

const MB = 1024 * 1024;
const PHOTO_EXTENSIONS = ['jpg', 'jpeg', 'png'];
const VIDEO_EXTENSIONS = ['mp4'];
const PHOTO_MAX_BYTES = 10 * MB;
const VIDEO_MAX_BYTES = 200 * MB;
const PHOTO_MAX_COUNT = 20;
const VIDEO_MAX_COUNT = 3;

export const MEDIA_ACCEPT = [...PHOTO_EXTENSIONS, ...VIDEO_EXTENSIONS]
  .map((extension) => `.${extension}`)
  .join(',');

export const isVideo = (name: string) => VIDEO_EXTENSIONS.includes(fileExtension(name));
const isPhoto = (name: string) => PHOTO_EXTENSIONS.includes(fileExtension(name));

/** Main photo = the first photo; videos cannot be main. */
export const mainPhoto = (media: NplFile[]) => media.find((file) => !isVideo(file.name));

/** Message key when the files together are over a limit. */
export function mediaError(current: NplFile[], added: File[]) {
  const allowed = (file: File) =>
    isVideo(file.name)
      ? file.size <= VIDEO_MAX_BYTES
      : isPhoto(file.name) && file.size <= PHOTO_MAX_BYTES;
  if (!added.every(allowed)) return 'messages.npl.cltrMediaInvalid' as const;
  const names = [...current, ...added].map((file) => file.name);
  const videos = names.filter(isVideo).length;
  const tooMany = videos > VIDEO_MAX_COUNT || names.length - videos > PHOTO_MAX_COUNT;
  return tooMany ? ('messages.npl.cltrMediaCount' as const) : undefined;
}

// ── Saving ───────────────────────────────────────────────────────────────────

/** Request fields holding the file groups. */
type FileGroup = 'evlFileUnqId' | 'lglDcmntFileUnqId' | 'rprsImgFileUnqId' | 'cltrAstImgMltFile';
const GROUPS: FileGroup[] = [
  'evlFileUnqId',
  'lglDcmntFileUnqId',
  'rprsImgFileUnqId',
  'cltrAstImgMltFile',
];

export interface CollateralFiles {
  evaluation: NplFile[];
  legal: NplFile[];
  media: NplFile[];
}

export type CollateralStoredFiles = StoredFiles<FileGroup>;

const toFiles = (files?: TradeFile[]) => (files ?? []).map(toSavedFile);

export const toCollateralFiles = (asset?: CollateralAssetDetail): CollateralFiles => ({
  evaluation: toFiles(asset?.evlFiles),
  legal: toFiles(asset?.legalFiles),
  media: toFiles(asset?.imageFiles),
});

export function toStoredFiles(asset?: CollateralAssetDetail): CollateralStoredFiles {
  const { evaluation, legal, media } = toCollateralFiles(asset);
  return {
    groups: Object.fromEntries(GROUPS.map((group) => [group, asset?.[group] || undefined])),
    files: storedFileMap([...evaluation, ...legal, ...media]),
  };
}

function filesOf(group: FileGroup, { evaluation, legal, media }: CollateralFiles): NplFile[] {
  if (group === 'evlFileUnqId') return evaluation;
  if (group === 'lglDcmntFileUnqId') return legal;
  const main = mainPhoto(media);
  return media.filter((file) => (file === main) === (group === 'rprsImgFileUnqId'));
}

async function upload(
  stored: CollateralStoredFiles,
  files: CollateralFiles,
  groups: FileGroup[],
): Promise<void> {
  for (const group of groups) {
    const kind = group === 'evlFileUnqId' || group === 'lglDcmntFileUnqId' ? 'files' : 'media';
    await uploadPending('collateral', kind, stored, group, filesOf(group, files));
  }
}

/** Before saving: files of groups the record does not have yet. They belong to nothing until the save succeeds. */
export const uploadNewGroups = (stored: CollateralStoredFiles, files: CollateralFiles) =>
  upload(
    stored,
    files,
    GROUPS.filter((group) => !stored.groups[group]),
  );

/** After saving: the groups of the record change only once the save went through. */
export async function syncStoredGroups(
  stored: CollateralStoredFiles,
  files: CollateralFiles,
): Promise<void> {
  await deleteRemoved('collateral', stored, [...files.evaluation, ...files.legal, ...files.media]);
  await upload(stored, files, GROUPS);
}
