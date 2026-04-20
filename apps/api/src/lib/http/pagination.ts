import { PaginationQuerySchema } from '@lingo/contracts';

export function parsePaginationQuery(query: unknown) {
  return PaginationQuerySchema.parse(query);
}

