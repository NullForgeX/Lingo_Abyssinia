import { Router, type Router as ExpressRouter } from 'express';

import { systemRouter } from '../modules/system/routes/system.routes.js';

export const healthRouter: ExpressRouter = Router();

healthRouter.use(systemRouter);
