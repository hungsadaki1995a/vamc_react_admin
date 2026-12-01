import { useEffect, useState } from 'react';
import { useApiTask } from '@/hooks/use-api-action';
import { useApiQuery } from '@/hooks/use-api-query';
import {
  deleteContentFile,
  downloadContentFile,
  fetchAttachmentPreview,
  getContentFiles,
  uploadContentFiles,
} from '@/api/contents/post-api';
import type { ContentFile, ContentFileGroup, FileBoard } from '@/api/contents/post-api';

// File hooks of the content popups (attachment groups, image upload, image preview).

// Pure display helper (strips the stored uuid prefix) — re-exported so components need no API import.
export { originalFileName } from '@/api/contents/post-api';

/** Files picked in a post popup, sent only when [Register] / [Edit] is clicked. */
export interface PostFilesDraft {
  /** Saved attachment group of the post (edit). */
  attachmentFileId?: string;
  /** Saved attachments still kept. */
  keptAttachments: ContentFile[];
  /** Saved attachments removed in the popup — deleted on submit. */
  removedAttachments: ContentFile[];
  /** New attachments — uploaded together in one request on submit. */
  pendingAttachments: File[];
  thumbnailFileId?: string;
  pendingThumbnail?: File;
  imageFileId?: string;
  pendingImage?: File;
}

/** File-group ids to put in the create / update body. */
export interface PostFileIds {
  attachmentFileId?: string;
  thumbnailFileId?: string;
  imageFileId?: string;
}

/** Result of a commit: the body ids plus the attachment group as saved now. */
export interface CommittedPostFiles extends PostFileIds {
  attachments: ContentFile[];
}

/**
 * Sends the popup's file changes right before the post is saved: removed attachments are deleted first (a group
 * holds at most 10), the new attachments go up as one array (appended to the kept group), then a new thumbnail /
 * image. Resolves the ids the post body needs.
 */
export function useCommitPostFiles(board: FileBoard) {
  return useApiTask(async (draft: PostFilesDraft): Promise<CommittedPostFiles> => {
    for (const file of draft.removedAttachments) {
      await deleteContentFile(board, file.fileUnqId, file.fileSeq);
    }
    let attachmentFileId = draft.keptAttachments.length > 0 ? draft.attachmentFileId : undefined;
    let attachments = draft.keptAttachments;
    if (draft.pendingAttachments.length > 0) {
      // One request with the whole array; every uploaded file carries the group's fileUnqId.
      const group = await uploadContentFiles(board, draft.pendingAttachments, attachmentFileId);
      attachmentFileId = group.fileUnqId;
      attachments = group.files;
    }
    const thumbnailFileId = draft.pendingThumbnail
      ? (await uploadContentFiles(board, [draft.pendingThumbnail])).fileUnqId
      : draft.thumbnailFileId;
    const imageFileId = draft.pendingImage
      ? (await uploadContentFiles(board, [draft.pendingImage])).fileUnqId
      : draft.imageFileId;
    return { attachmentFileId, thumbnailFileId, imageFileId, attachments };
  });
}

export function useDownloadContentFile() {
  return useApiTask(downloadContentFile);
}

/** Uploads one image into a new group of the board; resolves the file-group id. */
export function useUploadContentImage(board: FileBoard) {
  return useApiTask(async (file: File) => (await uploadContentFiles(board, [file])).fileUnqId);
}

/** Files of one attachment group (e.g. the name of a thumbnail); skipped without an id. */
export function useContentFileGroup(board: FileBoard, fileUnqId: string | undefined) {
  return useApiQuery<ContentFileGroup>(
    ['contents', 'files', board, fileUnqId ?? ''],
    () => getContentFiles(board, fileUnqId as string),
    { enabled: !!fileUnqId, staleTime: 60 * 1000 },
  );
}

/** Data URL of a picked (not yet uploaded) image, for its preview. */
export function useLocalFileUrl(file: File | undefined): string | null {
  const [read, setRead] = useState<{ file: File; url: string } | null>(null);
  useEffect(() => {
    if (!file) return undefined;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') setRead({ file, url: reader.result });
    };
    reader.readAsDataURL(file);
    return () => reader.abort();
  }, [file]);
  // A preview read for another (or removed) file is never shown.
  return read && read.file === file ? read.url : null;
}

/**
 * Object URL of an attachment preview (the endpoint needs the bearer token, so the image is
 * loaded as a blob). The URL is revoked when `fileUnqId` changes or the caller unmounts.
 */
export function useAttachmentPreview(fileUnqId: string | undefined): string | null {
  const [preview, setPreview] = useState<{ fileUnqId: string; url: string } | null>(null);

  useEffect(() => {
    if (!fileUnqId) return undefined;
    let url: string | null = null;
    let cancelled = false;
    fetchAttachmentPreview(fileUnqId)
      .then((objectUrl) => {
        if (cancelled) {
          window.URL.revokeObjectURL(objectUrl);
          return;
        }
        url = objectUrl;
        setPreview({ fileUnqId, url: objectUrl });
      })
      .catch(() => undefined);
    return () => {
      cancelled = true;
      if (url) window.URL.revokeObjectURL(url);
      setPreview(null);
    };
  }, [fileUnqId]);

  // A URL loaded for another (or removed) file is never shown — it is already revoked.
  return preview && preview.fileUnqId === fileUnqId ? preview.url : null;
}
