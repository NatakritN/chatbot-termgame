import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { ActionForm, SubmitButton } from "@/components/admin/action-form";
import { Field } from "@/components/admin/fields";
import { listApiKeys } from "@/lib/services/admin/api-keys";
import { createApiKeyAction, revokeApiKeyAction } from "../actions";

const dateFmt = new Intl.DateTimeFormat("th-TH", { dateStyle: "short", timeStyle: "short", timeZone: "Asia/Bangkok" });
const fmt = (iso: string | null) => (iso ? dateFmt.format(new Date(iso)) : "-");

export default async function AdminApiKeysPage() {
  const keys = await listApiKeys();

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold">API Keys</h1>
        <p className="text-sm text-muted-foreground">
          ให้ระบบภายนอก (Botnoi, LINE bot ฯลฯ) เรียก API โดยส่ง header <code>x-api-key</code> — ดูรายละเอียดที่{" "}
          <a href="/docs" className="text-primary hover:underline">/docs</a>
        </p>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>สร้าง key ใหม่</CardTitle>
          <CardDescription>key เต็มจะแสดงครั้งเดียวหลังสร้าง ระบบเก็บแค่ hash</CardDescription>
        </CardHeader>
        <CardContent>
          <ActionForm action={createApiKeyAction} className="flex flex-wrap items-end gap-2">
            <Field label="ชื่อ key" name="name" placeholder="เช่น Botnoi production" required className="min-w-60 flex-1" />
            <SubmitButton>สร้าง</SubmitButton>
          </ActionForm>
        </CardContent>
      </Card>

      <Card>
        <CardContent className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="text-left text-muted-foreground">
              <tr className="border-b">
                <th className="p-2 font-medium">ชื่อ</th>
                <th className="p-2 font-medium">prefix</th>
                <th className="p-2 font-medium">สร้างโดย</th>
                <th className="p-2 font-medium">สร้างเมื่อ</th>
                <th className="p-2 font-medium">ใช้ล่าสุด</th>
                <th className="p-2 font-medium">สถานะ</th>
                <th className="p-2" />
              </tr>
            </thead>
            <tbody>
              {keys.map((k) => (
                <tr key={k.id} className="border-b last:border-0">
                  <td className="p-2 font-medium">{k.name}</td>
                  <td className="p-2 font-mono">{k.prefix}…</td>
                  <td className="p-2">{k.createdBy ?? "script"}</td>
                  <td className="p-2 whitespace-nowrap">{fmt(k.createdAt)}</td>
                  <td className="p-2 whitespace-nowrap">{fmt(k.lastUsedAt)}</td>
                  <td className="p-2">
                    {k.revokedAt ? <Badge variant="secondary">ยกเลิกแล้ว</Badge> : <Badge>ใช้งานได้</Badge>}
                  </td>
                  <td className="p-2 text-right">
                    {!k.revokedAt && (
                      <ActionForm action={revokeApiKeyAction} className="flex flex-col items-end gap-1">
                        <input type="hidden" name="id" value={k.id} />
                        <SubmitButton size="sm" variant="destructive" confirmLabel="กดอีกครั้งเพื่อยืนยัน">
                          ยกเลิก
                        </SubmitButton>
                      </ActionForm>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </CardContent>
      </Card>
    </div>
  );
}
