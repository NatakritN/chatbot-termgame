import { extendZodWithOpenApi } from "@asteasolutions/zod-to-openapi";
import { z } from "zod";

// ต้องเรียกก่อนใช้ .openapi() — import z จากไฟล์นี้เสมอเมื่อเขียน schema ของ API
extendZodWithOpenApi(z);
z.config(z.locales.th()); // ข้อความ error ของ Zod เป็นภาษาไทย
export { z };

/**
 * Schema กลางของ API v1 — ใช้ทั้ง validate request และ generate OpenAPI (/docs)
 * เพิ่ม endpoint ใหม่: เขียน schema ที่นี่ → register path ใน lib/openapi/document.ts (admin: lib/api/admin-schemas.ts)
 */

// ───────────── Common ─────────────

export const ErrorResponse = z
  .object({
    ok: z.literal(false),
    error: z.object({
      code: z.string().openapi({ example: "ORDER_NOT_FOUND" }),
      message: z.string().openapi({ example: "ไม่พบออเดอร์" }),
      details: z.unknown().optional(),
    }),
  })
  .openapi("ErrorResponse");

export function success<T extends z.ZodType>(data: T) {
  return z.object({ ok: z.literal(true), data });
}

// ───────────── Games ─────────────

export const PackageDto = z
  .object({
    id: z.string().openapi({ example: "cm4pkg123" }),
    name: z.string().openapi({ example: "300 คริสตัล" }),
    amount: z.number().int().openapi({ example: 300 }),
    bonus: z.number().int().openapi({ example: 30 }),
    priceSatang: z.number().int().openapi({ example: 14900, description: "ราคาเป็นสตางค์" }),
    priceText: z.string().openapi({ example: "149.00 บาท" }),
    isPopular: z.boolean(),
  })
  .openapi("Package");

export const GameSummaryDto = z
  .object({
    slug: z.string().openapi({ example: "starfall-legends" }),
    name: z.string().openapi({ example: "Starfall Legends" }),
    description: z.string().nullable(),
    imageUrl: z.string().nullable(),
    currencyName: z.string().openapi({ example: "คริสตัล" }),
    startingPriceSatang: z.number().int().nullable().openapi({ example: 2900 }),
  })
  .openapi("GameSummary");

export const GameDetailDto = GameSummaryDto.omit({ startingPriceSatang: true })
  .extend({
    uidLabel: z.string().openapi({ example: "Player ID" }),
    uidHint: z.string().nullable(),
    packages: z.array(PackageDto),
  })
  .openapi("GameDetail");

export const SlugParams = z.object({
  slug: z.string().openapi({ param: { name: "slug", in: "path" }, example: "starfall-legends" }),
});

// ───────────── Orders ─────────────

export const OrderStatus = z
  .enum(["PENDING", "PAID", "COMPLETED", "FAILED", "CANCELLED"])
  .openapi("OrderStatus");

export const OrderChannel = z.enum(["WEB", "WEB_BOT", "LINE", "API"]).openapi("OrderChannel");

export const CreateOrderBody = z
  .object({
    packageId: z.string().min(1, "ต้องระบุ packageId").openapi({ example: "cm4pkg123" }),
    playerUid: z
      .string()
      .trim()
      .min(3, "UID สั้นเกินไป")
      .max(32, "UID ยาวเกินไป")
      .regex(/^[A-Za-z0-9_-]+$/, "UID ใช้ได้เฉพาะ a-z, 0-9, _ และ -")
      .openapi({ example: "12345678" }),
  })
  .openapi("CreateOrderBody");

export const OrderDto = z
  .object({
    code: z.string().openapi({ example: "TG-7K3F9Q" }),
    status: OrderStatus,
    channel: OrderChannel,
    game: z.object({ slug: z.string(), name: z.string() }),
    package: z.object({ name: z.string(), amount: z.number().int(), bonus: z.number().int() }),
    playerUid: z.string(),
    priceSatang: z.number().int().openapi({ example: 14900 }),
    priceText: z.string().openapi({ example: "149.00 บาท" }),
    createdAt: z.string().datetime(),
    paidAt: z.string().datetime().nullable(),
    completedAt: z.string().datetime().nullable(),
  })
  .openapi("Order");

export const OrderCodeParams = z.object({
  code: z
    .string()
    .openapi({ param: { name: "code", in: "path" }, example: "TG-7K3F9Q" }),
});

// ───────────── Auth (ใช้ในฟอร์มเว็บ ไม่ได้อยู่ใน /api/v1) ─────────────

export const LoginBody = z.object({
  email: z.string().trim().email("อีเมลไม่ถูกต้อง"),
  password: z.string().min(1, "กรุณากรอกรหัสผ่าน"),
});

export const RegisterBody = z.object({
  name: z.string().trim().min(1, "กรุณากรอกชื่อ").max(50, "ชื่อยาวเกินไป"),
  email: z.string().trim().email("อีเมลไม่ถูกต้อง"),
  password: z.string().min(8, "รหัสผ่านอย่างน้อย 8 ตัวอักษร").max(72, "รหัสผ่านยาวเกินไป"),
});

export type TPackageDto =z.infer<typeof PackageDto>;
export type TGameSummaryDto = z.infer<typeof GameSummaryDto>;
export type TGameDetailDto = z.infer<typeof GameDetailDto>;
export type TOrderDto = z.infer<typeof OrderDto>;
export type TCreateOrderBody = z.infer<typeof CreateOrderBody>;

// ───────────── Chatbot ─────────────

export const BotActionSchema = z
  .union([
    z.object({ label: z.string(), value: z.string().openapi({ description: "ส่งกลับเป็น text ของข้อความถัดไป", example: "game:mythic-arena" }) }),
    z.object({ label: z.string(), url: z.string().openapi({ description: "เปิดลิงก์" }) }),
  ])
  .openapi("BotAction");

export const BotMessageSchema = z
  .discriminatedUnion("type", [
    z.object({ type: z.literal("text"), text: z.string() }),
    z.object({
      type: z.literal("games"),
      items: z.array(
        z.object({
          slug: z.string(),
          name: z.string(),
          description: z.string().nullable(),
          startingPriceText: z.string().nullable(),
          action: BotActionSchema,
        }),
      ),
    }),
    z.object({
      type: z.literal("packages"),
      gameName: z.string(),
      items: z.array(
        z.object({
          id: z.string(),
          name: z.string(),
          bonusText: z.string().nullable(),
          priceText: z.string(),
          isPopular: z.boolean(),
          action: BotActionSchema,
        }),
      ),
    }),
    z.object({ type: z.literal("order"), title: z.string(), order: OrderDto, actions: z.array(BotActionSchema) }),
    z.object({ type: z.literal("orders"), orders: z.array(OrderDto) }),
  ])
  .openapi("BotMessage");

export const BotResponseSchema = z
  .object({
    messages: z.array(BotMessageSchema),
    quickReplies: z.array(BotActionSchema).openapi({ description: "ปุ่มตัวเลือกด่วน" }),
  })
  .openapi("BotResponse");

export const BotMessageBody = z
  .object({
    sessionId: z
      .string()
      .regex(/^[A-Za-z0-9_-]{8,100}$/, "sessionId ต้องเป็น a-z, 0-9, _ หรือ - ยาว 8-100 ตัว")
      .openapi({ description: "รหัสห้องสนทนาฝั่ง client (เช่น UUID) — ใช้แยก state การคุย", example: "c0ffee00-1234-4abc-9def-0123456789ab" }),
    text: z.string().trim().min(1).max(500).openapi({ example: "เติมเกม" }),
  })
  .openapi("BotMessageBody");
