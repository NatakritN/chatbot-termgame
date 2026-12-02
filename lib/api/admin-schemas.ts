import { OrderDto, OrderStatus, PackageDto, z } from "./schemas";

/** Schema ของ /api/v1/admin/* (admin session เท่านั้น) */

const slugRegex = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const optionalText = z
  .string()
  .trim()
  .max(500)
  .transform((v) => (v === "" ? null : v))
  .nullable()
  .optional();

// ───────────── Games & Packages ─────────────

export const GameInput = z
  .object({
    slug: z.string().trim().min(2).max(60).regex(slugRegex, "slug ใช้ได้เฉพาะ a-z, 0-9 และ - เช่น my-game"),
    name: z.string().trim().min(1, "กรุณากรอกชื่อเกม").max(80),
    description: optionalText,
    imageUrl: z
      .string()
      .trim()
      .url("URL รูปไม่ถูกต้อง")
      .or(z.literal("").transform(() => null))
      .nullable()
      .optional(),
    currencyName: z.string().trim().min(1, "กรุณากรอกชื่อสกุลเงินในเกม").max(30),
    uidLabel: z.string().trim().min(1).max(30).default("Player ID"),
    uidHint: optionalText,
    isActive: z.boolean().default(true),
    sortOrder: z.number().int().min(0).default(0),
  })
  .openapi("GameInput");

export const GameUpdate = GameInput.partial().openapi("GameUpdate");

export const PackageInput = z
  .object({
    name: z.string().trim().min(1, "กรุณากรอกชื่อแพ็กเกจ").max(60),
    amount: z.number().int().positive("จำนวนต้องมากกว่า 0"),
    bonus: z.number().int().min(0).default(0),
    priceSatang: z.number().int().positive("ราคาต้องมากกว่า 0").openapi({ example: 14900 }),
    isPopular: z.boolean().default(false),
    isActive: z.boolean().default(true),
    sortOrder: z.number().int().min(0).default(0),
  })
  .openapi("PackageInput");

export const PackageUpdate = PackageInput.partial().openapi("PackageUpdate");

export const AdminPackageDto = PackageDto.extend({
  isActive: z.boolean(),
  sortOrder: z.number().int(),
  orderCount: z.number().int(),
}).openapi("AdminPackage");

export const AdminGameDto = z
  .object({
    id: z.string(),
    slug: z.string(),
    name: z.string(),
    description: z.string().nullable(),
    imageUrl: z.string().nullable(),
    currencyName: z.string(),
    uidLabel: z.string(),
    uidHint: z.string().nullable(),
    isActive: z.boolean(),
    sortOrder: z.number().int(),
    packages: z.array(AdminPackageDto),
  })
  .openapi("AdminGame");

export const IdParams = z.object({
  id: z.string().openapi({ param: { name: "id", in: "path" } }),
});

// ───────────── Orders ─────────────

export const AdminOrderQuery = z.object({
  q: z.string().trim().optional().openapi({ description: "ค้นหารหัสออเดอร์ / UID / อีเมล" }),
  status: OrderStatus.optional(),
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(100).default(20),
});

export const AdminOrderDto = OrderDto.extend({
  user: z.object({ id: z.string(), email: z.string().nullable(), name: z.string().nullable() }).nullable(),
  lineUserId: z.string().nullable(),
}).openapi("AdminOrder");

export const OrderEventDto = z
  .object({
    fromStatus: OrderStatus.nullable(),
    toStatus: OrderStatus,
    note: z.string().nullable(),
    actor: z.string().nullable(),
    createdAt: z.string().datetime(),
  })
  .openapi("OrderEvent");

export const AdminOrderDetailDto = AdminOrderDto.extend({
  events: z.array(OrderEventDto),
}).openapi("AdminOrderDetail");

export const AdminOrderPage = z
  .object({
    items: z.array(AdminOrderDto),
    total: z.number().int(),
    page: z.number().int(),
    pageSize: z.number().int(),
  })
  .openapi("AdminOrderPage");

export const UpdateOrderStatusBody = z
  .object({
    status: OrderStatus,
    note: z.string().trim().max(300).optional(),
  })
  .openapi("UpdateOrderStatusBody");

// ───────────── API keys ─────────────

export const CreateApiKeyBody = z
  .object({ name: z.string().trim().min(1, "กรุณาตั้งชื่อ key").max(60) })
  .openapi("CreateApiKeyBody");

export const ApiKeyDto = z
  .object({
    id: z.string(),
    name: z.string(),
    prefix: z.string().openapi({ example: "tg_AbC12" }),
    createdAt: z.string().datetime(),
    lastUsedAt: z.string().datetime().nullable(),
    revokedAt: z.string().datetime().nullable(),
    createdBy: z.string().nullable().openapi({ description: "อีเมลผู้สร้าง" }),
  })
  .openapi("ApiKey");

export const CreatedApiKeyDto = ApiKeyDto.extend({
  key: z.string().openapi({ description: "key เต็ม — แสดงครั้งเดียว ระบบเก็บแค่ hash" }),
}).openapi("CreatedApiKey");

// ───────────── Dashboard ─────────────

export const DashboardStatsDto = z
  .object({
    todayRevenueSatang: z.number().int(),
    todayOrders: z.number().int(),
    totalRevenueSatang: z.number().int(),
    totalUsers: z.number().int(),
    ordersByStatus: z.record(OrderStatus, z.number().int()),
    recentOrders: z.array(AdminOrderDto),
  })
  .openapi("DashboardStats");

export type TGameInput = z.infer<typeof GameInput>;
export type TPackageInput = z.infer<typeof PackageInput>;
export type TAdminGameDto = z.infer<typeof AdminGameDto>;
export type TAdminPackageDto = z.infer<typeof AdminPackageDto>;
export type TAdminOrderDto = z.infer<typeof AdminOrderDto>;
export type TAdminOrderDetailDto = z.infer<typeof AdminOrderDetailDto>;
export type TApiKeyDto = z.infer<typeof ApiKeyDto>;
export type TDashboardStatsDto = z.infer<typeof DashboardStatsDto>;
export type TAdminOrderQuery = z.infer<typeof AdminOrderQuery>;
