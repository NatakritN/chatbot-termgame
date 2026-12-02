import { requireAdminActor } from "@/lib/api/actor";
import { GameInput } from "@/lib/api/admin-schemas";
import { ok, parseBody, route } from "@/lib/api/response";
import { createGame, listGamesAdmin } from "@/lib/services/admin/catalog";

export const GET = route(async () => {
  await requireAdminActor();
  return ok(await listGamesAdmin());
});

export const POST = route(async (req) => {
  await requireAdminActor();
  return ok(await createGame(await parseBody(req, GameInput)), { status: 201 });
});
