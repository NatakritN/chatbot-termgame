# CLAUDE.md

เว็บเติมเกมตัวอย่าง (game top-up) แบบ full-stack: ผู้ใช้เลือกเกม → แพ็กเกจ → กรอก UID → จ่ายเงิน (mock) และมี chatbot ทั้งบนเว็บและ LINE ที่ใช้ logic ชุดเดียวกัน
เป็นโปรเจกต์ตัวอย่าง/เรียนรู้ — ไม่มีเงินจริง ไม่มีการเติมเกมจริง

## Stack
- **Next.js (App Router) + TypeScript** — frontend และ backend (Route Handlers) อยู่โปรเจกต์เดียว
- **Tailwind CSS + shadcn/ui** — UI ภาษาไทย
- **Neon Postgres + Prisma** — `DATABASE_URL` (pooled) สำหรับ runtime, `DIRECT_URL` (unpooled) สำหรับ migrate
- **Auth.js (NextAuth v5)** — Credentials (email/password, bcrypt) + LINE Login; ใช้ JWT session strategy (Credentials provider บังคับ)
- **Zod** — validate input ทุก API และใช้ generate OpenAPI spec (`@asteasolutions/zod-to-openapi`)
- **Scalar** — แสดง API docs ที่ `/docs`
- **@line/bot-sdk** — LINE Messaging API webhook
- **Deploy:** Vercel ที่เดียว (DB อยู่ Neon)

## คำสั่ง
```bash
npm run dev                 # dev server http://localhost:3000
npm run build               # production build (ต้องผ่านก่อนถือว่าเสร็จ)
npm run lint
npm run db:migrate -- --name <ชื่อ>   # สร้าง/apply migration (Neon dev)
npm run db:seed             # seed เกม/แพ็กเกจตัวอย่าง + admin (รันซ้ำได้)
npm run db:studio
npm run db:deploy           # apply migration บน production (Vercel build)
```
- Prisma CLI ไม่อ่าน `.env.local` เอง → ใช้ script `db:*` ที่ห่อด้วย `dotenv -e .env.local` เสมอ อย่าเรียก `npx prisma migrate` ตรงๆ
- ใช้ Prisma 6 (`prisma-client-js`) — ยังไม่อัปเกรดเป็น 7
- `tsx -e` inline script ค้างบนเครื่องนี้ — ถ้าต้องเช็ก DB เร็วๆ ใช้ `npx dotenv -e .env.local -- node -e '...require("@prisma/client")...'`
- หยุด dev server ที่รันเบื้องหลังแล้ว node ลูกอาจค้างพอร์ตไว้ → หา PID ด้วย `Get-NetTCPConnection -LocalPort <port>` แล้ว `Stop-Process`
- ทดสอบ API ที่ต้อง login ด้วย curl: GET `/api/auth/csrf` (เก็บ cookie) → POST `/api/auth/callback/credentials` ด้วย `csrfToken,email,password` → ใช้ cookie jar ต่อ
- curl ภาษาไทยใน `-d '...'` บน Git Bash/Windows จะกลายเป็น `???` (codepage) → เขียน body ลงไฟล์ UTF-8 แล้วใช้ `--data-binary @file.json`
- ผู้ใช้ทดสอบ (สร้างตอนพัฒนา ไม่อยู่ใน seed): `player@termgame.local` / `player1234`
- Admin จาก seed: `admin@termgame.local` / `admin1234` (override ด้วย `SEED_ADMIN_EMAIL`, `SEED_ADMIN_PASSWORD`)
สภาพแวดล้อมพัฒนาเป็น Windows

## โครงสร้าง (เป้าหมาย)
```
app/
  (shop)/                 # หน้าเว็บผู้ใช้: /, /games/[slug], /checkout/[code], /history
  admin/                  # หน้า Admin (role ADMIN เท่านั้น)
  docs/                   # Scalar API reference
  api/v1/...              # REST API สาธารณะ (มีใน OpenAPI)
  api/line/webhook/       # LINE webhook (ไม่อยู่ใน v1)
  api/auth/[...nextauth]/
lib/
  db.ts                   # Prisma client singleton
  auth.ts                 # Auth.js config
  api/                    # helper: response format, error, auth guard, api-key check
  services/               # business logic (orders, games, line-link) — route เรียกผ่านตรงนี้เท่านั้น
  bot/                    # chatbot engine กลาง (channel-agnostic)
    engine.ts             # รับ input + state → คืน BotReply[]
    adapters/web.ts       # แปลง BotReply → JSON ให้ widget
    adapters/line.ts      # แปลง BotReply → LINE message / Flex / quick reply
  openapi/                # registry + schema → /api/v1/openapi.json
prisma/schema.prisma, prisma/seed.ts
```

