import type { Order, OrderStatus, Prisma, User, Game } from "@prisma/client";
import { db } from "@/lib/db";
import { ApiError } from "@/lib/api/response";
import type { TAdminOrderDetailDto, TAdminOrderDto, TAdminOrderQuery } from "@/lib/api/admin-schemas";
import { actorLabel, type Actor } from "@/lib/services/actor";
import { normalizeOrderCode, toOrderDto } from "@/lib/services/orders";

type Row = Order & {
  game: Pick<Game, "slug" | "name">;
  user: Pick<User, "id" | "email" | "name"> | null;
};

const include = {
  game: { select: { slug: true, name: true } },
  user: { select: { id: true, email: true, name: true } },
} as const;

export function toAdminOrderDto(o: Row): TAdminOrderDto {
  return { ...toOrderDto(o), user: o.user, lineUserId: o.lineUserId };
}

export async function searchOrders({ q, status, page, pageSize }: TAdminOrderQuery) {
  const where: Prisma.OrderWhereInput = {};
  if (status) where.status = status;
  if (q) {
    where.OR = [
      { code: { contains: normalizeOrderCode(q).replace(/^TG-$/, ""), mode: "insensitive" } },
      { code: { contains: q, mode: "insensitive" } },
      { playerUid: { contains: q, mode: "insensitive" } },
      { user: { email: { contains: q, mode: "insensitive" } } },
    ];
  }

  const [items, total] = await Promise.all([
    db.order.findMany({
      where,
      include,
      orderBy: { createdAt: "desc" },
      skip: (page - 1) * pageSize,
      take: pageSize,
    }),
    db.order.count({ where }),
  ]);
  return { items: items.map(toAdminOrderDto), total, page, pageSize };
}

export async function getOrderDetailAdmin(code: string): Promise<TAdminOrderDetailDto> {
  const order = await db.order.findUnique({
    where: { code: normalizeOrderCode(code) },
    include: { ...include, events: { orderBy: { createdAt: "asc" } } },
  });
  if (!order) throw new ApiError(404, "ORDER_NOT_FOUND", "ไม่พบออเดอร์");
  return {
    ...toAdminOrderDto(order),
    events: order.events.map((e) => ({
      fromStatus: e.fromStatus,
      toStatus: e.toStatus,
      note: e.note,
      actor: e.actor,
      createdAt: e.createdAt.toISOString(),
    })),
  };
}

/** สถานะที่ admin เปลี่ยนได้จากแต่ละสถานะ (COMPLETED / CANCELLED เป็นสถานะสุดท้าย) */
export const ADMIN_TRANSITIONS: Record<OrderStatus, OrderStatus[]> = {
  PENDING: ["CANCELLED", "FAILED"],
  PAID: ["COMPLETED", "FAILED"],
  FAILED: ["COMPLETED", "CANCELLED"],
  COMPLETED: [],
  CANCELLED: [],
};

export async function setOrderStatus(code: string, to: OrderStatus, note: string | undefined, actor: Actor) {
  const order = await db.order.findUnique({ where: { code: normalizeOrderCode(code) } });
  if (!order) throw new ApiError(404, "ORDER_NOT_FOUND", "ไม่พบออเดอร์");

  if (!ADMIN_TRANSITIONS[order.status].includes(to)) {
    throw new ApiError(409, "INVALID_STATUS_TRANSITION", `เปลี่ยนจาก ${order.status} เป็น ${to} ไม่ได้`, {
      from: order.status,
      allowed: ADMIN_TRANSITIONS[order.status],
    });
  }

  const now = new Date();
  await db.$transaction(async (tx) => {
    // เงื่อนไข status เดิม กันแก้ซ้อนกัน
    const { count } = await tx.order.updateMany({
      where: { id: order.id, status: order.status },
      data: {
        status: to,
        ...(to === "COMPLETED" && { completedAt: now, paidAt: order.paidAt ?? now }),
      },
    });
    if (count === 0) {
      throw new ApiError(409, "INVALID_STATUS_TRANSITION", "สถานะออเดอร์ถูกเปลี่ยนไปแล้ว กรุณาโหลดใหม่");
    }
    await tx.orderEvent.create({
      data: {
        orderId: order.id,
        fromStatus: order.status,
        toStatus: to,
        actor: actorLabel(actor),
        note: note || "เปลี่ยนสถานะโดยผู้ดูแล",
      },
    });
  });
  return getOrderDetailAdmin(order.code);
}
