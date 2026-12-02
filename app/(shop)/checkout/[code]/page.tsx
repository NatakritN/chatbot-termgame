import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Separator } from "@/components/ui/separator";
import { StatusBadge } from "@/components/shop/status-badge";
import { buttonVariants } from "@/components/ui/button";
import { getSessionActor } from "@/lib/api/actor";
import { ApiError } from "@/lib/api/response";
import { getOrderByCode } from "@/lib/services/orders";
import { PayButton } from "./pay-button";

type Props = { params: Promise<{ code: string }> };

export default async function CheckoutPage({ params }: Props) {
  const { code } = await params;
  const actor = await getSessionActor();
  if (!actor) redirect(`/login?callbackUrl=${encodeURIComponent(`/checkout/${code}`)}`);

  let order;
  try {
    order = await getOrderByCode(code, actor);
  } catch (e) {
    if (e instanceof ApiError && e.code === "ORDER_NOT_FOUND") notFound();
    throw e;
  }

  const rows: [string, React.ReactNode][] = [
    ["รหัสออเดอร์", <span key="c" className="font-mono">{order.code}</span>],
    ["เกม", order.game.name],
    ["แพ็กเกจ", order.package.name + (order.package.bonus ? ` (+ โบนัส ${order.package.bonus.toLocaleString("th-TH")})` : "")],
    ["Player ID", <span key="u" className="font-mono">{order.playerUid}</span>],
    ["สถานะ", <StatusBadge key="s" status={order.status} />],
  ];

  return (
    <div className="mx-auto max-w-lg space-y-4">
      <Card>
        <CardHeader>
          <CardTitle>{order.status === "COMPLETED" ? "เติมเกมสำเร็จ 🎉" : "ชำระเงิน"}</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <dl className="space-y-2 text-sm">
            {rows.map(([k, v]) => (
              <div key={k} className="flex justify-between gap-4">
                <dt className="text-muted-foreground">{k}</dt>
                <dd className="text-right">{v}</dd>
              </div>
            ))}
          </dl>
          <Separator />
          <div className="flex items-baseline justify-between">
            <span className="text-muted-foreground">ยอดชำระ</span>
            <span className="text-2xl font-bold">{order.priceText}</span>
          </div>

          {order.status === "PENDING" ? (
            <>
              <PayButton code={order.code} />
              <p className="text-center text-xs text-muted-foreground">
                นี่คือการชำระเงินจำลอง — ไม่มีการตัดเงินจริง
              </p>
            </>
          ) : (
            <div className="flex gap-2">
              <Link href="/history" className={buttonVariants({ variant: "outline", className: "flex-1" })}>
                ดูประวัติการเติม
              </Link>
              <Link href="/" className={buttonVariants({ className: "flex-1" })}>
                เติมเกมอื่น
              </Link>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
