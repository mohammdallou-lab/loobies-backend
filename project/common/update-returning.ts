import type { EntityManager } from "typeorm";
// PostgresQueryRunner returns [records, affected] for raw UPDATE statements.
// A SELECT over a data-modifying CTE consistently returns just the records.
export function updateReturning(
  executor: Pick<EntityManager, "query">,
  sql: string,
  parameters: unknown[],
): Promise<Record<string, unknown>[]> {
  return executor.query(
    `WITH changed AS (${sql}) SELECT * FROM changed`,
    parameters,
  );
}
