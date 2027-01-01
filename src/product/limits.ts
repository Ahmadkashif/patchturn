import { db } from "../server/db.ts";

/** How to count each limit of your own in product.config.ts. "members" and "storageMb" are counted already. */
export const counters: Record<string, (workspaceId: string) => number> = {
  miles: (id) => (db().prepare("select coalesce(sum(metres), 0) n from road where workspace_id = ?").get(id) as { n: number }).n / 1609.344,
};
