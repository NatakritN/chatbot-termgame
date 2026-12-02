import Link from "next/link";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { GameCover } from "@/components/shop/game-cover";
import { formatBaht } from "@/lib/money";
import { listGames } from "@/lib/services/games";

export const dynamic = "force-dynamic";

export default async function HomePage() {
  const games = await listGames();

  return (
    <div className="space-y-6">
      <div className="space-y-1">
        <h1 className="text-2xl font-bold">เลือกเกมที่ต้องการเติม</h1>
        <p className="text-muted-foreground">เติมง่าย ได้ทันที — เว็บตัวอย่าง ไม่มีการตัดเงินจริง</p>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {games.map((g) => (
          <Link key={g.slug} href={`/games/${g.slug}`} className="group">
            <Card className="h-full overflow-hidden pt-0 transition group-hover:-translate-y-0.5 group-hover:shadow-md">
              <GameCover slug={g.slug} name={g.name} />
              <CardHeader>
                <CardTitle>{g.name}</CardTitle>
                <CardDescription>{g.description}</CardDescription>
              </CardHeader>
              <CardContent className="mt-auto text-sm text-muted-foreground">
                {g.startingPriceSatang !== null && (
                  <>
                    เริ่มต้น <span className="font-semibold text-foreground">{formatBaht(g.startingPriceSatang)}</span>
                  </>
                )}
              </CardContent>
            </Card>
          </Link>
        ))}
      </div>
    </div>
  );
}
