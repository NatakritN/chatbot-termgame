import { requireAdminActor } from "@/lib/api/actor";
import { ok, route } from "@/lib/api/response";
import { revokeApiKey } from "@/lib/services/admin/api-keys";

type Ctx = { params: Promise<{ id: string }> };

/** ยกเลิก key (soft — เก็บประวัติไว้) */
export const DELETE = route<Ctx>(async (_req, { params }) => {
  await requireAdminActor();
  return ok(await revokeApiKey((await params).id));
});
