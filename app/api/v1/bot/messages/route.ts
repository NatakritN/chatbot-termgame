import { getActor } from "@/lib/api/actor";
import { ok, parseBody, route } from "@/lib/api/response";
import { BotMessageBody } from "@/lib/api/schemas";
import { processMessage } from "@/lib/bot";

/**
 * คุยกับบอท — ใช้ได้ 3 แบบ
 * - ผู้ใช้เว็บที่ล็อกอิน: state ผูกกับบัญชี (เปิดหลายแท็บก็คุยต่อกันได้)
 * - ผู้ใช้เว็บที่ยังไม่ล็อกอิน: state ผูกกับ sessionId (ดูเมนู/แพ็กเกจได้ สั่งซื้อต้องล็อกอิน)
 * - ระบบภายนอกที่มี x-api-key: state ผูกกับ key + sessionId, ออเดอร์บันทึกเป็น channel API
 */
export const POST = route(async (req) => {
  const { sessionId, text } = await parseBody(req, BotMessageBody);
  const actor = await getActor(req);
  const baseUrl = process.env.NEXT_PUBLIC_APP_URL?.replace(/\/$/, "") || new URL(req.url).origin;

  if (actor?.kind === "apikey") {
    return ok(await processMessage(text, `apikey:${actor.prefix}:${sessionId}`, { channel: "API", actor, baseUrl }));
  }
  const sessionKey = actor?.kind === "user" ? `user:${actor.userId}` : `anon:${sessionId}`;
  // เพิ่งล็อกอิน → พารายการที่เลือกไว้ตอนยังไม่ล็อกอินมาด้วย
  const fallbackKey = actor?.kind === "user" ? `anon:${sessionId}` : undefined;
  return ok(await processMessage(text, sessionKey, { channel: "WEB_BOT", actor, baseUrl }, fallbackKey));
});
