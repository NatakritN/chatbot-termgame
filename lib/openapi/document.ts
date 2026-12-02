import {
  OpenAPIRegistry,
  OpenApiGeneratorV31,
} from "@asteasolutions/zod-to-openapi";
import {
  BotMessageBody,
  BotResponseSchema,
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
import {
  AdminGameDto,
  AdminOrderDetailDto,
  AdminOrderPage,
  AdminOrderQuery,
  ApiKeyDto,
  CreateApiKeyBody,
  CreatedApiKeyDto,
  DashboardStatsDto,
  GameInput,
  GameUpdate,
  IdParams,
  PackageInput,
  PackageUpdate,
  UpdateOrderStatusBody,
} from "@/lib/api/admin-schemas";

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

// ───────────── Chatbot ─────────────

registry.registerPath({
  method: "post",
  path: "/api/v1/bot/messages",
  tags: ["Chatbot"],
  summary: "ส่งข้อความหาบอท (rule-based)",
  description: [
    "ใช้ engine เดียวกับ LINE bot. ส่ง text ที่ผู้ใช้พิมพ์ หรือ `value` ของปุ่ม (BotAction) ที่ผู้ใช้กด",
    "",
    "- ไม่ล็อกอิน: ดูเกม/แพ็กเกจ/ขั้นตอนได้ แต่สั่งซื้อต้องล็อกอิน",
    "- ล็อกอินบนเว็บ: state ผูกกับบัญชี, ออเดอร์ channel = WEB_BOT",
    "- x-api-key: สำหรับแพลตฟอร์มแชตภายนอก (เช่น Botnoi) — state แยกตาม sessionId, ออเดอร์ channel = API",
    "",
    "คำสั่งที่รู้จัก: เมนู, เติมเกม, เช็กออเดอร์, ประวัติ, ช่วยเหลือ, ยกเลิก, รหัส TG-XXXXXX, ชื่อเกม",
  ].join("\n"),
  security: [{}, ...userOrApiKey],
  request: { body: { required: true, ...json(BotMessageBody) } },
  responses: {
    200: { description: "คำตอบของบอท", ...json(success(BotResponseSchema)) },
    400: err("VALIDATION_ERROR"),
    401: err("API key ไม่ถูกต้อง"),
  },
});

// ───────────── Admin (admin session เท่านั้น — API key ใช้ไม่ได้) ─────────────

const adminOnly = [{ [sessionAuth.name]: [] }];
const adminErrors = {
  401: err("ยังไม่ล็อกอิน (UNAUTHORIZED)"),
  403: err("ไม่ใช่ผู้ดูแลระบบ (FORBIDDEN)"),
};
const admin = (p: Omit<Parameters<typeof registry.registerPath>[0], "tags" | "security">) =>
  registry.registerPath({
    ...p,
    tags: ["Admin"],
    security: adminOnly,
    responses: { ...p.responses, ...adminErrors },
  });

admin({
  method: "get",
  path: "/api/v1/admin/stats",
  summary: "สรุปยอดขาย / จำนวนออเดอร์ตามสถานะ / ออเดอร์ล่าสุด",
  responses: { 200: { description: "สถิติ", ...json(success(DashboardStatsDto)) } },
});

admin({
  method: "get",
  path: "/api/v1/admin/games",
  summary: "เกมทั้งหมด (รวมที่ปิดขาย) พร้อมแพ็กเกจ",
  responses: { 200: { description: "รายชื่อเกม", ...json(success(z.array(AdminGameDto))) } },
});

admin({
  method: "post",
  path: "/api/v1/admin/games",
  summary: "เพิ่มเกม",
  request: { body: { required: true, ...json(GameInput) } },
  responses: {
    201: { description: "สร้างแล้ว", ...json(success(AdminGameDto)) },
    400: err("VALIDATION_ERROR"),
    409: err("slug ซ้ำ (SLUG_TAKEN)"),
  },
});

admin({
  method: "get",
  path: "/api/v1/admin/games/{id}",
  summary: "รายละเอียดเกม",
  request: { params: IdParams },
  responses: {
    200: { description: "เกม", ...json(success(AdminGameDto)) },
    404: err("GAME_NOT_FOUND"),
  },
});

admin({
  method: "patch",
  path: "/api/v1/admin/games/{id}",
  summary: "แก้ไขเกม / เปิด-ปิดการขาย",
  request: { params: IdParams, body: { required: true, ...json(GameUpdate) } },
  responses: {
    200: { description: "แก้ไขแล้ว", ...json(success(AdminGameDto)) },
    404: err("GAME_NOT_FOUND"),
    409: err("SLUG_TAKEN"),
  },
});

admin({
  method: "post",
  path: "/api/v1/admin/games/{id}/packages",
  summary: "เพิ่มแพ็กเกจให้เกม",
  request: { params: IdParams, body: { required: true, ...json(PackageInput) } },
  responses: {
    201: { description: "เกมพร้อมแพ็กเกจล่าสุด", ...json(success(AdminGameDto)) },
    404: err("GAME_NOT_FOUND"),
  },
});

admin({
  method: "patch",
  path: "/api/v1/admin/packages/{id}",
  summary: "แก้ไขแพ็กเกจ / ราคา / เปิด-ปิดการขาย",
  description: "ไม่มีการลบแพ็กเกจ — ใช้ isActive=false. ออเดอร์เก่าไม่กระทบเพราะเก็บ snapshot ราคาไว้",
  request: { params: IdParams, body: { required: true, ...json(PackageUpdate) } },
  responses: {
    200: { description: "เกมพร้อมแพ็กเกจล่าสุด", ...json(success(AdminGameDto)) },
    404: err("PACKAGE_NOT_FOUND"),
  },
});

admin({
  method: "get",
  path: "/api/v1/admin/orders",
  summary: "ค้นหาออเดอร์",
  request: { query: AdminOrderQuery },
  responses: { 200: { description: "ผลการค้นหา", ...json(success(AdminOrderPage)) } },
});

admin({
  method: "get",
  path: "/api/v1/admin/orders/{code}",
  summary: "รายละเอียดออเดอร์ + ประวัติสถานะ",
  request: { params: OrderCodeParams },
  responses: {
    200: { description: "ออเดอร์", ...json(success(AdminOrderDetailDto)) },
    404: err("ORDER_NOT_FOUND"),
  },
});

admin({
  method: "patch",
  path: "/api/v1/admin/orders/{code}/status",
  summary: "เปลี่ยนสถานะออเดอร์",
  description:
    "เปลี่ยนได้: PENDING → CANCELLED/FAILED, PAID → COMPLETED/FAILED, FAILED → COMPLETED/CANCELLED. " +
    "COMPLETED และ CANCELLED เป็นสถานะสุดท้าย",
  request: { params: OrderCodeParams, body: { required: true, ...json(UpdateOrderStatusBody) } },
  responses: {
    200: { description: "ออเดอร์หลังเปลี่ยนสถานะ", ...json(success(AdminOrderDetailDto)) },
    404: err("ORDER_NOT_FOUND"),
    409: err("INVALID_STATUS_TRANSITION"),
  },
});

admin({
  method: "get",
  path: "/api/v1/admin/api-keys",
  summary: "รายการ API key",
  responses: { 200: { description: "API keys", ...json(success(z.array(ApiKeyDto))) } },
});

admin({
  method: "post",
  path: "/api/v1/admin/api-keys",
  summary: "สร้าง API key",
  description: "ฟิลด์ key แสดงครั้งเดียวใน response นี้ — ระบบเก็บแค่ hash",
  request: { body: { required: true, ...json(CreateApiKeyBody) } },
  responses: { 201: { description: "สร้างแล้ว", ...json(success(CreatedApiKeyDto)) } },
});

admin({
  method: "delete",
  path: "/api/v1/admin/api-keys/{id}",
  summary: "ยกเลิก API key",
  request: { params: IdParams },
  responses: {
    200: { description: "ยกเลิกแล้ว", ...json(success(ApiKeyDto)) },
    404: err("API_KEY_NOT_FOUND"),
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
      { name: "Chatbot", description: "คุยกับบอทเติมเกม" },
      { name: "Admin", description: "สำหรับผู้ดูแลระบบ (ต้องล็อกอินเป็น admin)" },
    ],
  });
  return cached;
}
