import { randomInt } from "node:crypto";
import { Prisma, type Channel, type Game, type Order } from "@prisma/client";
import { db } from "@/lib/db";
import { ApiError } from "@/lib/api/response";
import type { TCreateOrderBody, TOrderDto } from "@/lib/api/schemas";
import { formatBaht } from "@/lib/money";
import { actorLabel, isAdmin, type Actor } from "./actor";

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

/**
 * สิทธิ์เข้าถึงออเดอร์
 * - ผู้ใช้ทั่วไป: เฉพาะออเดอร์ของตัวเอง
 * - admin / API key / system (bot): ทุกออเดอร์
 */
function canAccess(order: Pick<Order, "userId">, actor: Actor) {
  if (actor.kind === "user") return isAdmin(actor) || order.userId === actor.userId;
  return true;
}

/** หาออเดอร์ที่ actor มีสิทธิ์ — ไม่มีสิทธิ์ตอบ 404 เหมือนไม่พบ (ไม่เปิดเผยว่ามีอยู่) */
async function findAccessibleOrder(code: string, actor: Actor) {
  const order = await db.order.findUnique({
    where: { code: normalizeOrderCode(code) },
    include: withGame,
  });
  if (!order || !canAccess(order, actor)) {
    throw new ApiError(404, "ORDER_NOT_FOUND", "ไม่พบออเดอร์");
  }
  return order;
}

function defaultChannel(actor: Actor): Channel {
  if (actor.kind === "user") return "WEB";
  if (actor.kind === "apikey") return "API";
  throw new Error("system actor ต้องระบุ channel");
}

export async function createOrder(
  input: TCreateOrderBody,
  actor: Actor,
  opts: { channel?: Channel; lineUserId?: string | null; userId?: string | null } = {},
) {
  const pkg = await db.package.findFirst({
    where: { id: input.packageId, isActive: true, game: { isActive: true } },
  });
  if (!pkg) throw new ApiError(404, "PACKAGE_NOT_FOUND", "ไม่พบแพ็กเกจ หรือแพ็กเกจปิดขายแล้ว");

  const userId = actor.kind === "user" ? actor.userId : (opts.userId ?? null);

  // ราคา/ชื่อ snapshot จาก DB เสมอ — ไม่เชื่อค่าจาก client
  for (let attempt = 0; attempt < 5; attempt++) {
    try {
      const order = await db.order.create({
        data: {
          code: generateOrderCode(),
          channel: opts.channel ?? defaultChannel(actor),
          userId,
          lineUserId: opts.lineUserId ?? null,
          gameId: pkg.gameId,
          packageId: pkg.id,
          playerUid: input.playerUid,
          packageName: pkg.name,
          amount: pkg.amount,
          bonus: pkg.bonus,
          priceSatang: pkg.priceSatang,
          events: {
            create: { toStatus: "PENDING", actor: actorLabel(actor), note: "สร้างออเดอร์" },
          },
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

export async function getOrderByCode(code: string, actor: Actor) {
  return toOrderDto(await findAccessibleOrder(code, actor));
}

export async function listOrdersForUser(userId: string, limit = 50) {
  const orders = await db.order.findMany({
    where: { userId },
    orderBy: { createdAt: "desc" },
    take: limit,
    include: withGame,
  });
  return orders.map(toOrderDto);
}

/**
 * Mock payment: PENDING → PAID → COMPLETED ในครั้งเดียว
 * ใช้ updateMany แบบมีเงื่อนไข status=PENDING กันการจ่ายซ้ำพร้อมกัน
 */
export async function payOrder(code: string, actor: Actor) {
  const order = await findAccessibleOrder(code, actor);

  const now = new Date();
  const paid = await db.$transaction(async (tx) => {
    const { count } = await tx.order.updateMany({
      where: { id: order.id, status: "PENDING" },
      data: { status: "COMPLETED", paidAt: now, completedAt: now },
    });
    if (count === 0) return false;
    await tx.orderEvent.createMany({
      data: [
        { orderId: order.id, fromStatus: "PENDING", toStatus: "PAID", actor: actorLabel(actor), note: "ชำระเงิน (mock)" },
        { orderId: order.id, fromStatus: "PAID", toStatus: "COMPLETED", actor: "system", note: "เติมเกมสำเร็จ (mock)" },
      ],
    });
    return true;
  });

  if (!paid) {
    const current = await db.order.findUnique({ where: { id: order.id }, select: { status: true } });
    throw new ApiError(409, "ORDER_NOT_PAYABLE", `ออเดอร์นี้ชำระไม่ได้ (สถานะปัจจุบัน: ${current?.status})`, {
      status: current?.status,
    });
  }
  return getOrderByCode(order.code, actor);
}
