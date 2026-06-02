import type { OpenAPIRegistry, RouteConfig } from '@asteasolutions/zod-to-openapi';

export type RouteDocConfig = Pick<
  RouteConfig,
  'description' | 'method' | 'operationId' | 'path' | 'request' | 'responses' | 'security' | 'summary' | 'tags'
>;

export function registerRouteDoc(registry: OpenAPIRegistry, route: RouteDocConfig) {
  registry.registerPath(route);
}
