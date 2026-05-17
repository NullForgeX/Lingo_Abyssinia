import type { ForumPost, ForumThread } from '@lingo/contracts';

type IdLike = { toString(): string } | string;
type DateLike = Date | string;

export type ForumThreadSource = {
  _id?: IdLike;
  id?: string;
  authorUserId: IdLike;
  languageId?: IdLike | null;
  lessonId?: IdLike | null;
  title: string;
  moderationState: ForumThread['moderationState'];
  replyCount: number;
  lastActivityAt?: DateLike | null;
  lockedAt?: DateLike | null;
  deletedAt?: DateLike | null;
  createdAt: DateLike;
  updatedAt: DateLike;
};

export type ForumPostSource = {
  _id?: IdLike;
  id?: string;
  threadId: IdLike;
  authorUserId: IdLike;
  parentPostId?: IdLike | null;
  content: string;
  moderationState: ForumPost['moderationState'];
  moderatedAt?: DateLike | null;
  moderatedByUserId?: IdLike | null;
  deletedAt?: DateLike | null;
  createdAt: DateLike;
  updatedAt: DateLike;
};

function idToString(value: IdLike | undefined) {
  return String(value);
}

function dateToIsoString(value: DateLike) {
  return value instanceof Date ? value.toISOString() : value;
}

function nullableDateToIsoString(value: DateLike | null | undefined) {
  return value ? dateToIsoString(value) : null;
}

function optionalDateToIsoString(value: DateLike | null | undefined) {
  return value ? dateToIsoString(value) : undefined;
}

export function toForumThreadDto(thread: ForumThreadSource): ForumThread {
  return {
    id: thread.id ?? idToString(thread._id),
    authorUserId: idToString(thread.authorUserId),
    languageId: thread.languageId ? idToString(thread.languageId) : undefined,
    lessonId: thread.lessonId ? idToString(thread.lessonId) : undefined,
    title: thread.title,
    moderationState: thread.moderationState,
    replyCount: thread.replyCount,
    lastActivityAt: nullableDateToIsoString(thread.lastActivityAt),
    lockedAt: nullableDateToIsoString(thread.lockedAt),
    createdAt: dateToIsoString(thread.createdAt),
    updatedAt: dateToIsoString(thread.updatedAt),
    deletedAt: optionalDateToIsoString(thread.deletedAt),
  };
}

export function toForumPostDto(post: ForumPostSource): ForumPost {
  return {
    id: post.id ?? idToString(post._id),
    threadId: idToString(post.threadId),
    authorUserId: idToString(post.authorUserId),
    parentPostId: post.parentPostId
      ? idToString(post.parentPostId)
      : undefined,
    content: post.content,
    moderationState: post.moderationState,
    moderatedAt: nullableDateToIsoString(post.moderatedAt),
    moderatedByUserId: post.moderatedByUserId
      ? idToString(post.moderatedByUserId)
      : undefined,
    createdAt: dateToIsoString(post.createdAt),
    updatedAt: dateToIsoString(post.updatedAt),
    deletedAt: optionalDateToIsoString(post.deletedAt),
  };
}
