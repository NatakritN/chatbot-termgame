import { requireSessionActor } from "@/lib/api/actor";
import { ok, route } from "@/lib/api/response";
import { listOrdersForUser } from "@/lib/services/orders";

export const GET = route(async () => {
  const actor = await requireSessionActor();
  return ok(await listOrdersForUser(actor.userId));
});
