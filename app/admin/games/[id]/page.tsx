import Link from "next/link";
import { notFound } from "next/navigation";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { ActionForm, SubmitButton } from "@/components/admin/action-form";
import { GameFields, PackageFields } from "@/components/admin/fields";
import { ApiError } from "@/lib/api/response";
import { getGameAdmin } from "@/lib/services/admin/catalog";
import { createPackageAction, updateGameAction, updatePackageAction } from "../../actions";

type Props = { params: Promise<{ id: string }> };

export default async function AdminGameDetail({ params }: Props) {
  const { id } = await params;
  let game;
  try {
    game = await getGameAdmin(id);
  } catch (e) {
    if (e instanceof ApiError && e.code === "GAME_NOT_FOUND") notFound();
    throw e;
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <Link href="/admin/games" className="text-sm text-muted-foreground hover:underline">
          ← เกมทั้งหมด
        </Link>
        <Link href={`/games/${game.slug}`} className="text-sm text-primary hover:underline" target="_blank">
          ดูหน้าร้าน ↗
        </Link>
      </div>
      <h1 className="text-2xl font-bold">{game.name}</h1>

      <Card>
        <CardHeader>
          <CardTitle>ข้อมูลเกม</CardTitle>
        </CardHeader>
        <CardContent>
          <ActionForm action={updateGameAction} className="space-y-4">
            <input type="hidden" name="id" value={game.id} />
            <GameFields game={game} />
            <SubmitButton>บันทึก</SubmitButton>
          </ActionForm>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>แพ็กเกจ</CardTitle>
          <CardDescription>
            แก้ราคาได้ทันที ออเดอร์เก่าไม่กระทบ (เก็บราคา ณ ตอนสั่งไว้แล้ว) · ไม่มีการลบ ให้ปิดขายแทน
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-3">
          {game.packages.map((p) => (
            <ActionForm
              key={p.id}
              action={updatePackageAction}
              className={`flex flex-wrap items-end gap-2 rounded-lg border p-3 ${p.isActive ? "" : "opacity-60"}`}
            >
              <input type="hidden" name="id" value={p.id} />
              <PackageFields pkg={p} />
              <div className="flex flex-col items-end gap-1">
                <span className="text-xs text-muted-foreground">{p.orderCount} ออเดอร์</span>
                <SubmitButton size="sm" variant="outline">บันทึก</SubmitButton>
              </div>
            </ActionForm>
          ))}

          <div className="pt-2">
            <p className="mb-2 text-sm font-medium">เพิ่มแพ็กเกจ</p>
            <ActionForm action={createPackageAction} className="flex flex-wrap items-end gap-2 rounded-lg border border-dashed p-3">
              <input type="hidden" name="gameId" value={game.id} />
              <PackageFields />
              <SubmitButton size="sm">เพิ่ม</SubmitButton>
            </ActionForm>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