## หลักการสำคัญ
- **Business logic อยู่ใน `lib/services/` เท่านั้น** — route handler, server action, bot engine ต้องเรียก service ไม่เขียน Prisma query ซ้ำเอง
- **Bot logic เขียนครั้งเดียวใน `lib/bot/engine.ts`** — web widget และ LINE ใช้ engine เดียวกัน ต่างกันแค่ adapter; ห้ามใส่ logic เฉพาะช่องทางใน engine
- Bot เป็น **rule-based** (ปุ่ม/keyword + state machine) ออกแบบให้สลับเป็น LLM ได้ทีหลังโดยแก้แค่ engine
- **โครงบอท** (`lib/bot/`):
  - `engine.ts` → `respond(input, state, ctx)` คืน `{ response, state }` (pure-ish: เรียก service ได้ แต่ไม่รู้จัก HTTP/LINE/React)
  - `index.ts` → `processMessage(text, sessionKey, ctx, fallbackKey?)` โหลด/บันทึก state — ทุกช่องทางเรียกตัวนี้
  - `types.ts` → `BotResponse = { messages: BotMessage[], quickReplies: BotAction[] }`; type มาจาก Zod ใน `lib/api/schemas.ts` (แก้รูปแบบข้อความที่ schema แล้ว widget/LINE adapter ตาม)
  - ปุ่มส่ง command กลับเป็น text: `game:<slug>`, `pkg:<id>`, `pay:<code>`, `order:<code>`, `__start` (เปิดแชต → ทำต่อจากที่ค้าง); keyword ต้องตรงทั้งข้อความ (`kw()`) กันชน UID
  - เว็บ: `POST /api/v1/bot/messages` → sessionKey `user:<id>` | `anon:<sessionId>` (ล็อกอินแล้วดึง state จาก anon มาให้); API key → channel `API`, key `apikey:<prefix>:<sessionId>`
  - widget: `components/bot/chat-widget.tsx` ใส่ใน `app/(shop)/layout.tsx`; web ใช้ `BotResponse` ตรงๆ ไม่มี adapter
  - ทดสอบบอท: เขียนสคริปต์ Node `fetch` (ภาษาไทยไม่เพี้ยน) ยิง `/api/v1/bot/messages` ทีละข้อความ
- State การสนทนาเก็บใน DB (`BotSession` keyed by channel + userId) เพราะ Vercel เป็น serverless
- **ทุก endpoint ใน `/api/v1` ต้อง:** มี Zod schema, register ใน OpenAPI, ใช้ response format เดียวกัน
  ```json
  { "ok": true, "data": ... }
  { "ok": false, "error": { "code": "ORDER_NOT_FOUND", "message": "..." } }
  ```
- เพิ่ม/แก้ endpoint แล้วต้องตรวจว่า `/docs` แสดงถูกต้อง

### เพิ่ม endpoint ใหม่ (checklist)
1. Zod schema ใน `lib/api/schemas.ts` (import `z` จากไฟล์นี้เท่านั้น — extend `.openapi()` + locale ไทยไว้แล้ว)
2. logic ใน `lib/services/*` — โยน `ApiError(status, code, message)` เมื่อผิดพลาด, เพิ่ม code ใหม่ใน `ErrorCode`
3. route ใน `app/api/v1/...` ครอบด้วย `route(...)`, คืน `ok(data)`, อ่าน body ด้วย `parseBody(req, Schema)`; Next 15 → `params` เป็น Promise ต้อง `await`
4. `registry.registerPath(...)` ใน `lib/openapi/document.ts`
5. ทดสอบด้วย curl บน `npm run dev` + เปิด `/docs`

- API key ทดสอบ (ก่อนมีหน้า Admin): `npm run apikey:create -- "ชื่อ key"`
- รหัสออเดอร์ `TG-XXXXXX` ใช้ตัวอักษรที่ไม่สับสน; `normalizeOrderCode()` รับ `tg7k3f9q` ได้ — ใช้ทุกที่ที่รับ code จากผู้ใช้/บอท
- **เงินเก็บเป็นจำนวนเต็มหน่วยสตางค์** (`priceSatang Int`) ห้ามใช้ float
- ออเดอร์อ้างอิงภายนอกด้วย `code` อ่านง่าย (เช่น `TG-7K3F9Q`) ไม่เปิดเผย internal id
- ราคาคำนวณฝั่ง server จาก packageId เสมอ ไม่เชื่อราคาจาก client

