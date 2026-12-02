import { requireAdminActor } from "@/lib/api/actor";
import { CreateApiKeyBody } from "@/lib/api/admin-schemas";
import { ok, parseBody, route } from "@/lib/api/response";
import { createApiKey, listApiKeys } from "@/lib/services/admin/api-keys";

export const GET = route(async () => {
  await requireAdminActor();
  return ok(await listApiKeys());
});

export const POST = route(async (req) => {
  const actor = await requireAdminActor();
  const { name } = await parseBody(req, CreateApiKeyBody);
  return ok(await createApiKey(name, actor.userId), { status: 201 });
});
