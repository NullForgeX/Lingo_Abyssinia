import type { AuthContext, RequestContext } from './auth.js';

declare global {
  namespace Express {
    interface Request {
      auth: AuthContext | null;
      requestContext: RequestContext;
    }
  }
}

export {};

