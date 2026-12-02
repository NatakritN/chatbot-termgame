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
    "ราคาคำนวณจาก packageId ฝั่ง server เสมอ. ถ้าแนบ x-api-key ออเดอร์จะถูกบันทึกเป็น channel = API",
  security: [{}, { [apiKeyAuth.name]: [] }],
  request: { body: { required: true, ...json(CreateOrderBody) } },
  responses: {
    201: { description: "สร้างออเดอร์แล้ว (สถานะ PENDING)", ...json(success(OrderDto)) },
    400: err("ข้อมูลไม่ถูกต้อง (VALIDATION_ERROR / INVALID_JSON)"),
    401: err("API key ไม่ถูกต้อง"),
    404: err("ไม่พบแพ็กเกจ (PACKAGE_NOT_FOUND)"),
  },
});

registry.registerPath({
  method: "get",
  path: "/api/v1/orders/{code}",
  tags: ["Orders"],
  summary: "ดูสถานะออเดอร์ด้วยรหัส",
  description: "รับรหัสได้ทั้งแบบ TG-7K3F9Q และ tg7k3f9q (ระบบปรับรูปแบบให้)",
  request: { params: OrderCodeParams },
  responses: {
    200: { description: "ข้อมูลออเดอร์", ...json(success(OrderDto)) },
    404: err("ไม่พบออเดอร์ (ORDER_NOT_FOUND)"),
  },
});

registry.registerPath({
  method: "post",
  path: "/api/v1/orders/{code}/pay",
  tags: ["Orders"],
  summary: "ชำระเงิน (mock)",
  description: "จำลองการจ่ายเงิน: PENDING → COMPLETED ทันที ไม่มีเงินจริง",
  security: [{}, { [apiKeyAuth.name]: [] }],
  request: { params: OrderCodeParams },
  responses: {
    200: { description: "ชำระและเติมเกมสำเร็จ", ...json(success(OrderDto)) },
    404: err("ไม่พบออเดอร์ (ORDER_NOT_FOUND)"),
    409: err("ออเดอร์ไม่อยู่ในสถานะที่ชำระได้ (ORDER_NOT_PAYABLE)"),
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
    ],
  });
  return cached;
}
