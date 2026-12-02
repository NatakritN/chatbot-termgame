import { createHash, randomBytes } from "node:crypto";
import { db } from "@/lib/db";
import { ApiError } from "./response";

export const API_KEY_HEADER = "x-api-key";
const KEY_PREFIX = "tg_";

export function hashApiKey(key: string) {
  return createHash("sha256").update(key).digest("hex");
}

/** สร้าง key ใหม่ — คืน key เต็ม (แสดงครั้งเดียว) และข้อมูลที่เก็บลง DB */
export function generateApiKey() {
  const key = KEY_PREFIX + randomBytes(24).toString("base64url");
  return { key, prefix: key.slice(0, 8), keyHash: hashApiKey(key) };
}

/**
 * ตรวจ header x-api-key
 * - ไม่มี header → คืน null (ให้ route ตัดสินใจเองว่าบังคับหรือไม่)
 * - มี header แต่ผิด/ถูกเพิกถอน → throw 401
 */
export async function getApiKey(req: Request) {
  const key = req.headers.get(API_KEY_HEADER);
  if (!key) return null;

  const apiKey = await db.apiKey.findUnique({ where: { keyHash: hashApiKey(key) } });
  if (!apiKey || apiKey.revokedAt) {
    throw new ApiError(401, "UNAUTHORIZED", "API key ไม่ถูกต้องหรือถูกยกเลิกแล้ว");
  }

  // ไม่ต้องรอ — แค่บันทึกเวลาใช้งานล่าสุด
  db.apiKey
    .update({ where: { id: apiKey.id }, data: { lastUsedAt: new Date() } })
    .catch(() => {});

  return apiKey;
}

export async function requireApiKey(req: Request) {
  const apiKey = await getApiKey(req);
  if (!apiKey) throw new ApiError(401, "UNAUTHORIZED", `ต้องส่ง header ${API_KEY_HEADER}`);
  return apiKey;
}
