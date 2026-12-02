import Link from "next/link";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { StatusBadge } from "@/components/shop/status-badge";
import { OrderTable } from "@/components/admin/order-table";
import { formatBaht } from "@/lib/money";
import { getDashboardStats } from "@/lib/services/admin/stats";

export default async function AdminDashboard() {
  const s = await getDashboardStats();

  const tiles = [
    { label: "ยอดขายวันนี้", value: formatBaht(s.todayRevenueSatang) },
    { label: "ออเดอร์วันนี้", value: s.todayOrders.toLocaleString("th-TH") },
    { label: "ยอดขายทั้งหมด", value: formatBaht(s.totalRevenueSatang) },
    { label: "ผู้ใช้ทั้งหมด", value: s.totalUsers.toLocaleString("th-TH") },
  ];

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-bold">Dashboard</h1>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {tiles.map((t) => (
          <Card key={t.label}>
            <CardHeader>
              <CardDescription>{t.label}</CardDescription>
              <CardTitle className="text-2xl">{t.value}</CardTitle>
            </CardHeader>
          </Card>
        ))}
      </div>

      <Card>
        <CardHeader>
          <CardTitle>ออเดอร์ตามสถานะ</CardTitle>
        </CardHeader>
        <CardContent className="flex flex-wrap gap-3">
          {Object.entries(s.ordersByStatus).map(([status, count]) => (
            <Link
              key={status}
              href={`/admin/orders?status=${status}`}
              className="flex items-center gap-2 rounded-lg border px-3 py-2 hover:bg-muted"
            >
              <StatusBadge status={status as keyof typeof s.ordersByStatus} />
              <span className="font-semibold">{count}</span>
            </Link>
          ))}
        </CardContent>
      </Card>

      <Card>
        <CardHeader className="flex-row items-center justify-between">
          <CardTitle>ออเดอร์ล่าสุด</CardTitle>
          <Link href="/admin/orders" className="text-sm text-primary hover:underline">
            ดูทั้งหมด →
          </Link>
        </CardHeader>
        <CardContent>
          <OrderTable orders={s.recentOrders} />
        </CardContent>
      </Card>
    </div>
  );
}
