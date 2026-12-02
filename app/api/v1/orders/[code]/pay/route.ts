import { requireActor } from "@/lib/api/actor";
import { ok, route } from "@/lib/api/response";
import { payOrder } from "@/lib/services/orders";

type Ctx = { params: Promise<{ code: string }> };

/** Mock payment — ไม่มีเงินจริง */
export const POST = route<Ctx>(async (req, { params }) => {
  const actor = await requireActor(req);
  const { code } = await params;
  return ok(await payOrder(code, actor));
});
