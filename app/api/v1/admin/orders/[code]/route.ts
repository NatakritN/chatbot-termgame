import { requireAdminActor } from "@/lib/api/actor";
import { ok, route } from "@/lib/api/response";
import { getOrderDetailAdmin } from "@/lib/services/admin/orders";

type Ctx = { params: Promise<{ code: string }> };

export const GET = route<Ctx>(async (_req, { params }) => {
  await requireAdminActor();
  return ok(await getOrderDetailAdmin((await params).code));
});
