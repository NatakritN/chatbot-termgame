import { ok, route } from "@/lib/api/response";
import { getGameBySlug } from "@/lib/services/games";

type Ctx = { params: Promise<{ slug: string }> };

export const GET = route<Ctx>(async (_req, { params }) => {
  const { slug } = await params;
  return ok(await getGameBySlug(slug));
});
