import { getApiKey } from "@/lib/api/api-key";
import { ok, parseBody, route } from "@/lib/api/response";
import { CreateOrderBody } from "@/lib/api/schemas";
import { createOrder } from "@/lib/services/orders";

export const POST = route(async (req) => {
  const body = await parseBody(req, CreateOrderBody);
  const apiKey = await getApiKey(req);

  // TODO(ขั้นที่ 3): ผูก userId จาก session เมื่อมีระบบ auth
  const order = await createOrder(
    body,
    apiKey
      ? { channel: "API", actor: `apikey:${apiKey.prefix}` }
      : { channel: "WEB", actor: "guest" },
  );
  return ok(order, { status: 201 });
});
