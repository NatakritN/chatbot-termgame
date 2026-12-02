import { getApiKey } from "@/lib/api/api-key";
import { ok, route } from "@/lib/api/response";
import { payOrder } from "@/lib/services/orders";

type Ctx = { params: Promise<{ code: string }> };

/** Mock payment — ไม่มีเงินจริง */
export const POST = route<Ctx>(async (req, { params }) => {
  const { code } = await params;
  const apiKey = await getApiKey(req);
  // TODO(ขั้นที่ 3): จำกัดให้เจ้าของออเดอร์ / admin เท่านั้น
  return ok(await payOrder(code, apiKey ? `apikey:${apiKey.prefix}` : "guest"));
});
