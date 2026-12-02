import type { BotActionSchema, BotMessageSchema, BotResponseSchema, z } from "@/lib/api/schemas";
import type { Actor } from "@/lib/services/actor";

/**
 * รูปแบบคำตอบกลางของบอท — ไม่ผูกกับช่องทาง
 * web widget ใช้ BotResponse ตรงๆ, LINE แปลงผ่าน adapters/line.ts
 * (นิยามด้วย Zod ใน lib/api/schemas.ts เพื่อให้ตรงกับ /docs)
 */

export type BotAction = z.infer<typeof BotActionSchema>;
export type BotMessage = z.infer<typeof BotMessageSchema>;
export type BotResponse = z.infer<typeof BotResponseSchema>;

/** สถานะการสนทนา — เก็บใน BotSession.state */
export type BotState =
  | { step: "idle" }
  | { step: "choose_package"; gameSlug: string }
  | { step: "enter_uid"; gameSlug: string; packageId: string }
  | { step: "confirm"; gameSlug: string; packageId: string; playerUid: string }
  | { step: "await_order_code" };

export type BotChannel = "WEB_BOT" | "LINE" | "API";

export interface BotContext {
  channel: BotChannel;
  /** ใครคุยอยู่ — null = ผู้ใช้เว็บที่ยังไม่ล็อกอิน */
  actor: Actor | null;
  /** ต่อหน้าลิงก์ (LINE ต้องเป็น absolute URL, เว็บใช้ "" ได้) */
  baseUrl: string;
  /** LINE userId ของผู้คุย (ขั้นที่ 6) */
  lineUserId?: string | null;
}
