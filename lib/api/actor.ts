import { auth } from "@/lib/auth";
import { db } from "@/lib/db";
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

/**
 * Admin เท่านั้น — เช็ก role จาก DB ซ้ำ (role ใน JWT อาจเก่า ถ้าถูกลดสิทธิ์ภายหลัง)
 * API key ใช้กับ /admin ไม่ได้
 */
export async function getAdminActor() {
  const actor = await getSessionActor();
  if (!actor) return { actor: null, reason: "UNAUTHENTICATED" as const };
  const user = await db.user.findUnique({ where: { id: actor.userId }, select: { role: true } });
  if (user?.role !== "ADMIN") return { actor: null, reason: "FORBIDDEN" as const };
  return { actor: { ...actor, role: "ADMIN" as const }, reason: null };
}

export async function requireAdminActor() {
  const { actor, reason } = await getAdminActor();
  if (reason === "UNAUTHENTICATED") throw new ApiError(401, "UNAUTHORIZED", "กรุณาเข้าสู่ระบบ");
  if (!actor) throw new ApiError(403, "FORBIDDEN", "ต้องเป็นผู้ดูแลระบบ");
  return actor;
}
