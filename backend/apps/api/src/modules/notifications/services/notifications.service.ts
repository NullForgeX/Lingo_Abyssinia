import type {
  EngagementSourceType,
  Notification,
  NotificationListQuery,
  NotificationType,
} from '@lingo/contracts';
import { NotificationModel } from '@lingo/database';

import { AppError } from '../../../lib/http/app-error.js';

type IdLike = { toString(): string } | string;
type DateLike = Date | string;

type NotificationSource = {
  _id?: IdLike;
  id?: string;
  recipientUserId: IdLike;
  actorUserId?: IdLike | null;
  type: NotificationType;
  sourceType?: EngagementSourceType | null;
  sourceId?: IdLike | null;
  summary: {
    title: string;
    body?: string | null;
    actionUrl?: string | null;
  };
  readAt?: DateLike | null;
  deletedAt?: DateLike | null;
  createdAt: DateLike;
  updatedAt: DateLike;
};

export type NotificationCreateInput = {
  recipientUserId: string;
  actorUserId?: string;
  type: NotificationType;
  sourceType?: EngagementSourceType;
  sourceId?: string;
  summary: {
    title: string;
    body?: string;
    actionUrl?: string;
  };
};

function createNotFoundError(resourceName: string) {
  return new AppError(`${resourceName} was not found.`, {
    code: 'not_found',
    statusCode: 404,
  });
}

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

function getPagination(query: NotificationListQuery) {
  return {
    limit: query.pageSize,
    skip: (query.page - 1) * query.pageSize,
  };
}

function createPaginatedResult<TItem>(
  items: TItem[],
  totalItems: number,
  query: NotificationListQuery,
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

function toNotificationDto(notification: NotificationSource): Notification {
  return {
    id: notification.id ?? idToString(notification._id),
    recipientUserId: idToString(notification.recipientUserId),
    actorUserId: notification.actorUserId
      ? idToString(notification.actorUserId)
      : undefined,
    type: notification.type,
    sourceType: notification.sourceType ?? undefined,
    sourceId: notification.sourceId ? idToString(notification.sourceId) : undefined,
    summary: {
      title: notification.summary.title,
      body: notification.summary.body ?? undefined,
      actionUrl: notification.summary.actionUrl ?? undefined,
    },
    readAt: nullableDateToIsoString(notification.readAt),
    createdAt: dateToIsoString(notification.createdAt),
    updatedAt: dateToIsoString(notification.updatedAt),
    deletedAt: optionalDateToIsoString(notification.deletedAt),
  };
}

export async function createNotification(input: NotificationCreateInput) {
  if (input.sourceType && input.sourceId) {
    const filter = {
      recipientUserId: input.recipientUserId,
      type: input.type,
      sourceType: input.sourceType,
      sourceId: input.sourceId,
      deletedAt: null,
    };

    await NotificationModel.updateOne(
      filter,
      {
        $setOnInsert: {
          recipientUserId: input.recipientUserId,
          actorUserId: input.actorUserId ?? null,
          type: input.type,
          sourceType: input.sourceType,
          sourceId: input.sourceId,
          summary: input.summary,
        },
      },
      { upsert: true, runValidators: true },
    );

    const persisted = await NotificationModel.findOne(filter).lean();

    if (!persisted) {
      throw new AppError('Notification could not be persisted.', {
        code: 'internal_error',
        statusCode: 500,
      });
    }

    return toNotificationDto(persisted as NotificationSource);
  }

  const created = await NotificationModel.create({
    recipientUserId: input.recipientUserId,
    actorUserId: input.actorUserId ?? null,
    type: input.type,
    sourceType: input.sourceType ?? null,
    sourceId: input.sourceId ?? null,
    summary: input.summary,
  });

  return toNotificationDto(created.toObject() as NotificationSource);
}

export async function listUserNotifications(
  recipientUserId: string,
  query: NotificationListQuery,
) {
  const { limit, skip } = getPagination(query);
  const filter = {
    recipientUserId,
    deletedAt: null,
    ...(query.type ? { type: query.type } : {}),
    ...(query.unreadOnly ? { readAt: null } : {}),
  };
  const sortDirection = query.order === 'asc' ? 1 : -1;
  const [notifications, totalItems] = await Promise.all([
    NotificationModel.find(filter)
      .sort({ createdAt: sortDirection, _id: sortDirection })
      .skip(skip)
      .limit(limit)
      .lean(),
    NotificationModel.countDocuments(filter),
  ]);

  return createPaginatedResult(
    notifications.map((notification) =>
      toNotificationDto(notification as NotificationSource),
    ),
    totalItems,
    query,
  );
}

export async function getUnreadNotificationCount(recipientUserId: string) {
  const unreadCount = await NotificationModel.countDocuments({
    recipientUserId,
    readAt: null,
    deletedAt: null,
  });

  return { unreadCount };
}

export async function markNotificationRead(
  recipientUserId: string,
  notificationId: string,
) {
  const existingNotification = await NotificationModel.findOne({
    _id: notificationId,
    recipientUserId,
    deletedAt: null,
  }).lean();

  if (!existingNotification) {
    throw createNotFoundError('Notification');
  }

  if (existingNotification.readAt) {
    return toNotificationDto(existingNotification as NotificationSource);
  }

  const notification = await NotificationModel.findOneAndUpdate(
    {
      _id: notificationId,
      recipientUserId,
      deletedAt: null,
      readAt: null,
    },
    {
      $set: {
        readAt: new Date(),
      },
    },
    {
      returnDocument: 'after',
      runValidators: true,
    },
  ).lean();

  return toNotificationDto(
    (notification ?? existingNotification) as NotificationSource,
  );
}

export async function markAllNotificationsRead(recipientUserId: string) {
  const readAt = new Date();

  await NotificationModel.updateMany(
    {
      recipientUserId,
      readAt: null,
      deletedAt: null,
    },
    {
      $set: {
        readAt,
      },
    },
  );

  return getUnreadNotificationCount(recipientUserId);
}
