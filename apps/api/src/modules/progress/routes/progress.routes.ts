import { Router, type Router as ExpressRouter } from 'express';

import {
  CertificateSummaryListEnvelopeSchema,
  DateWindowQuerySchema,
  LearnerBadgeAwardListEnvelopeSchema,
  LearnerAttemptListQuerySchema,
  LeaderboardQuerySchema,
  LearnerDashboardEnvelopeSchema,
  ProgressListEnvelopeSchema,
  StaffProgressReportEnvelopeSchema,
} from '@lingo/contracts';

import { parseObjectIdParam } from '../../../lib/http/object-id.js';
import { sendSuccess } from '../../../lib/http/response.js';
import { requireRole } from '../../../middleware/require-role.middleware.js';
import { validateRequest } from '../../../middleware/validate.middleware.js';
import {
  getLeaderboard,
  getLearnerCertificate,
  getLearnerDashboard,
  getStaffProgressReport,
  listLearnerBadges,
  listLearnerCertificates,
  listLearnerProgress,
} from '../services/progress.service.js';

export const learnerProgressRouter: ExpressRouter = Router();
export const staffReportsRouter: ExpressRouter = Router();

learnerProgressRouter.use(requireRole(['learner']));

learnerProgressRouter.get('/dashboard', async (request, response, next) => {
  try {
    const dashboard = await getLearnerDashboard(request.auth!.userId);

    return sendSuccess(response, dashboard, {
      requestId: request.requestContext.requestId,
    });
  } catch (error) {
    return next(error);
  }
});

learnerProgressRouter.get('/progress', async (request, response, next) => {
  try {
    const progress = await listLearnerProgress(request.auth!.userId);

    return sendSuccess(response, progress, {
      requestId: request.requestContext.requestId,
    });
  } catch (error) {
    return next(error);
  }
});

learnerProgressRouter.get(
  '/badges',
  validateRequest(LearnerAttemptListQuerySchema, 'query'),
  async (request, response, next) => {
    try {
      const badges = await listLearnerBadges(
        request.auth!.userId,
        LearnerAttemptListQuerySchema.parse(request.query),
      );

      return sendSuccess(response, badges, {
        requestId: request.requestContext.requestId,
      });
    } catch (error) {
      return next(error);
    }
  },
);

learnerProgressRouter.get(
  '/certificates',
  validateRequest(LearnerAttemptListQuerySchema, 'query'),
  async (request, response, next) => {
    try {
      const certificates = await listLearnerCertificates(
        request.auth!.userId,
        LearnerAttemptListQuerySchema.parse(request.query),
      );

      return sendSuccess(response, certificates, {
        requestId: request.requestContext.requestId,
      });
    } catch (error) {
      return next(error);
    }
  },
);

learnerProgressRouter.get(
  '/certificates/:certificateId',
  async (request, response, next) => {
    try {
      const certificateId = parseObjectIdParam(request.params, 'certificateId');
      const certificate = await getLearnerCertificate(
        request.auth!.userId,
        certificateId,
      );

      return sendSuccess(response, certificate, {
        requestId: request.requestContext.requestId,
      });
    } catch (error) {
      return next(error);
    }
  },
);

learnerProgressRouter.get(
  '/leaderboard',
  validateRequest(LeaderboardQuerySchema, 'query'),
  async (request, response, next) => {
    try {
      const leaderboard = await getLeaderboard(
        LeaderboardQuerySchema.parse(request.query),
      );

      return sendSuccess(response, leaderboard, {
        requestId: request.requestContext.requestId,
      });
    } catch (error) {
      return next(error);
    }
  },
);

staffReportsRouter.use(requireRole(['content_manager', 'system_admin']));

staffReportsRouter.get(
  '/progress',
  validateRequest(DateWindowQuerySchema, 'query'),
  async (request, response, next) => {
    try {
      const report = await getStaffProgressReport(
        DateWindowQuerySchema.parse(request.query),
      );

      return sendSuccess(response, report, {
        requestId: request.requestContext.requestId,
      });
    } catch (error) {
      return next(error);
    }
  },
);
