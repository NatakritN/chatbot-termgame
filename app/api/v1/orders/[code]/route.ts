import { requireActor } from "@/lib/api/actor";
import { ok, route } from "@/lib/api/response";
import { getOrderByCode } from "@/lib/services/orders";

type Ctx = { params: Promise<{ code: string }> };

export const GET = route<Ctx>(async (req, { params }) => {
  const actor = await requireActor(req);
  const { code } = await params;
  return ok(await getOrderByCode(code, actor));
});
