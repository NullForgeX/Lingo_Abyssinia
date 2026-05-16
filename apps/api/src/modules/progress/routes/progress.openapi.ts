import {
  CertificateSummaryEnvelopeSchema,
  CertificateSummaryListEnvelopeSchema,
  DateWindowQuerySchema,
  LeaderboardListEnvelopeSchema,
  LeaderboardQuerySchema,
  LearnerBadgeAwardListEnvelopeSchema,
  LearnerAttemptListQuerySchema,
  LearnerDashboardEnvelopeSchema,
  ObjectIdStringSchema,
  ProgressListEnvelopeSchema,
  StaffProgressReportEnvelopeSchema,
} from '@lingo/contracts';
import { z } from 'zod';

import {
  createJsonResponse,
  type OpenApiContext,
} from '../../../openapi/common.js';
import { registerRouteDoc } from '../../../openapi/route-doc.js';

const certificateParamsSchema = z.object({
  certificateId: ObjectIdStringSchema,
});

export function registerProgressOpenApi(context: OpenApiContext) {
  registerRouteDoc(context.registry, {
    method: 'get',
    path: '/api/v1/learning/dashboard',
    operationId: 'getLearnerDashboard',
    summary: 'Get learner dashboard',
    description:
      'Returns learner-owned progress, XP, streak, recent attempts, badges, and certificates.',
    tags: ['Learning'],
    security: context.security.accessTokenCookie,
    responses: {
      200: createJsonResponse(
        'Learner dashboard returned successfully.',
        LearnerDashboardEnvelopeSchema,
      ),
      401: context.errorResponses['401'],
      403: context.errorResponses['403'],
      500: context.errorResponses['500'],
    },
  });

  registerRouteDoc(context.registry, {
    method: 'get',
    path: '/api/v1/learning/progress',
    operationId: 'listLearnerProgress',
    summary: 'List learner progress rollups',
    description:
      'Lists learner-owned progress rollups across language, unit, and lesson scopes.',
    tags: ['Learning'],
    security: context.security.accessTokenCookie,
    responses: {
      200: createJsonResponse(
        'Learner progress returned successfully.',
        ProgressListEnvelopeSchema,
      ),
      401: context.errorResponses['401'],
      403: context.errorResponses['403'],
      500: context.errorResponses['500'],
    },
  });

  registerRouteDoc(context.registry, {
    method: 'get',
    path: '/api/v1/learning/badges',
    operationId: 'listLearnerBadges',
    summary: 'List learner badge awards',
    description:
      'Lists active badge awards owned by the authenticated learner.',
    tags: ['Learning'],
    security: context.security.accessTokenCookie,
    request: {
      query: LearnerAttemptListQuerySchema,
    },
    responses: {
      200: createJsonResponse(
        'Learner badges returned successfully.',
        LearnerBadgeAwardListEnvelopeSchema,
      ),
      400: context.errorResponses['400'],
      401: context.errorResponses['401'],
      403: context.errorResponses['403'],
      500: context.errorResponses['500'],
    },
  });

  registerRouteDoc(context.registry, {
    method: 'get',
    path: '/api/v1/learning/certificates',
    operationId: 'listLearnerCertificates',
    summary: 'List learner certificates',
    description:
      'Lists certificate summaries owned by the authenticated learner.',
    tags: ['Learning'],
    security: context.security.accessTokenCookie,
    request: {
      query: LearnerAttemptListQuerySchema,
    },
    responses: {
      200: createJsonResponse(
        'Learner certificates returned successfully.',
        CertificateSummaryListEnvelopeSchema,
      ),
      400: context.errorResponses['400'],
      401: context.errorResponses['401'],
      403: context.errorResponses['403'],
      500: context.errorResponses['500'],
    },
  });

  registerRouteDoc(context.registry, {
    method: 'get',
    path: '/api/v1/learning/certificates/{certificateId}',
    operationId: 'getLearnerCertificate',
    summary: 'Get learner certificate',
    description:
      'Returns one certificate summary owned by the authenticated learner.',
    tags: ['Learning'],
    security: context.security.accessTokenCookie,
    request: {
      params: certificateParamsSchema,
    },
    responses: {
      200: createJsonResponse(
        'Learner certificate returned successfully.',
        CertificateSummaryEnvelopeSchema,
      ),
      400: context.errorResponses['400'],
      401: context.errorResponses['401'],
      403: context.errorResponses['403'],
      404: context.errorResponses['404'],
      500: context.errorResponses['500'],
    },
  });

  registerRouteDoc(context.registry, {
    method: 'get',
    path: '/api/v1/learning/leaderboard',
    operationId: 'getLeaderboard',
    summary: 'Get learner leaderboard',
    description:
      'Returns a privacy-safe XP leaderboard with learner display names and aggregate counts.',
    tags: ['Learning'],
    security: context.security.accessTokenCookie,
    request: {
      query: LeaderboardQuerySchema,
    },
    responses: {
      200: createJsonResponse(
        'Leaderboard returned successfully.',
        LeaderboardListEnvelopeSchema,
      ),
      400: context.errorResponses['400'],
      401: context.errorResponses['401'],
      403: context.errorResponses['403'],
      500: context.errorResponses['500'],
    },
  });

  registerRouteDoc(context.registry, {
    method: 'get',
    path: '/api/v1/reports/progress',
    operationId: 'getStaffProgressReport',
    summary: 'Get staff progress report',
    description:
      'Returns staff-safe aggregate engagement, completion, performance, and certificate metrics.',
    tags: ['Reports'],
    security: context.security.accessTokenCookie,
    request: {
      query: DateWindowQuerySchema,
    },
    responses: {
      200: createJsonResponse(
        'Progress report returned successfully.',
        StaffProgressReportEnvelopeSchema,
      ),
      400: context.errorResponses['400'],
      401: context.errorResponses['401'],
      403: context.errorResponses['403'],
      500: context.errorResponses['500'],
    },
  });
}
