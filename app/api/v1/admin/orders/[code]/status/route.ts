import { requireAdminActor } from "@/lib/api/actor";
import { UpdateOrderStatusBody } from "@/lib/api/admin-schemas";
import { ok, parseBody, route } from "@/lib/api/response";
import { setOrderStatus } from "@/lib/services/admin/orders";

type Ctx = { params: Promise<{ code: string }> };

export const PATCH = route<Ctx>(async (req, { params }) => {
  const actor = await requireAdminActor();
  const { status, note } = await parseBody(req, UpdateOrderStatusBody);
  return ok(await setOrderStatus((await params).code, status, note, actor));
});
