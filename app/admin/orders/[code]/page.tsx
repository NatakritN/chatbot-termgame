import Link from "next/link";
import { notFound } from "next/navigation";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { StatusBadge } from "@/components/shop/status-badge";
import { ActionForm, SubmitButton } from "@/components/admin/action-form";
import { ApiError } from "@/lib/api/response";
import { ADMIN_TRANSITIONS, getOrderDetailAdmin } from "@/lib/services/admin/orders";
import { setOrderStatusAction } from "../../actions";

type Props = { params: Promise<{ code: string }> };

const dateFmt = new Intl.DateTimeFormat("th-TH", { dateStyle: "medium", timeStyle: "medium", timeZone: "Asia/Bangkok" });
const fmt = (iso: string | null) => (iso ? dateFmt.format(new Date(iso)) : "-");

export default async function AdminOrderDetail({ params }: Props) {
  const { code } = await params;
  let o;
  try {
    o = await getOrderDetailAdmin(code);
  } catch (e) {
    if (e instanceof ApiError && e.code === "ORDER_NOT_FOUND") notFound();
    throw e;
  }
  const next = ADMIN_TRANSITIONS[o.status];

  const rows: [string, React.ReactNode][] = [
    ["สถานะ", <StatusBadge key="s" status={o.status} />],
    ["เกม", o.game.name],
    ["แพ็กเกจ", `${o.package.name}${o.package.bonus ? ` (+${o.package.bonus})` : ""}`],
    ["UID", <span key="u" className="font-mono">{o.playerUid}</span>],
    ["ยอด", o.priceText],
    ["ช่องทาง", o.channel],
    ["ผู้สั่ง", o.user ? `${o.user.name ?? ""} <${o.user.email}>` : "-"],
    ["LINE userId", o.lineUserId ?? "-"],
    ["สร้างเมื่อ", fmt(o.createdAt)],
    ["ชำระเมื่อ", fmt(o.paidAt)],
    ["สำเร็จเมื่อ", fmt(o.completedAt)],
  ];

  return (
    <div className="space-y-6">
      <Link href="/admin/orders" className="text-sm text-muted-foreground hover:underline">
        ← ออเดอร์ทั้งหมด
      </Link>
      <h1 className="font-mono text-2xl font-bold">{o.code}</h1>

      <div className="grid gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle>รายละเอียด</CardTitle>
          </CardHeader>
          <CardContent>
            <dl className="space-y-2 text-sm">
              {rows.map(([k, v]) => (
                <div key={k} className="flex justify-between gap-4">
                  <dt className="text-muted-foreground">{k}</dt>
                  <dd className="text-right">{v}</dd>
                </div>
              ))}
            </dl>
          </CardContent>
        </Card>

        <div className="space-y-6">
          <Card>
            <CardHeader>
              <CardTitle>เปลี่ยนสถานะ</CardTitle>
            </CardHeader>
            <CardContent>
              {next.length === 0 ? (
                <p className="text-sm text-muted-foreground">สถานะ {o.status} เป็นสถานะสุดท้าย เปลี่ยนไม่ได้</p>
              ) : (
                <ActionForm action={setOrderStatusAction} className="flex flex-wrap gap-2">
                  <input type="hidden" name="code" value={o.code} />
                  <Input name="note" placeholder="หมายเหตุ (ไม่บังคับ)" className="basis-full" />
                  {next.map((s) => (
                    <SubmitButton
                      key={s}
                      name="status"
                      value={s}
                      size="sm"
                      variant={s === "COMPLETED" ? "default" : "destructive"}
                      confirmLabel={`ยืนยันเปลี่ยนเป็น ${s}?`}
                    >
                      → {s}
                    </SubmitButton>
                  ))}
                </ActionForm>
              )}
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>ประวัติสถานะ</CardTitle>
            </CardHeader>
            <CardContent>
              <ol className="space-y-3 border-l pl-4 text-sm">
                {o.events.map((e, i) => (
                  <li key={i} className="space-y-0.5">
                    <div className="flex flex-wrap items-center gap-2">
                      {e.fromStatus && <><StatusBadge status={e.fromStatus} /> →</>}
                      <StatusBadge status={e.toStatus} />
                    </div>
                    <div className="text-muted-foreground">
                      {e.note} · <span className="font-mono text-xs">{e.actor}</span> · {fmt(e.createdAt)}
                    </div>
                  </li>
                ))}
              </ol>
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}
