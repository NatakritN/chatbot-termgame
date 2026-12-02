import { requireActor } from "@/lib/api/actor";
import { ok, parseBody, route } from "@/lib/api/response";
import { CreateOrderBody } from "@/lib/api/schemas";
import { createOrder } from "@/lib/services/orders";

export const POST = route(async (req) => {
  const actor = await requireActor(req);
  const body = await parseBody(req, CreateOrderBody);
  return ok(await createOrder(body, actor), { status: 201 });
});
