import Link from "next/link";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { ActionForm, SubmitButton } from "@/components/admin/action-form";
import { GameFields } from "@/components/admin/fields";
import { listGamesAdmin } from "@/lib/services/admin/catalog";
import { createGameAction } from "../actions";

export default async function AdminGamesPage() {
  const games = await listGamesAdmin();

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-bold">เกม & แพ็กเกจ</h1>

      <Card>
        <CardContent>
          <table className="w-full text-sm">
            <thead className="text-left text-muted-foreground">
              <tr className="border-b">
                <th className="p-2 font-medium">เกม</th>
                <th className="p-2 font-medium">slug</th>
                <th className="p-2 font-medium">แพ็กเกจ (เปิดขาย/ทั้งหมด)</th>
                <th className="p-2 font-medium">สถานะ</th>
              </tr>
            </thead>
            <tbody>
              {games.map((g) => (
                <tr key={g.id} className="border-b last:border-0 hover:bg-muted/50">
                  <td className="p-2">
                    <Link href={`/admin/games/${g.id}`} className="font-medium text-primary hover:underline">
                      {g.name}
                    </Link>
                  </td>
                  <td className="p-2 font-mono text-muted-foreground">{g.slug}</td>
                  <td className="p-2">
                    {g.packages.filter((p) => p.isActive).length}/{g.packages.length}
                  </td>
                  <td className="p-2">
                    {g.isActive ? <Badge>เปิดขาย</Badge> : <Badge variant="secondary">ปิดขาย</Badge>}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>เพิ่มเกมใหม่</CardTitle>
        </CardHeader>
        <CardContent>
          <ActionForm action={createGameAction} className="space-y-4">
            <GameFields />
            <SubmitButton>เพิ่มเกม</SubmitButton>
          </ActionForm>
        </CardContent>
      </Card>
    </div>
  );
}
