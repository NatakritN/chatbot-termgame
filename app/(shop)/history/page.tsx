import Link from "next/link";
import { redirect } from "next/navigation";
import { Card, CardContent } from "@/components/ui/card";
import { buttonVariants } from "@/components/ui/button";
import { StatusBadge } from "@/components/shop/status-badge";
import { getSessionActor } from "@/lib/api/actor";
import { listOrdersForUser } from "@/lib/services/orders";

const dateFmt = new Intl.DateTimeFormat("th-TH", {
  dateStyle: "medium",
  timeStyle: "short",
  timeZone: "Asia/Bangkok",
});

export default async function HistoryPage() {
  const actor = await getSessionActor();
  if (!actor) redirect("/login?callbackUrl=/history");

  const orders = await listOrdersForUser(actor.userId);

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-bold">ประวัติการเติม</h1>

      {orders.length === 0 ? (
        <Card>
          <CardContent className="flex flex-col items-center gap-3 py-10 text-center">
            <p className="text-muted-foreground">ยังไม่มีประวัติการเติม</p>
            <Link href="/" className={buttonVariants()}>
              เลือกเกมเติมเลย
            </Link>
          </CardContent>
        </Card>
      ) : (
        <div className="space-y-3">
          {orders.map((o) => (
            <Link key={o.code} href={`/checkout/${o.code}`} className="block">
              <Card className="transition hover:shadow-md">
                <CardContent className="flex flex-wrap items-center justify-between gap-3">
                  <div className="space-y-1">
                    <div className="font-semibold">
                      {o.game.name} · {o.package.name}
                    </div>
                    <div className="text-xs text-muted-foreground">
                      <span className="font-mono">{o.code}</span> · UID {o.playerUid} ·{" "}
                      {dateFmt.format(new Date(o.createdAt))}
                    </div>
                  </div>
                  <div className="flex items-center gap-3">
                    <span className="font-semibold">{o.priceText}</span>
                    <StatusBadge status={o.status} />
                  </div>
                </CardContent>
              </Card>
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}
