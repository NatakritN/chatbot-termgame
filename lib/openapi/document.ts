import {
  OpenAPIRegistry,
  OpenApiGeneratorV31,
} from "@asteasolutions/zod-to-openapi";
import {
  CreateOrderBody,
  ErrorResponse,
  GameDetailDto,
  GameSummaryDto,
  OrderCodeParams,
  OrderDto,
  SlugParams,
  success,
  z,
} from "@/lib/api/schemas";
import { API_KEY_HEADER } from "@/lib/api/api-key";

/**
 * ทะเบียน endpoint ทั้งหมดของ /api/v1 — แสดงที่ /docs
 * เพิ่ม route ใหม่ใน app/api/v1 แล้วต้อง register ที่นี่ด้วยเสมอ
 */
const registry = new OpenAPIRegistry();

const apiKeyAuth = registry.registerComponent("securitySchemes", "ApiKeyAuth", {
  type: "apiKey",
  in: "header",
  name: API_KEY_HEADER,
  description: "สำหรับระบบภายนอก (เช่น Botnoi / LINE bot) — ออก key ได้ที่หน้า Admin",
});

const sessionAuth = registry.registerComponent("securitySchemes", "SessionCookie", {
  type: "apiKey",
  in: "cookie",
  name: "authjs.session-token",
  description: "session ของเว็บ (ล็อกอินที่ /login) — production ใช้ชื่อ __Secure-authjs.session-token",
});

/** ผู้ใช้ที่ล็อกอิน หรือ ระบบภายนอกที่มี API key */
const userOrApiKey = [{ [sessionAuth.name]: [] }, { [apiKeyAuth.name]: [] }];

const json = <T extends z.ZodType>(schema: T) => ({
  content: { "application/json": { schema } },
});
const err = (description: string) => ({ description, ...json(ErrorResponse) });

// ───────────── Games ─────────────

registry.registerPath({
  method: "get",
  path: "/api/v1/games",
  tags: ["Games"],
  summary: "รายชื่อเกมที่เปิดขาย",
  responses: {
    200: { description: "รายชื่อเกม", ...json(success(z.array(GameSummaryDto))) },
  },
});

registry.registerPath({
  method: "get",
  path: "/api/v1/games/{slug}",
  tags: ["Games"],
  summary: "รายละเอียดเกม + แพ็กเกจทั้งหมด",
  request: { params: SlugParams },
  responses: {
    200: { description: "รายละเอียดเกม", ...json(success(GameDetailDto)) },
    404: err("ไม่พบเกม (GAME_NOT_FOUND)"),
  },
});

// ───────────── Orders ─────────────

registry.registerPath({
  method: "post",
  path: "/api/v1/orders",
  tags: ["Orders"],
  summary: "สร้างออเดอร์เติมเกม",
  description:
    "ราคาคำนวณจาก packageId ฝั่ง server เสมอ.\n\n" +
    "- ล็อกอินบนเว็บ → ออเดอร์ผูกกับผู้ใช้, channel = WEB\n" +
    "- แนบ x-api-key → channel = API",
  security: userOrApiKey,
  request: { body: { required: true, ...json(CreateOrderBody) } },
  responses: {
    201: { description: "สร้างออเดอร์แล้ว (สถานะ PENDING)", ...json(success(OrderDto)) },
    400: err("ข้อมูลไม่ถูกต้อง (VALIDATION_ERROR / INVALID_JSON)"),
    401: err("ยังไม่ล็อกอิน หรือ API key ไม่ถูกต้อง (UNAUTHORIZED)"),
    404: err("ไม่พบแพ็กเกจ (PACKAGE_NOT_FOUND)"),
  },
});

registry.registerPath({
  method: "get",
  path: "/api/v1/orders/{code}",
  tags: ["Orders"],
  summary: "ดูสถานะออเดอร์ด้วยรหัส",
  description:
    "รับรหัสได้ทั้งแบบ TG-7K3F9Q และ tg7k3f9q. ผู้ใช้ทั่วไปเห็นเฉพาะออเดอร์ของตัวเอง; API key / admin เห็นทุกออเดอร์",
  security: userOrApiKey,
  request: { params: OrderCodeParams },
  responses: {
    200: { description: "ข้อมูลออเดอร์", ...json(success(OrderDto)) },
    401: err("UNAUTHORIZED"),
    404: err("ไม่พบออเดอร์ (ORDER_NOT_FOUND)"),
  },
});

registry.registerPath({
  method: "post",
  path: "/api/v1/orders/{code}/pay",
  tags: ["Orders"],
  summary: "ชำระเงิน (mock)",
  description: "จำลองการจ่ายเงิน: PENDING → COMPLETED ทันที ไม่มีเงินจริง",
  security: userOrApiKey,
  request: { params: OrderCodeParams },
  responses: {
    200: { description: "ชำระและเติมเกมสำเร็จ", ...json(success(OrderDto)) },
    401: err("UNAUTHORIZED"),
    404: err("ไม่พบออเดอร์ (ORDER_NOT_FOUND)"),
    409: err("ออเดอร์ไม่อยู่ในสถานะที่ชำระได้ (ORDER_NOT_PAYABLE)"),
  },
});

// ───────────── Me ─────────────

registry.registerPath({
  method: "get",
  path: "/api/v1/me/orders",
  tags: ["Me"],
  summary: "ประวัติการเติมของผู้ใช้ที่ล็อกอิน (50 รายการล่าสุด)",
  security: [{ [sessionAuth.name]: [] }],
  responses: {
    200: { description: "รายการออเดอร์ ใหม่สุดก่อน", ...json(success(z.array(OrderDto))) },
    401: err("ยังไม่ล็อกอิน (UNAUTHORIZED)"),
  },
});

let cached: ReturnType<OpenApiGeneratorV31["generateDocument"]> | undefined;

export function getOpenApiDocument() {
  cached ??= new OpenApiGeneratorV31(registry.definitions).generateDocument({
    openapi: "3.1.0",
    info: {
      title: "TermGame API",
      version: "1.0.0",
      description:
        "API เว็บเติมเกมตัวอย่าง — ใช้กับหน้าเว็บ, chatbot บนเว็บ, LINE bot และระบบภายนอก\n\n" +
        "ทุก response อยู่ในรูป `{ ok: true, data }` หรือ `{ ok: false, error: { code, message } }`",
    },
    tags: [
      { name: "Games", description: "เกมและแพ็กเกจ" },
      { name: "Orders", description: "สร้าง/ติดตาม/ชำระออเดอร์" },
      { name: "Me", description: "ข้อมูลของผู้ใช้ที่ล็อกอิน" },
    ],
  });
  return cached;
}
