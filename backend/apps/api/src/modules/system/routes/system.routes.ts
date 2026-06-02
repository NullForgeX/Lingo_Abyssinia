import { Router, type Router as ExpressRouter } from 'express';

import { sendSuccess } from '../../../lib/http/response.js';
import { getHealthReport, getReadinessReport } from '../services/system.service.js';

export const systemRouter: ExpressRouter = Router();

systemRouter.get('/healthz', (_request, response) => {
  return sendSuccess(response, getHealthReport());
});

systemRouter.get('/readyz', (_request, response) => {
  const report = getReadinessReport();
  const statusCode = report.status === 'ready' ? 200 : 503;

  return sendSuccess(response.status(statusCode), report);
});
