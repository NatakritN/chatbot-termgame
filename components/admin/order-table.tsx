import Link from "next/link";
import type { TAdminOrderDto } from "@/lib/api/admin-schemas";
import { StatusBadge } from "@/components/shop/status-badge";

const dateFmt = new Intl.DateTimeFormat("th-TH", { dateStyle: "short", timeStyle: "short", timeZone: "Asia/Bangkok" });

const CHANNEL: Record<TAdminOrderDto["channel"], string> = {
  WEB: "เว็บ",
  WEB_BOT: "บอทเว็บ",
  LINE: "LINE",
  API: "API",
};

export function OrderTable({ orders }: { orders: TAdminOrderDto[] }) {
  if (orders.length === 0) return <p className="py-8 text-center text-sm text-muted-foreground">ไม่พบออเดอร์</p>;
  return (
    <div className="overflow-x-auto">
      <table className="w-full text-sm">
        <thead className="text-left text-muted-foreground">
          <tr className="border-b">
            <th className="p-2 font-medium">รหัส</th>
            <th className="p-2 font-medium">เกม / แพ็กเกจ</th>
            <th className="p-2 font-medium">UID</th>
            <th className="p-2 font-medium">ผู้สั่ง</th>
            <th className="p-2 font-medium">ช่องทาง</th>
            <th className="p-2 text-right font-medium">ยอด</th>
            <th className="p-2 font-medium">สถานะ</th>
            <th className="p-2 font-medium">เวลา</th>
          </tr>
        </thead>
        <tbody>
          {orders.map((o) => (
            <tr key={o.code} className="border-b last:border-0 hover:bg-muted/50">
              <td className="p-2 font-mono">
                <Link href={`/admin/orders/${o.code}`} className="text-primary hover:underline">
                  {o.code}
                </Link>
              </td>
              <td className="p-2">
                {o.game.name}
                <div className="text-xs text-muted-foreground">{o.package.name}</div>
              </td>
              <td className="p-2 font-mono">{o.playerUid}</td>
              <td className="p-2">{o.user?.email ?? (o.lineUserId ? "LINE (ยังไม่ผูก)" : "-")}</td>
              <td className="p-2">{CHANNEL[o.channel]}</td>
              <td className="p-2 text-right whitespace-nowrap">{o.priceText}</td>
              <td className="p-2"><StatusBadge status={o.status} /></td>
              <td className="p-2 whitespace-nowrap text-muted-foreground">{dateFmt.format(new Date(o.createdAt))}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
