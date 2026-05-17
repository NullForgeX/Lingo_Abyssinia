import { Router, type Router as ExpressRouter } from 'express';

import { adminUsersRouter } from '../modules/admin/routes/admin-users.routes.js';
import { authRouter } from '../modules/auth/routes/auth.routes.js';
import { communityRouter } from '../modules/community/routes/community.routes.js';
import { contentRouter } from '../modules/curriculum/routes/content.routes.js';
import { learningRouter } from '../modules/curriculum/routes/learning.routes.js';
import { platformRouter } from '../modules/platform/routes/platform.routes.js';
import { notificationsRouter } from '../modules/notifications/routes/notifications.routes.js';
import {
  learnerProgressRouter,
  staffReportsRouter,
} from '../modules/progress/routes/progress.routes.js';

export const v1Router: ExpressRouter = Router();

v1Router.use('/auth', authRouter);
v1Router.use('/admin/users', adminUsersRouter);
v1Router.use('/community', communityRouter);
v1Router.use('/content', contentRouter);
v1Router.use('/learning', learningRouter);
v1Router.use('/learning', learnerProgressRouter);
v1Router.use('/platform', platformRouter);
v1Router.use('/notifications', notificationsRouter);
v1Router.use('/reports', staffReportsRouter);
