import type { Game, Package } from "@prisma/client";
import { db } from "@/lib/db";
import { ApiError } from "@/lib/api/response";
import type { TGameDetailDto, TGameSummaryDto, TPackageDto } from "@/lib/api/schemas";
import { formatBaht } from "@/lib/money";

const activePackages = {
  where: { isActive: true },
  orderBy: [{ sortOrder: "asc" as const }, { priceSatang: "asc" as const }],
};

export function toPackageDto(p: Package): TPackageDto {
  return {
    id: p.id,
    name: p.name,
    amount: p.amount,
    bonus: p.bonus,
    priceSatang: p.priceSatang,
    priceText: formatBaht(p.priceSatang),
    isPopular: p.isPopular,
  };
}

export async function listGames(): Promise<TGameSummaryDto[]> {
  const games = await db.game.findMany({
    where: { isActive: true },
    orderBy: [{ sortOrder: "asc" }, { name: "asc" }],
    include: { packages: activePackages },
  });

  return games.map((g) => ({
    slug: g.slug,
    name: g.name,
    description: g.description,
    imageUrl: g.imageUrl,
    currencyName: g.currencyName,
    startingPriceSatang: g.packages.length
      ? Math.min(...g.packages.map((p) => p.priceSatang))
      : null,
  }));
}

export async function getGameBySlug(slug: string): Promise<TGameDetailDto> {
  const game: (Game & { packages: Package[] }) | null = await db.game.findFirst({
    where: { slug, isActive: true },
    include: { packages: activePackages },
  });
  if (!game) throw new ApiError(404, "GAME_NOT_FOUND", `ไม่พบเกม "${slug}"`);

  return {
    slug: game.slug,
    name: game.name,
    description: game.description,
    imageUrl: game.imageUrl,
    currencyName: game.currencyName,
    uidLabel: game.uidLabel,
    uidHint: game.uidHint,
    packages: game.packages.map(toPackageDto),
  };
}
