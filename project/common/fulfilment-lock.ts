import type { EntityManager } from "typeorm";
// Prototype tradeoff: serialize stock-changing fulfilment transactions so a mixed cart
// cannot invert the lock order of an independent sale/rental/box handover.
export async function lockFulfilment(m: EntityManager) {
  await m.query(
    `SELECT pg_advisory_xact_lock(hashtextextended('loobies-fulfilment',0))`,
  );
}
