"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { ZodError } from "zod";
import { requireAdminActor } from "@/lib/api/actor";
import { CreateApiKeyBody, GameInput, PackageInput, UpdateOrderStatusBody } from "@/lib/api/admin-schemas";
import { ApiError } from "@/lib/api/response";
import { createApiKey, revokeApiKey } from "@/lib/services/admin/api-keys";
import { createGame, createPackage, updateGame, updatePackage } from "@/lib/services/admin/catalog";
import { setOrderStatus } from "@/lib/services/admin/orders";

export type ActionState = { error?: string; message?: string; secret?: string };

/** ทุก action: เช็ก admin จาก DB ก่อน แล้วแปลง error เป็นข้อความให้ฟอร์ม */
async function run(fn: () => Promise<ActionState | void>): Promise<ActionState> {
  try {
    await requireAdminActor();
    return (await fn()) ?? {};
  } catch (e) {
    if (e instanceof ApiError) return { error: e.message };
    if (e instanceof ZodError) {
      return { error: e.issues.map((i) => `${i.path.join(".") || "ข้อมูล"}: ${i.message}`).join(" · ") };
    }
    throw e;
  }
}

const str = (f: FormData, k: string) => String(f.get(k) ?? "");
const num = (f: FormData, k: string) => (f.get(k) === "" || f.get(k) === null ? undefined : Number(f.get(k)));
const bool = (f: FormData, k: string) => f.get(k) === "on";
/** "149.50" บาท → 14950 สตางค์ */
const bahtToSatang = (f: FormData, k: string) => {
  const v = num(f, k);
  return v === undefined ? undefined : Math.round(v * 100);
};

function gameFromForm(f: FormData) {
  return GameInput.parse({
    slug: str(f, "slug"),
    name: str(f, "name"),
    description: str(f, "description"),
    imageUrl: str(f, "imageUrl"),
    currencyName: str(f, "currencyName"),
    uidLabel: str(f, "uidLabel") || undefined,
    uidHint: str(f, "uidHint"),
    isActive: bool(f, "isActive"),
    sortOrder: num(f, "sortOrder"),
  });
}

function packageFromForm(f: FormData) {
  return PackageInput.parse({
    name: str(f, "name"),
    amount: num(f, "amount"),
    bonus: num(f, "bonus"),
    priceSatang: bahtToSatang(f, "priceBaht"),
    isPopular: bool(f, "isPopular"),
    isActive: bool(f, "isActive"),
    sortOrder: num(f, "sortOrder"),
  });
}

function revalidateCatalog(gameId?: string) {
  revalidatePath("/admin/games");
  if (gameId) revalidatePath(`/admin/games/${gameId}`);
  revalidatePath("/", "layout"); // หน้าร้านแสดงราคา/สถานะใหม่
}

// ───────────── Games / Packages ─────────────

export async function createGameAction(_p: ActionState, f: FormData): Promise<ActionState> {
  let id: string | undefined;
  const res = await run(async () => {
    id = (await createGame(gameFromForm(f)))?.id;
    revalidateCatalog();
  });
  if (id) redirect(`/admin/games/${id}`);
  return res;
}

export async function updateGameAction(_p: ActionState, f: FormData): Promise<ActionState> {
  return run(async () => {
    const id = str(f, "id");
    await updateGame(id, gameFromForm(f));
    revalidateCatalog(id);
    return { message: "บันทึกแล้ว" };
  });
}

export async function createPackageAction(_p: ActionState, f: FormData): Promise<ActionState> {
  return run(async () => {
    const gameId = str(f, "gameId");
    await createPackage(gameId, packageFromForm(f));
    revalidateCatalog(gameId);
    return { message: "เพิ่มแพ็กเกจแล้ว" };
  });
}

export async function updatePackageAction(_p: ActionState, f: FormData): Promise<ActionState> {
  return run(async () => {
    const game = await updatePackage(str(f, "id"), packageFromForm(f));
    revalidateCatalog(game.id);
    return { message: "บันทึกแล้ว" };
  });
}

// ───────────── Orders ─────────────

export async function setOrderStatusAction(_p: ActionState, f: FormData): Promise<ActionState> {
  return run(async () => {
    const actor = await requireAdminActor();
    const code = str(f, "code");
    const { status, note } = UpdateOrderStatusBody.parse({ status: str(f, "status"), note: str(f, "note") || undefined });
    await setOrderStatus(code, status, note, actor);
    revalidatePath(`/admin/orders/${code}`);
    revalidatePath("/admin/orders");
    revalidatePath("/admin");
    return { message: `เปลี่ยนสถานะเป็น ${status} แล้ว` };
  });
}

// ───────────── API keys ─────────────

export async function createApiKeyAction(_p: ActionState, f: FormData): Promise<ActionState> {
  return run(async () => {
    const actor = await requireAdminActor();
    const { name } = CreateApiKeyBody.parse({ name: str(f, "name") });
    const created = await createApiKey(name, actor.userId);
    revalidatePath("/admin/api-keys");
    return { message: `สร้าง key "${name}" แล้ว`, secret: created.key };
  });
}

export async function revokeApiKeyAction(_p: ActionState, f: FormData): Promise<ActionState> {
  return run(async () => {
    await revokeApiKey(str(f, "id"));
    revalidatePath("/admin/api-keys");
    return { message: "ยกเลิกแล้ว" };
  });
}
