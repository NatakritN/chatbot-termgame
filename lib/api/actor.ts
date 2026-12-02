import { auth } from "@/lib/auth";
import type { Actor } from "@/lib/services/actor";
import { getApiKey } from "./api-key";
import { ApiError } from "./response";

/** Actor จาก session ของเว็บ (ใช้ได้ทั้ง route handler, server component, server action) */
export async function getSessionActor(): Promise<Extract<Actor, { kind: "user" }> | null> {
  const session = await auth();
  if (!session?.user?.id) return null;
  return { kind: "user", userId: session.user.id, role: session.user.role };
}

/** API key (ถ้าส่ง header มา) มาก่อน session */
export async function getActor(req: Request): Promise<Actor | null> {
  const apiKey = await getApiKey(req);
  if (apiKey) return { kind: "apikey", apiKeyId: apiKey.id, prefix: apiKey.prefix };
  return getSessionActor();
}

export async function requireActor(req: Request): Promise<Actor> {
  const actor = await getActor(req);
  if (!actor) throw new ApiError(401, "UNAUTHORIZED", "กรุณาเข้าสู่ระบบ หรือส่ง x-api-key");
  return actor;
}

export async function requireSessionActor() {
  const actor = await getSessionActor();
  if (!actor) throw new ApiError(401, "UNAUTHORIZED", "กรุณาเข้าสู่ระบบ");
  return actor;
}
