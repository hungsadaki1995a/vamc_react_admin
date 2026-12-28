import type { AuctionFile, AuctionFileKind, FileChangeRequest } from '@/api/auction/auction-api';
import { uploadAuctionFiles } from '@/api/auction/auction-api';

// File changes of the auction popups: picked files stay in the browser and are uploaded with the save.

export interface FileDraft {
  /** Picked files waiting for [Save]. */
  added: File[];
  /** fileSeq of the stored files to delete. */
  removed: number[];
}

export const EMPTY_FILE_DRAFT: FileDraft = { added: [], removed: [] };

/** Limits of the server (`content.file.*` AUCTION_THUMBNAIL / AUCTION_DOCUMENT / AUCTION_BIDDER). */
export const FILE_LIMITS: Record<AuctionFileKind, { extensions: string[]; max: number }> = {
  THUMBNAIL: { extensions: ['png', 'jpg', 'jpeg'], max: 1 },
  DOCUMENT: {
    extensions: ['pdf', 'png', 'jpg', 'jpeg', 'doc', 'docx', 'xls', 'xlsx', 'zip'],
    max: 5,
  },
  BIDDER: { extensions: ['pdf', 'png', 'jpg', 'jpeg'], max: 10 },
};
export const MAX_FILE_BYTES = 10 * 1024 * 1024;

/** Stored files the draft keeps. */
export function keptFiles(files: AuctionFile[] | undefined, draft: FileDraft): AuctionFile[] {
  return (files ?? []).filter((file) => !draft.removed.includes(file.fileSeq));
}

/** Number of files after the save. */
export function fileCount(files: AuctionFile[] | undefined, draft: FileDraft): number {
  return keptFiles(files, draft).length + draft.added.length;
}

/** Uploads the picked files; undefined when nothing changed. */
export async function commitFileDraft(
  kind: AuctionFileKind,
  { added, removed }: FileDraft,
): Promise<FileChangeRequest | undefined> {
  if (!added.length && !removed.length) return undefined;
  return {
    addedFileUnqId: added.length ? await uploadAuctionFiles(kind, added) : undefined,
    removedFileSeqs: removed.length ? removed : undefined,
  };
}
