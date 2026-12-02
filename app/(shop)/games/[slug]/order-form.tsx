"use client";

import Link from "next/link";
import { useActionState, useState } from "react";
import { Button, buttonVariants } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import type { TGameDetailDto } from "@/lib/api/schemas";
import { cn } from "@/lib/utils";
import { createOrderAction, type OrderFormState } from "../../actions";

export function OrderForm({ game, isLoggedIn }: { game: TGameDetailDto; isLoggedIn: boolean }) {
  const [packageId, setPackageId] = useState(
    game.packages.find((p) => p.isPopular)?.id ?? game.packages[0]?.id ?? "",
  );
  const [state, formAction, pending] = useActionState<OrderFormState, FormData>(
    createOrderAction.bind(null, game.slug),
    {},
  );
  const selected = game.packages.find((p) => p.id === packageId);

  return (
    <form action={formAction} className="space-y-6">
      <input type="hidden" name="packageId" value={packageId} />

      <Card>
        <CardHeader>
          <CardTitle>1. เลือกแพ็กเกจ</CardTitle>
        </CardHeader>
        <CardContent className="grid gap-3 sm:grid-cols-2">
          {game.packages.map((p) => (
            <button
              key={p.id}
              type="button"
              onClick={() => setPackageId(p.id)}
              aria-pressed={p.id === packageId}
              className={cn(
                "relative rounded-lg border p-4 text-left transition hover:border-primary/60",
                p.id === packageId && "border-primary ring-2 ring-primary/30",
              )}
            >
              {p.isPopular && (
                <span className="absolute -top-2 right-3 rounded-full bg-primary px-2 py-0.5 text-xs text-primary-foreground">
                  ยอดนิยม
                </span>
              )}
              <div className="font-semibold">{p.name}</div>
              {p.bonus > 0 && (
                <div className="text-xs text-emerald-600">+ โบนัส {p.bonus.toLocaleString("th-TH")} {game.currencyName}</div>
              )}
              <div className="mt-2 text-lg font-bold">{p.priceText}</div>
            </button>
          ))}
          {state.fieldErrors?.packageId && (
            <p className="text-sm text-destructive sm:col-span-2">{state.fieldErrors.packageId[0]}</p>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>2. กรอก {game.uidLabel}</CardTitle>
        </CardHeader>
        <CardContent className="space-y-2">
          <Label htmlFor="playerUid">{game.uidLabel}</Label>
          <Input
            id="playerUid"
            name="playerUid"
            placeholder="เช่น 12345678"
            autoComplete="off"
            required
            aria-invalid={Boolean(state.fieldErrors?.playerUid)}
          />
          {state.fieldErrors?.playerUid ? (
            <p className="text-sm text-destructive">{state.fieldErrors.playerUid[0]}</p>
          ) : (
            game.uidHint && <p className="text-xs text-muted-foreground">{game.uidHint}</p>
          )}
        </CardContent>
      </Card>

      {state.error && <p className="rounded-md bg-destructive/10 p-3 text-sm text-destructive">{state.error}</p>}

      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border bg-background p-4">
        <div>
          <div className="text-sm text-muted-foreground">ยอดชำระ</div>
          <div className="text-xl font-bold">{selected?.priceText ?? "-"}</div>
        </div>
        {isLoggedIn ? (
          <Button type="submit" size="lg" disabled={pending || !packageId}>
            {pending ? "กำลังสร้างออเดอร์..." : "สั่งซื้อ"}
          </Button>
        ) : (
          <Link
            href={`/login?callbackUrl=${encodeURIComponent(`/games/${game.slug}`)}`}
            className={buttonVariants({ size: "lg" })}
          >
            เข้าสู่ระบบเพื่อสั่งซื้อ
          </Link>
        )}
      </div>
    </form>
  );
}
