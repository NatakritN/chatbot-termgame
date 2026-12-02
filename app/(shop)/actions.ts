"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { getSessionActor } from "@/lib/api/actor";
import { ApiError } from "@/lib/api/response";
import { CreateOrderBody, z } from "@/lib/api/schemas";
import { createOrder, payOrder } from "@/lib/services/orders";

export type OrderFormState = { error?: string; fieldErrors?: Record<string, string[] | undefined> };

export async function createOrderAction(
  slug: string,
  _prev: OrderFormState,
  formData: FormData,
): Promise<OrderFormState> {
  const actor = await getSessionActor();
  if (!actor) redirect(`/login?callbackUrl=${encodeURIComponent(`/games/${slug}`)}`);

  const parsed = CreateOrderBody.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return { fieldErrors: z.flattenError(parsed.error).fieldErrors };

  let code: string;
  try {
    code = (await createOrder(parsed.data, actor)).code;
  } catch (e) {
    if (e instanceof ApiError) return { error: e.message };
    throw e;
  }
  redirect(`/checkout/${code}`);
}

export async function payOrderAction(code: string): Promise<{ error?: string }> {
  const actor = await getSessionActor();
  if (!actor) redirect(`/login?callbackUrl=${encodeURIComponent(`/checkout/${code}`)}`);

  try {
    await payOrder(code, actor);
  } catch (e) {
    if (e instanceof ApiError) return { error: e.message };
    throw e;
  }
  revalidatePath(`/checkout/${code}`);
  revalidatePath("/history");
  return {};
}
