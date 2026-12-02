import Link from "next/link";
import { notFound } from "next/navigation";
import { GameCover } from "@/components/shop/game-cover";
import { auth } from "@/lib/auth";
import { ApiError } from "@/lib/api/response";
import { getGameBySlug } from "@/lib/services/games";
import { OrderForm } from "./order-form";

type Props = { params: Promise<{ slug: string }> };

async function loadGame(slug: string) {
  try {
    return await getGameBySlug(slug);
  } catch (e) {
    if (e instanceof ApiError && e.code === "GAME_NOT_FOUND") notFound();
    throw e;
  }
}

export default async function GamePage({ params }: Props) {
  const { slug } = await params;
  const [game, session] = await Promise.all([loadGame(slug), auth()]);

  return (
    <div className="space-y-6">
      <Link href="/" className="text-sm text-muted-foreground hover:underline">
        ← เกมทั้งหมด
      </Link>
      <div className="grid gap-6 md:grid-cols-[280px_1fr]">
        <div className="space-y-3">
          <GameCover slug={game.slug} name={game.name} className="rounded-xl" />
          <h1 className="text-2xl font-bold">{game.name}</h1>
          <p className="text-sm text-muted-foreground">{game.description}</p>
        </div>
        <OrderForm game={game} isLoggedIn={Boolean(session?.user)} />
      </div>
    </div>
  );
}
