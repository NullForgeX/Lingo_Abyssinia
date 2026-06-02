import type {
  CommunityPostCreateRequest,
  CommunityThreadCreateRequest,
  CommunityThreadListQuery,
  ModerationUpdateRequest,
} from '@lingo/contracts';
import {
  ForumPostModel,
  ForumThreadModel,
  LanguageModel,
  LessonModel,
  UserModel,
} from '@lingo/database';

import { eventBus, AppEventKeys } from '../../../lib/events/event-bus.js';
import { AppError } from '../../../lib/http/app-error.js';
import {
  getLearnerLanguageVisibilityFilter,
  getLearnerPublishableVisibilityFilter,
} from '../../curriculum/services/curriculum.dto.js';
import {
  toForumPostDto,
  toForumThreadDto,
  type ForumPostSource,
  type ForumThreadSource,
} from './community.dto.js';

function createNotFoundError(resourceName: string) {
  return new AppError(`${resourceName} was not found.`, {
    code: 'not_found',
    statusCode: 404,
  });
}

function createConflictError(message: string) {
  return new AppError(message, {
    code: 'conflict',
    statusCode: 409,
  });
}

function getPagination(query: CommunityThreadListQuery) {
  return {
    limit: query.pageSize,
    skip: (query.page - 1) * query.pageSize,
  };
}

function createPaginatedResult<TItem>(
  items: TItem[],
  totalItems: number,
  query: CommunityThreadListQuery,
) {
  return {
    items,
    pagination: {
      page: query.page,
      pageSize: query.pageSize,
      totalItems,
      totalPages: Math.ceil(totalItems / query.pageSize),
    },
  };
}

async function ensureVisibleLanguage(languageId: string) {
  const language = await LanguageModel.findOne({
    _id: languageId,
    ...getLearnerLanguageVisibilityFilter(),
  }).lean();

  if (!language) {
    throw createNotFoundError('Language');
  }

  return language;
}

async function ensureVisibleLesson(lessonId: string) {
  const lesson = await LessonModel.findOne({
    _id: lessonId,
    ...getLearnerPublishableVisibilityFilter(),
  }).lean();

  if (!lesson) {
    throw createNotFoundError('Lesson');
  }

  await ensureVisibleLanguage(String(lesson.languageId));

  return lesson;
}

async function getVisibleThread(threadId: string) {
  const thread = await ForumThreadModel.findOne({
    _id: threadId,
    moderationState: 'visible',
    deletedAt: null,
  }).lean();

  if (!thread) {
    throw createNotFoundError('Thread');
  }

  return thread;
}

async function getThreadForStaff(threadId: string) {
  const thread = await ForumThreadModel.findOne({
    _id: threadId,
    deletedAt: null,
  }).lean();

  if (!thread) {
    throw createNotFoundError('Thread');
  }

  return thread;
}

async function getPostForStaff(postId: string) {
  const post = await ForumPostModel.findOne({
    _id: postId,
    deletedAt: null,
  }).lean();

  if (!post) {
    throw createNotFoundError('Post');
  }

  return post;
}

export async function listCommunityThreads(query: CommunityThreadListQuery) {
  const { limit, skip } = getPagination(query);
  const filter = {
    deletedAt: null,
    moderationState: query.moderationState ?? 'visible',
    ...(query.languageId ? { languageId: query.languageId } : {}),
    ...(query.lessonId ? { lessonId: query.lessonId } : {}),
  };
  const sortDirection = query.order === 'asc' ? 1 : -1;
  const [threads, totalItems] = await Promise.all([
    ForumThreadModel.find(filter)
      .sort({ lastActivityAt: sortDirection, createdAt: sortDirection, _id: sortDirection })
      .skip(skip)
      .limit(limit)
      .lean(),
    ForumThreadModel.countDocuments(filter),
  ]);

  return createPaginatedResult(
    threads.map((thread) => toForumThreadDto(thread as ForumThreadSource)),
    totalItems,
    query,
  );
}

export async function getCommunityThread(threadId: string) {
  const thread = await getVisibleThread(threadId);

  return toForumThreadDto(thread as ForumThreadSource);
}

export async function createCommunityThread(
  authorUserId: string,
  request: CommunityThreadCreateRequest,
) {
  let languageId = request.languageId;
  const lessonId = request.lessonId;

  if (lessonId) {
    const lesson = await ensureVisibleLesson(lessonId);
    languageId = String(lesson.languageId);
  } else if (languageId) {
    await ensureVisibleLanguage(languageId);
  }

  const created = await ForumThreadModel.create({
    authorUserId,
    languageId: languageId ?? null,
    lessonId: lessonId ?? null,
    title: request.title,
    lastActivityAt: new Date(),
  });

  return toForumThreadDto(created.toObject() as ForumThreadSource);
}

