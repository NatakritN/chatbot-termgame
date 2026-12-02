import { requireAdminActor } from "@/lib/api/actor";
import { GameUpdate } from "@/lib/api/admin-schemas";
import { ok, parseBody, route } from "@/lib/api/response";
import { getGameAdmin, updateGame } from "@/lib/services/admin/catalog";

type Ctx = { params: Promise<{ id: string }> };

export const GET = route<Ctx>(async (_req, { params }) => {
  await requireAdminActor();
  return ok(await getGameAdmin((await params).id));
});

export const PATCH = route<Ctx>(async (req, { params }) => {
  await requireAdminActor();
  return ok(await updateGame((await params).id, await parseBody(req, GameUpdate)));
});
