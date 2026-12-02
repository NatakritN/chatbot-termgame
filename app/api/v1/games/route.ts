import { ok, route } from "@/lib/api/response";
import { listGames } from "@/lib/services/games";

export const GET = route(async () => ok(await listGames()));
