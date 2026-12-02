import { requireAdminActor } from "@/lib/api/actor";
import { PackageInput } from "@/lib/api/admin-schemas";
import { ok, parseBody, route } from "@/lib/api/response";
import { createPackage } from "@/lib/services/admin/catalog";

type Ctx = { params: Promise<{ id: string }> };

export const POST = route<Ctx>(async (req, { params }) => {
  await requireAdminActor();
  return ok(await createPackage((await params).id, await parseBody(req, PackageInput)), { status: 201 });
});