## Auth & สิทธิ์
| ผู้เรียก | วิธี | ใช้กับ |
|---|---|---|
| ผู้ใช้เว็บ | Auth.js session | `/api/v1/me/*`, สร้างออเดอร์ |
| Admin | session + `role = ADMIN` | `/api/v1/admin/*`, หน้า `/admin` |
| บอทภายนอก (Botnoi ฯลฯ) | header `x-api-key` | `/api/v1/line/*`, endpoint สำหรับบอท |
| LINE platform | ตรวจ `x-line-signature` กับ raw body | `/api/line/webhook` |

- ตรวจสิทธิ์ผ่าน **`Actor`** (`lib/services/actor.ts`): `user` | `apikey` | `system` — service รับ actor แล้วเช็กเอง
  - route: `requireActor(req)` (API key มาก่อน session) / `requireSessionActor()`; หน้าเว็บ/server action: `getSessionActor()` แล้ว `redirect` ไป `/login?callbackUrl=...`
  - ผู้ใช้ทั่วไปเห็น/จ่ายได้เฉพาะออเดอร์ตัวเอง — ไม่มีสิทธิ์ตอบ **404** (ไม่เปิดเผยว่ามีอยู่); admin / apikey / system เห็นทุกออเดอร์
  - role อยู่ใน JWT — เปลี่ยน role ต้อง login ใหม่ (ขั้น Admin ควรเช็ก role จาก DB ซ้ำสำหรับ action สำคัญ)
- หน้าเว็บเรียก service ตรงๆ (server component / server action ใน `app/(shop)/actions.ts`, `app/(auth)/actions.ts`) ไม่ fetch API ของตัวเอง
- **Admin**: `requireAdminActor()` (API) / `getAdminActor()` (layout) เช็ก role จาก DB ทุกครั้ง; API key ใช้กับ `/api/v1/admin/*` ไม่ได้; ผู้ใช้ทั่วไปเข้า `/admin` ได้ 404
  - server action ทุกตัวใน `app/admin/actions.ts` ต้องผ่าน `run()` (เช็ก admin + แปลง error) — layout guard ไม่คุ้มครอง server action
  - service admin อยู่ใน `lib/services/admin/*`, schema ใน `lib/api/admin-schemas.ts`
  - ไม่มีการลบเกม/แพ็กเกจ → ใช้ `isActive=false`; การเปลี่ยนสถานะออเดอร์ต้องผ่าน `ADMIN_TRANSITIONS` และบันทึก `OrderEvent`
  - ฟอร์ม admin ใช้ `ActionForm` + `SubmitButton` (`components/admin/action-form.tsx`); action ที่ย้อนกลับไม่ได้ใส่ `confirmLabel` (กดสองครั้ง)
- shadcn style `base-nova` ใช้ Base UI → `Button` ไม่มี `asChild`; ลิงก์ที่หน้าตาเป็นปุ่มใช้ `<Link className={buttonVariants(...)}>`
- Zod 4: ใช้ `z.flattenError(err)` ไม่ใช่ `err.flatten()`
- API key เก็บแบบ hash (SHA-256) แสดง key เต็มครั้งเดียวตอนสร้างในหน้า Admin
- ผูกบัญชี LINE: (1) ล็อกอินด้วย LINE Login จะผูกอัตโนมัติ หรือ (2) สร้างรหัส 6 หลักในหน้า `/history` แล้วพิมพ์ในแชต LINE (หมดอายุ 10 นาที)

## Payment
Mock เท่านั้น: `POST /api/v1/orders/{code}/pay` เปลี่ยนสถานะ `PENDING → PAID → COMPLETED` ไม่เชื่อม gateway จริง
สถานะออเดอร์: `PENDING | PAID | COMPLETED | FAILED | CANCELLED`

## Environment variables
```
DATABASE_URL=            # Neon pooled
DIRECT_URL=              # Neon direct (migrations)
AUTH_SECRET=
AUTH_LINE_ID=            # LINE Login channel
AUTH_LINE_SECRET=
LINE_CHANNEL_SECRET=     # Messaging API channel
LINE_CHANNEL_ACCESS_TOKEN=
NEXT_PUBLIC_APP_URL=
```
ห้าม commit `.env*` (ยกเว้น `.env.example`) — dev ใช้ Postgres local ได้ถ้ายังไม่มี Neon

## ลำดับงาน
1. Setup โปรเจกต์ + Prisma schema + seed
2. API v1 + `/docs`
3. หน้าเติมเกม + auth + ประวัติ
4. Admin
5. Web chatbot
6. LINE webhook + account linking (Flex receipt, rich menu)
7. Deploy Vercel + Neon
