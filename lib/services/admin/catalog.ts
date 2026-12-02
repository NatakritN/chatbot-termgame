import { Prisma, type Game, type Package } from "@prisma/client";
import { db } from "@/lib/db";
import { ApiError } from "@/lib/api/response";
import type { TAdminGameDto, TGameInput, TPackageInput } from "@/lib/api/admin-schemas";
import { toPackageDto } from "@/lib/services/games";

type GameWithPackages = Game & { packages: (Package & { _count: { orders: number } })[] };

const include = {
  packages: {
    orderBy: [{ sortOrder: "asc" as const }, { priceSatang: "asc" as const }],
    include: { _count: { select: { orders: true } } },
  },
};

function toAdminGameDto(g: GameWithPackages): TAdminGameDto {
  return {
    id: g.id,
    slug: g.slug,
    name: g.name,
    description: g.description,
    imageUrl: g.imageUrl,
    currencyName: g.currencyName,
    uidLabel: g.uidLabel,
    uidHint: g.uidHint,
    isActive: g.isActive,
    sortOrder: g.sortOrder,
    packages: g.packages.map((p) => ({
      ...toPackageDto(p),
      isActive: p.isActive,
      sortOrder: p.sortOrder,
      orderCount: p._count.orders,
    })),
  };
}

function rethrowSlugTaken(e: unknown): never {
  if (e instanceof Prisma.PrismaClientKnownRequestError && e.code === "P2002") {
    throw new ApiError(409, "SLUG_TAKEN", "slug นี้ถูกใช้แล้ว");
  }
  throw e;
}

/** รวมเกม/แพ็กเกจที่ปิดขาย */
export async function listGamesAdmin() {
  const games = await db.game.findMany({ orderBy: [{ sortOrder: "asc" }, { name: "asc" }], include });
  return games.map(toAdminGameDto);
}

export async function getGameAdmin(id: string) {
  const game = await db.game.findUnique({ where: { id }, include });
  if (!game) throw new ApiError(404, "GAME_NOT_FOUND", "ไม่พบเกม");
  return toAdminGameDto(game);
}

export async function createGame(input: TGameInput) {
  try {
    const game = await db.game.create({ data: input, include });
    return toAdminGameDto(game);
  } catch (e) {
    rethrowSlugTaken(e);
  }
}

export async function updateGame(id: string, input: Partial<TGameInput>) {
  await getGameAdmin(id);
  try {
    const game = await db.game.update({ where: { id }, data: input, include });
    return toAdminGameDto(game);
  } catch (e) {
    rethrowSlugTaken(e);
  }
}

export async function createPackage(gameId: string, input: TPackageInput) {
  await getGameAdmin(gameId);
  await db.package.create({ data: { ...input, gameId } });
  return getGameAdmin(gameId);
}

/**
 * แก้แพ็กเกจ — ออเดอร์เก่าไม่กระทบเพราะเก็บ snapshot ไว้แล้ว
 * ไม่มีการลบแพ็กเกจ (อาจมีออเดอร์อ้างอิง) ให้ปิดขายด้วย isActive=false แทน
 */
export async function updatePackage(id: string, input: Partial<TPackageInput>) {
  const pkg = await db.package.findUnique({ where: { id } });
  if (!pkg) throw new ApiError(404, "PACKAGE_NOT_FOUND", "ไม่พบแพ็กเกจ");
  await db.package.update({ where: { id }, data: input });
  return getGameAdmin(pkg.gameId);
}
