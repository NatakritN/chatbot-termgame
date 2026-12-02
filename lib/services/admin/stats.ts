import type { OrderStatus } from "@prisma/client";
import { db } from "@/lib/db";
import type { TDashboardStatsDto } from "@/lib/api/admin-schemas";
import { toAdminOrderDto } from "./orders";

/** เที่ยงคืนของวันนี้ตามเวลาไทย (UTC+7) */
function startOfTodayBangkok(now = new Date()) {
  const OFFSET = 7 * 60 * 60 * 1000;
  const bkk = new Date(now.getTime() + OFFSET);
  return new Date(Date.UTC(bkk.getUTCFullYear(), bkk.getUTCMonth(), bkk.getUTCDate()) - OFFSET);
}

export async function getDashboardStats(): Promise<TDashboardStatsDto> {
  const today = startOfTodayBangkok();
  const [todayAgg, todayOrders, totalAgg, totalUsers, grouped, recent] = await Promise.all([
    db.order.aggregate({ where: { status: "COMPLETED", completedAt: { gte: today } }, _sum: { priceSatang: true } }),
    db.order.count({ where: { createdAt: { gte: today } } }),
    db.order.aggregate({ where: { status: "COMPLETED" }, _sum: { priceSatang: true } }),
    db.user.count(),
    db.order.groupBy({ by: ["status"], _count: { _all: true } }),
    db.order.findMany({
      orderBy: { createdAt: "desc" },
      take: 8,
      include: {
        game: { select: { slug: true, name: true } },
        user: { select: { id: true, email: true, name: true } },
      },
    }),
  ]);

  const ordersByStatus: Record<OrderStatus, number> = {
    PENDING: 0, PAID: 0, COMPLETED: 0, FAILED: 0, CANCELLED: 0,
  };
  for (const g of grouped) ordersByStatus[g.status] = g._count._all;

  return {
    todayRevenueSatang: todayAgg._sum.priceSatang ?? 0,
    todayOrders,
    totalRevenueSatang: totalAgg._sum.priceSatang ?? 0,
    totalUsers,
    ordersByStatus,
    recentOrders: recent.map(toAdminOrderDto),
  };
}
