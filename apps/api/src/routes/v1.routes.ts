import { Router, type Router as ExpressRouter } from 'express';

import { authRouter } from '../modules/auth/routes/auth.routes.js';
import { platformRouter } from '../modules/platform/routes/platform.routes.js';
import { notificationsRouter } from '../modules/notifications/routes/notifications.routes.js';

export const v1Router: ExpressRouter = Router();

v1Router.use('/auth', authRouter);
v1Router.use('/platform', platformRouter);
v1Router.use('/notifications', notificationsRouter);
