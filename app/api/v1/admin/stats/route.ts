import { requireAdminActor } from "@/lib/api/actor";
import { ok, route } from "@/lib/api/response";
import { getDashboardStats } from "@/lib/services/admin/stats";

export const GET = route(async () => {
  await requireAdminActor();
  return ok(await getDashboardStats());
});
