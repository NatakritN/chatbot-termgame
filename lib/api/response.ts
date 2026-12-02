import { NextResponse } from "next/server";
import { ZodError, type ZodType } from "zod";

/**
 * รูปแบบ response มาตรฐานของ /api/v1
 *   สำเร็จ: { ok: true, data }
 *   ผิดพลาด: { ok: false, error: { code, message, details? } }
 */

export type ErrorCode =
  | "VALIDATION_ERROR"
  | "UNAUTHORIZED"
  | "FORBIDDEN"
  | "NOT_FOUND"
  | "GAME_NOT_FOUND"
  | "PACKAGE_NOT_FOUND"
  | "ORDER_NOT_FOUND"
  | "ORDER_NOT_PAYABLE"
  | "INVALID_JSON"
  | "EMAIL_TAKEN"
  | "SLUG_TAKEN"
  | "INVALID_STATUS_TRANSITION"
  | "API_KEY_NOT_FOUND"
  | "INTERNAL_ERROR";

export class ApiError extends Error {
  constructor(
    public status: number,
    public code: ErrorCode,
    message: string,
    public details?: unknown,
  ) {
    super(message);
  }
}

export function ok<T>(data: T, init?: ResponseInit) {
  return NextResponse.json({ ok: true as const, data }, init);
}

export function fail(status: number, code: ErrorCode, message: string, details?: unknown) {
  return NextResponse.json(
    { ok: false as const, error: { code, message, ...(details !== undefined && { details }) } },
    { status },
  );
}

/** ครอบ route handler: แปลง ApiError / ZodError / error อื่นเป็น response มาตรฐาน */
export function route<Ctx>(handler: (req: Request, ctx: Ctx) => Promise<Response>) {
  return async (req: Request, ctx: Ctx): Promise<Response> => {
    try {
      return await handler(req, ctx);
    } catch (err) {
      if (err instanceof ApiError) return fail(err.status, err.code, err.message, err.details);
      if (err instanceof ZodError) {
        return fail(400, "VALIDATION_ERROR", "ข้อมูลไม่ถูกต้อง", err.issues.map((i) => ({
          path: i.path.join("."),
          message: i.message,
        })));
      }
      console.error("[api] unhandled error", err);
      return fail(500, "INTERNAL_ERROR", "เกิดข้อผิดพลาดในระบบ");
    }
  };
}

/** อ่าน JSON body แล้ว validate ด้วย Zod */
export async function parseBody<T>(req: Request, schema: ZodType<T>): Promise<T> {
  let body: unknown;
  try {
    body = await req.json();
  } catch {
    throw new ApiError(400, "INVALID_JSON", "body ต้องเป็น JSON");
  }
  return schema.parse(body);
}
