import { respond } from "./engine";
import { loadState, saveState } from "./session";
import type { BotContext, BotResponse } from "./types";

export type { BotAction, BotMessage, BotResponse, BotContext } from "./types";
export { CMD } from "./engine";

/**
 * จุดเข้าเดียวของทุกช่องทาง: โหลด state → engine → บันทึก state
 * @param sessionKey ระบุผู้คุยภายในช่องทาง (เช่น "user:<id>", "anon:<uuid>", LINE userId)
 * @param fallbackKey ถ้า sessionKey ไม่มีรายการค้าง ให้ดึง state จาก key นี้แทน แล้วล้างทิ้ง
 *   ใช้ตอนผู้ใช้เว็บเพิ่งล็อกอิน: รายการที่เลือกไว้ตอนยังไม่ล็อกอิน (anon:<uuid>) ย้ายมาที่บัญชี
 */
export async function processMessage(
  text: string,
  sessionKey: string,
  ctx: BotContext,
  fallbackKey?: string,
): Promise<BotResponse> {
  let state = await loadState(ctx.channel, sessionKey);
  if (state.step === "idle" && fallbackKey) {
    const carried = await loadState(ctx.channel, fallbackKey);
    if (carried.step !== "idle") {
      state = carried;
      await saveState(ctx.channel, fallbackKey, { step: "idle" });
    }
  }
  const { response, state: next } = await respond(text, state, ctx);
  await saveState(ctx.channel, sessionKey, next);
  return response;
}
