import { requireAdminActor } from "@/lib/api/actor";
import { AdminOrderQuery } from "@/lib/api/admin-schemas";
import { ok, route } from "@/lib/api/response";
import { searchOrders } from "@/lib/services/admin/orders";

export const GET = route(async (req) => {
  await requireAdminActor();
  const query = AdminOrderQuery.parse(Object.fromEntries(new URL(req.url).searchParams));
  return ok(await searchOrders(query));
});
