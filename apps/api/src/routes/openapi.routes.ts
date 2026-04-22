import { Router, type Router as ExpressRouter } from 'express';
import swaggerUi from 'swagger-ui-express';

import { generateOpenApiDocument } from '../openapi/document.js';

export function createOpenApiRouter(): ExpressRouter {
  const router = Router();
  const document = generateOpenApiDocument();

  router.get('/openapi.json', (_request, response) => response.json(document));
  router.use('/docs', swaggerUi.serve);
  router.get(
    '/docs',
    swaggerUi.setup(document, {
      explorer: true,
      customSiteTitle: 'Lingo-Abyssinia API Docs',
      swaggerOptions: {
        persistAuthorization: true,
      },
    }),
  );

  return router;
}
