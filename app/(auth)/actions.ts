"use server";

import { AuthError } from "next-auth";
import { signIn, signOut } from "@/lib/auth";
import { ApiError } from "@/lib/api/response";
import { LoginBody, RegisterBody, z } from "@/lib/api/schemas";
import { registerUser } from "@/lib/services/users";

export type FormState = { error?: string; fieldErrors?: Record<string, string[] | undefined> };

/** กัน open redirect — อนุญาตเฉพาะ path ภายในเว็บ */
function safeCallback(v: FormDataEntryValue | null) {
  const s = typeof v === "string" ? v : "";
  return s.startsWith("/") && !s.startsWith("//") ? s : "/";
}

async function signInWithPassword(email: string, password: string, redirectTo: string) {
  // signIn สำเร็จจะ throw NEXT_REDIRECT — ต้องปล่อยให้หลุดออกไป
  await signIn("credentials", { email, password, redirectTo });
}

export async function loginAction(_prev: FormState, formData: FormData): Promise<FormState> {
  const parsed = LoginBody.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return { fieldErrors: z.flattenError(parsed.error).fieldErrors };

  try {
    await signInWithPassword(parsed.data.email, parsed.data.password, safeCallback(formData.get("callbackUrl")));
  } catch (e) {
    if (e instanceof AuthError) return { error: "อีเมลหรือรหัสผ่านไม่ถูกต้อง" };
    throw e;
  }
  return {};
}

export async function registerAction(_prev: FormState, formData: FormData): Promise<FormState> {
  const parsed = RegisterBody.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return { fieldErrors: z.flattenError(parsed.error).fieldErrors };

  try {
    await registerUser(parsed.data);
  } catch (e) {
    if (e instanceof ApiError) return { error: e.message };
    throw e;
  }
  await signInWithPassword(parsed.data.email, parsed.data.password, safeCallback(formData.get("callbackUrl")));
  return {};
}

export async function logoutAction() {
  await signOut({ redirectTo: "/" });
}
