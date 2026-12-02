import { randomInt } from "node:crypto";
import { Prisma, type Channel, type Game, type Order } from "@prisma/client";
import { db } from "@/lib/db";
import { ApiError } from "@/lib/api/response";
import type { TCreateOrderBody, TOrderDto } from "@/lib/api/schemas";
import { formatBaht } from "@/lib/money";

// ไม่มี 0/O/1/I/L เพื่อให้อ่าน/พิมพ์ในแชตได้ไม่สับสน
const CODE_ALPHABET = "23456789ABCDEFGHJKMNPQRSTUVWXYZ";

export function generateOrderCode() {
  let s = "";
  for (let i = 0; i < 6; i++) s += CODE_ALPHABET[randomInt(CODE_ALPHABET.length)];
  return `TG-${s}`;
}

/** ผู้ใช้อาจพิมพ์ตัวเล็ก/ไม่มีขีด เช่น "tg7k3f9q" → "TG-7K3F9Q" */
export function normalizeOrderCode(input: string) {
  const s = input.trim().toUpperCase().replace(/[^A-Z0-9]/g, "");
  return s.startsWith("TG") ? `TG-${s.slice(2)}` : `TG-${s}`;
}

type OrderWithGame = Order & { game: Pick<Game, "slug" | "name"> };

export function toOrderDto(o: OrderWithGame): TOrderDto {
  return {
    code: o.code,
    status: o.status,
    channel: o.channel,
    game: { slug: o.game.slug, name: o.game.name },
    package: { name: o.packageName, amount: o.amount, bonus: o.bonus },
    playerUid: o.playerUid,
    priceSatang: o.priceSatang,
    priceText: formatBaht(o.priceSatang),
    createdAt: o.createdAt.toISOString(),
    paidAt: o.paidAt?.toISOString() ?? null,
    completedAt: o.completedAt?.toISOString() ?? null,
  };
}

const withGame = { game: { select: { slug: true, name: true } } } as const;

export interface OrderContext {
  channel: Channel;
  actor: string; // "user:<id>" | "apikey:<prefix>" | "guest" | ...
  userId?: string | null;
  lineUserId?: string | null;
}

export async function createOrder(input: TCreateOrderBody, ctx: OrderContext) {
  const pkg = await db.package.findFirst({
    where: { id: input.packageId, isActive: true, game: { isActive: true } },
  });
  if (!pkg) throw new ApiError(404, "PACKAGE_NOT_FOUND", "ไม่พบแพ็กเกจ หรือแพ็กเกจปิดขายแล้ว");

  // ราคา/ชื่อ snapshot จาก DB เสมอ — ไม่เชื่อค่าจาก client
  for (let attempt = 0; attempt < 5; attempt++) {
    try {
      const order = await db.order.create({
        data: {
          code: generateOrderCode(),
          channel: ctx.channel,
          userId: ctx.userId ?? null,
          lineUserId: ctx.lineUserId ?? null,
          gameId: pkg.gameId,
          packageId: pkg.id,
          playerUid: input.playerUid,
          packageName: pkg.name,
          amount: pkg.amount,
          bonus: pkg.bonus,
          priceSatang: pkg.priceSatang,
          events: { create: { toStatus: "PENDING", actor: ctx.actor, note: "สร้างออเดอร์" } },
        },
        include: withGame,
      });
      return toOrderDto(order);
    } catch (e) {
      // code ชนกัน (โอกาสต่ำมาก) → สุ่มใหม่
      if (e instanceof Prisma.PrismaClientKnownRequestError && e.code === "P2002") continue;
      throw e;
    }
  }
  throw new ApiError(500, "INTERNAL_ERROR", "สร้างรหัสออเดอร์ไม่สำเร็จ กรุณาลองใหม่");
}

export async function getOrderByCode(code: string) {
  const order = await db.order.findUnique({
    where: { code: normalizeOrderCode(code) },
    include: withGame,
  });
  if (!order) throw new ApiError(404, "ORDER_NOT_FOUND", "ไม่พบออเดอร์");
  return toOrderDto(order);
}

/**
 * Mock payment: PENDING → PAID → COMPLETED ในครั้งเดียว
 * ใช้ updateMany แบบมีเงื่อนไข status=PENDING กันการจ่ายซ้ำพร้อมกัน
 */
export async function payOrder(code: string, actor: string) {
  const normalized = normalizeOrderCode(code);
  const order = await db.order.findUnique({ where: { code: normalized } });
  if (!order) throw new ApiError(404, "ORDER_NOT_FOUND", "ไม่พบออเดอร์");

  const now = new Date();
  const paid = await db.$transaction(async (tx) => {
    const { count } = await tx.order.updateMany({
      where: { id: order.id, status: "PENDING" },
      data: { status: "COMPLETED", paidAt: now, completedAt: now },
    });
    if (count === 0) return false;
    await tx.orderEvent.createMany({
      data: [
        { orderId: order.id, fromStatus: "PENDING", toStatus: "PAID", actor, note: "ชำระเงิน (mock)" },
        { orderId: order.id, fromStatus: "PAID", toStatus: "COMPLETED", actor: "system", note: "เติมเกมสำเร็จ (mock)" },
      ],
    });
    return true;
  });

  if (!paid) {
    throw new ApiError(409, "ORDER_NOT_PAYABLE", `ออเดอร์นี้ชำระไม่ได้ (สถานะปัจจุบัน: ${order.status})`, {
      status: order.status,
    });
  }
  return getOrderByCode(normalized);
}
