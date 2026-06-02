import { Router, type Router as ExpressRouter } from 'express';

import { sendSuccess } from '../../../lib/http/response.js';
import { buildBootstrapPayload } from '../services/platform.service.js';

export const platformRouter: ExpressRouter = Router();

platformRouter.get('/bootstrap', (request, response) => {
  const payload = buildBootstrapPayload(request.auth);

  return sendSuccess(response, payload, {
    requestId: request.requestContext.requestId,
  });
});
