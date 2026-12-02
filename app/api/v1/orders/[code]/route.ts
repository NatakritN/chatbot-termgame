import { ok, route } from "@/lib/api/response";
import { getOrderByCode } from "@/lib/services/orders";

type Ctx = { params: Promise<{ code: string }> };

export const GET = route<Ctx>(async (_req, { params }) => {
  const { code } = await params;
  return ok(await getOrderByCode(code));
});