export async function listCommunityThreadPosts(
  threadId: string,
  query: CommunityThreadListQuery,
) {
  await getVisibleThread(threadId);

  const { limit, skip } = getPagination(query);
  const filter = {
    threadId,
    deletedAt: null,
    moderationState: query.moderationState ?? 'visible',
  };
  const sortDirection = query.order === 'asc' ? 1 : -1;
  const [posts, totalItems] = await Promise.all([
    ForumPostModel.find(filter)
      .sort({ createdAt: sortDirection, _id: sortDirection })
      .skip(skip)
      .limit(limit)
      .lean(),
    ForumPostModel.countDocuments(filter),
  ]);

  return createPaginatedResult(
    posts.map((post) => toForumPostDto(post as ForumPostSource)),
    totalItems,
    query,
  );
}

export async function createCommunityThreadPost(
  authorUserId: string,
  threadId: string,
  request: CommunityPostCreateRequest,
) {
  const thread = await getVisibleThread(threadId);

  if (thread.lockedAt) {
    throw createConflictError('Thread is locked.');
  }

  if (request.parentPostId) {
    const parentPost = await ForumPostModel.findOne({
      _id: request.parentPostId,
      threadId,
      moderationState: 'visible',
      deletedAt: null,
    }).lean();

    if (!parentPost) {
      throw createNotFoundError('Parent post');
    }
  }

  const created = await ForumPostModel.create({
    threadId,
    authorUserId,
    parentPostId: request.parentPostId ?? null,
    content: request.content,
  });
  const now = new Date();

  await ForumThreadModel.updateOne(
    { _id: threadId },
    {
      $inc: { replyCount: 1 },
      $set: { lastActivityAt: now },
    },
  );

  if (String(thread.authorUserId) !== authorUserId) {
    eventBus.emit(AppEventKeys.COMMUNITY_REPLY, {
      actorId: authorUserId,
      threadId,
      replyId: String(created._id),
      threadOwnerId: String(thread.authorUserId),
      timestamp: now.toISOString(),
    });
  }

  return toForumPostDto(created.toObject() as ForumPostSource);
}

export async function moderateCommunityThread(
  moderatorUserId: string,
  threadId: string,
  request: ModerationUpdateRequest,
) {
  await getThreadForStaff(threadId);

  const updated = await ForumThreadModel.findOneAndUpdate(
    {
      _id: threadId,
      deletedAt: null,
    },
    {
      $set: {
        moderationState: request.moderationState,
      },
    },
    {
      returnDocument: 'after',
      runValidators: true,
    },
  ).lean();

  if (!updated) {
    throw createNotFoundError('Thread');
  }

  if (request.moderationState !== 'visible') {
    await createModerationNotification({
      recipientUserId: String(updated.authorUserId),
      actorUserId: moderatorUserId,
      sourceType: 'forum_thread',
      sourceId: threadId,
      title: 'Discussion moderated',
      body: 'A discussion you created was updated by a moderator.',
    });
  }

  return toForumThreadDto(updated as ForumThreadSource);
}

export async function moderateCommunityPost(
  moderatorUserId: string,
  postId: string,
  request: ModerationUpdateRequest,
) {
  await getPostForStaff(postId);

  const updated = await ForumPostModel.findOneAndUpdate(
    {
      _id: postId,
      deletedAt: null,
    },
    {
      $set: {
        moderationState: request.moderationState,
        moderatedAt: new Date(),
        moderatedByUserId: moderatorUserId,
      },
    },
    {
      returnDocument: 'after',
      runValidators: true,
    },
  ).lean();

  if (!updated) {
    throw createNotFoundError('Post');
  }

  if (request.moderationState !== 'visible') {
    await createModerationNotification({
      recipientUserId: String(updated.authorUserId),
      actorUserId: moderatorUserId,
      sourceType: 'forum_post',
      sourceId: postId,
      title: 'Reply moderated',
      body: 'A reply you posted was updated by a moderator.',
    });
  }

  return toForumPostDto(updated as ForumPostSource);
}

async function createModerationNotification(input: {
  recipientUserId: string;
  actorUserId: string;
  sourceType: 'forum_thread' | 'forum_post';
  sourceId: string;
  title: string;
  body: string;
}) {
  const { createNotification } = await import(
    '../../notifications/services/notifications.service.js'
  );

  const recipient = await UserModel.findOne({
    _id: input.recipientUserId,
    deletedAt: null,
  }).lean();

  if (!recipient) {
    return null;
  }

  return createNotification({
    recipientUserId: input.recipientUserId,
    actorUserId: input.actorUserId,
    type: 'content_alert',
    sourceType: input.sourceType,
    sourceId: input.sourceId,
    summary: {
      title: input.title,
      body: input.body,
    },
  });
}
