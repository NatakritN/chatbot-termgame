import { requireAdminActor } from "@/lib/api/actor";
import { PackageUpdate } from "@/lib/api/admin-schemas";
import { ok, parseBody, route } from "@/lib/api/response";
import { updatePackage } from "@/lib/services/admin/catalog";

type Ctx = { params: Promise<{ id: string }> };

export const PATCH = route<Ctx>(async (req, { params }) => {
  await requireAdminActor();
  return ok(await updatePackage((await params).id, await parseBody(req, PackageUpdate)));
});
