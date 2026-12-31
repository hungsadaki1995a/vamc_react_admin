import { keepPreviousData } from '@tanstack/react-query';
import { useApiQuery } from '@/hooks/use-api-query';
import { useApiAction, useApiTask } from '@/hooks/use-api-action';
import {
  createPost,
  deletePosts,
  downloadPostExcel,
  getLegalOptions,
  getPost,
  getPosts,
  publishPosts,
  updatePost,
} from '@/api/contents/post-api';
import type { LegalOptions, Post, PostDetail, PostSearch, YesNo } from '@/api/contents/post-api';
import type { PageResponse } from '@/api/common/api-utils';
import type { BoardConfig } from './board-config';

// Data hooks of the generic content board (PostBoard / PostModal) — the screens never call the API themselves.

/** A menu (config.id) is the cache scope; several menus can share one API board. */
type BoardRef = Pick<BoardConfig, 'id' | 'board'>;

const POST_KEYS = {
  all: (boardId: string) => ['contents', 'posts', boardId] as const,
  lists: (boardId: string) => ['contents', 'posts', boardId, 'list'] as const,
  list: (boardId: string, search: PostSearch, page: number, size: number) =>
    ['contents', 'posts', boardId, 'list', search, page, size] as const,
  details: (boardId: string) => ['contents', 'posts', boardId, 'detail'] as const,
  detail: (boardId: string, pstNo: string | null) =>
    ['contents', 'posts', boardId, 'detail', pstNo] as const,
  legalOptions: ['contents', 'legal-options'] as const,
};

/** Dropdown options of the legal-documents board; skipped for the other boards. */
export function useLegalOptions(enabled: boolean) {
  return useApiQuery<LegalOptions>(POST_KEYS.legalOptions, getLegalOptions, {
    enabled,
  });
}

/** Paged post list of one board. */
/** One list page. The previous page / search stays on screen under the spinner until the new one arrives. */
export function usePosts(config: BoardRef, search: PostSearch, page: number, size: number) {
  return useApiQuery<PageResponse<Post>>(
    POST_KEYS.list(config.id, search, page, size),
    () => getPosts(config.board, search, page, size),
    { placeholderData: keepPreviousData },
  );
}

/** One post; skipped while `pstNo` is null (register mode). */
export function usePost(config: BoardRef, pstNo: string | null) {
  return useApiQuery<PostDetail>(
    POST_KEYS.detail(config.id, pstNo),
    () => getPost(config.board, pstNo as string),
    {
      enabled: pstNo !== null,
      gcTime: 0,
    },
  );
}

export interface PublishPostsVariables {
  pstNos: string[];
  published: YesNo;
}

/** Bulk post / stop posting. */
export function usePublishPosts(config: BoardRef) {
  return useApiAction(
    ({ pstNos, published }: PublishPostsVariables) => publishPosts(config.board, pstNos, published),
    { invalidate: [POST_KEYS.lists(config.id)], markStale: [POST_KEYS.details(config.id)] },
  );
}

/** Only the list reloads: the popup that deleted the post still holds its detail query, which must not refetch a deleted post. */
export function useDeletePosts(config: BoardRef) {
  return useApiAction((pstNos: string[]) => deletePosts(config.board, pstNos), {
    invalidate: [POST_KEYS.lists(config.id)],
    markStale: [POST_KEYS.details(config.id)],
  });
}

export function useDownloadPostExcel(config: BoardRef & Pick<BoardConfig, 'excel'>) {
  return useApiTask((search: PostSearch) =>
    downloadPostExcel(config.board, config.excel ?? config.id, search),
  );
}

export interface SavePostVariables {
  /** null = register. */
  pstNo: string | null;
  /** Create / update body (PUT /{pstNo}); omitted when only the posting flag changes through PATCH /publish. */
  body?: Record<string, unknown>;
  /** Posting flag applied through the bulk endpoint (PATCH /publish with this one post). */
  published?: YesNo;
}

/** Registers / edits a post (PUT carries the status too); PATCH /publish only where a board still needs it. */
export function useSavePost(config: BoardRef) {
  return useApiTask(
    async ({ pstNo, body, published }: SavePostVariables) => {
      if (pstNo === null) {
        await createPost(config.board, body ?? {});
        return;
      }
      if (body) await updatePost(config.board, pstNo, body);
      if (published) await publishPosts(config.board, [pstNo], published);
    },
    // Only the list reloads; the post is fetched fresh the next time it is opened.
    { invalidate: [POST_KEYS.lists(config.id)], markStale: [POST_KEYS.details(config.id)] },
  );
}
