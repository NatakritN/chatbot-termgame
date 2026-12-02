import type { Channel, Prisma } from "@prisma/client";
import { db } from "@/lib/db";
import type { BotState } from "./types";

/** คุยค้างไว้นานกว่านี้ → เริ่มใหม่ (กันกด "ยืนยัน" ออเดอร์เก่าที่ลืมไปแล้ว) */
const SESSION_TTL_MS = 30 * 60 * 1000;

const VALID_STEPS = new Set<BotState["step"]>(["idle", "choose_package", "enter_uid", "confirm", "await_order_code"]);

export async function loadState(channel: Channel, externalId: string): Promise<BotState> {
  const row = await db.botSession.findUnique({ where: { channel_externalId: { channel, externalId } } });
  if (!row || Date.now() - row.updatedAt.getTime() > SESSION_TTL_MS) return { step: "idle" };
  const state = row.state as { step?: string } | null;
  return state?.step && VALID_STEPS.has(state.step as BotState["step"]) ? (state as BotState) : { step: "idle" };
}

export async function saveState(channel: Channel, externalId: string, state: BotState) {
  const json = state as unknown as Prisma.InputJsonValue;
  await db.botSession.upsert({
    where: { channel_externalId: { channel, externalId } },
    create: { channel, externalId, state: json },
    update: { state: json },
  });
}
