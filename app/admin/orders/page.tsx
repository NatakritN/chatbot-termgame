import Link from "next/link";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Button, buttonVariants } from "@/components/ui/button";
import { OrderTable } from "@/components/admin/order-table";
import { AdminOrderQuery } from "@/lib/api/admin-schemas";
import { searchOrders } from "@/lib/services/admin/orders";

type Props = { searchParams: Promise<Record<string, string | undefined>> };

const STATUSES = ["", "PENDING", "PAID", "COMPLETED", "FAILED", "CANCELLED"] as const;

export default async function AdminOrdersPage({ searchParams }: Props) {
  const raw = await searchParams;
  const parsed = AdminOrderQuery.safeParse({ ...raw, status: raw.status || undefined, q: raw.q || undefined });
  const query = parsed.success ? parsed.data : AdminOrderQuery.parse({});
  const { items, total, page, pageSize } = await searchOrders(query);
  const pages = Math.max(1, Math.ceil(total / pageSize));

  const pageHref = (p: number) => {
    const sp = new URLSearchParams();
    if (query.q) sp.set("q", query.q);
    if (query.status) sp.set("status", query.status);
    sp.set("page", String(p));
    return `/admin/orders?${sp}`;
  };

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-bold">ออเดอร์</h1>

      <form className="flex flex-wrap gap-2">
        <Input name="q" defaultValue={query.q} placeholder="รหัสออเดอร์ / UID / อีเมล" className="max-w-xs" />
        <select
          name="status"
          defaultValue={query.status ?? ""}
          className="h-8 rounded-lg border bg-background px-2 text-sm"
        >
          {STATUSES.map((s) => (
            <option key={s} value={s}>
              {s || "ทุกสถานะ"}
            </option>
          ))}
        </select>
        <Button type="submit" size="sm" className="h-8">
          ค้นหา
        </Button>
        {(query.q || query.status) && (
          <Link href="/admin/orders" className={buttonVariants({ variant: "ghost", size: "sm", className: "h-8" })}>
            ล้าง
          </Link>
        )}
      </form>

      <Card>
        <CardContent>
          <OrderTable orders={items} />
        </CardContent>
      </Card>

      <div className="flex items-center justify-between text-sm text-muted-foreground">
        <span>
          ทั้งหมด {total.toLocaleString("th-TH")} รายการ · หน้า {page}/{pages}
        </span>
        <div className="flex gap-2">
          {page > 1 && (
            <Link href={pageHref(page - 1)} className={buttonVariants({ variant: "outline", size: "sm" })}>
              ← ก่อนหน้า
            </Link>
          )}
          {page < pages && (
            <Link href={pageHref(page + 1)} className={buttonVariants({ variant: "outline", size: "sm" })}>
              ถัดไป →
            </Link>
          )}
        </div>
      </div>
    </div>
  );
}
