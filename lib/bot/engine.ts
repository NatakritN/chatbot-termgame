import { ApiError } from "@/lib/api/response";
import { CreateOrderBody, type TGameDetailDto, type TOrderDto } from "@/lib/api/schemas";
import { formatBaht } from "@/lib/money";
import { getGameBySlug, listGames } from "@/lib/services/games";
import { createOrder, getOrderByCode, listOrdersForUser, payOrder } from "@/lib/services/orders";
import type { BotAction, BotContext, BotMessage, BotResponse, BotState } from "./types";

/**
 * Chatbot engine (rule-based) — ใช้ร่วมกันทุกช่องทาง
 *
 *   respond(input, state, ctx) → { response, state }
 *
 * - ไม่รู้จัก HTTP / LINE / React — รับข้อความ คืน BotResponse
 * - input เป็นได้ทั้งข้อความที่ผู้ใช้พิมพ์ และ command จากปุ่ม (เช่น "game:slug", "pkg:id")
 * - เปลี่ยนเป็น LLM ภายหลังได้โดยแทนที่ไฟล์นี้ (สัญญา input/output เดิม)
 */

// ───────────── Commands (ค่า value ของปุ่ม) ─────────────

export const CMD = {
  /** ส่งอัตโนมัติตอนเปิดแชต — ทำต่อจากรายการที่ค้าง หรือแสดงเมนู */
  start: "__start",
  menu: "menu",
  topup: "topup",
  checkOrder: "check_order",
  history: "history",
  help: "help",
  cancel: "cancel",
  confirm: "confirm",
  game: (slug: string) => `game:${slug}`,
  pkg: (id: string) => `pkg:${id}`,
  pay: (code: string) => `pay:${code}`,
  order: (code: string) => `order:${code}`,
} as const;

/** keyword ต้องตรงทั้งข้อความ (อนุญาตคำลงท้าย ครับ/ค่ะ) — กันชนกับ UID หรือชื่อเกม */
const kw = (words: string) => new RegExp(`^(${words})\\s*(ครับ|คับ|ค่ะ|คะ|จ้า|จ้ะ|นะ)?$`, "i");
const KEYWORDS: [RegExp, string][] = [
  [kw("menu|เมนู|เริ่ม|start|สวัสดี|หวัดดี|hello|hi|ดีจ้า|ดี"), CMD.menu],
  [kw("topup|เติม|เติมเกม|ซื้อ|สั่งซื้อ|อยากเติมเกม"), CMD.topup],
  [kw("check_order|เช็ค|เช็ก|เช็คออเดอร์|เช็กออเดอร์|เช็คสถานะ|เช็กสถานะ|สถานะ|ตรวจสอบ|ติดตาม"), CMD.checkOrder],
  [kw("history|ประวัติ|ประวัติการเติม|ออเดอร์ของฉัน"), CMD.history],
  [kw("help|ช่วยเหลือ|วิธีใช้|\\?"), CMD.help],
  [kw("cancel|ยกเลิก|เริ่มใหม่|reset"), CMD.cancel],
  [kw("confirm|ยืนยัน|ตกลง|ok|โอเค"), CMD.confirm],
];

const ORDER_CODE_RE = /tg[-\s]?([2-9a-z]{6})(?![a-z0-9])/i;

// ───────────── Helpers ─────────────

const text = (t: string): BotMessage => ({ type: "text", text: t });
const cmd = (label: string, value: string): BotAction => ({ label, value });

const MAIN_MENU: BotAction[] = [
  cmd("🎮 เติมเกม", CMD.topup),
  cmd("🔎 เช็กออเดอร์", CMD.checkOrder),
  cmd("🧾 ประวัติ", CMD.history),
  cmd("❓ ช่วยเหลือ", CMD.help),
];

const reply = (messages: BotMessage[], quickReplies: BotAction[] = MAIN_MENU): BotResponse => ({
  messages,
  quickReplies,
});

type Result = { response: BotResponse; state: BotState };
const IDLE: BotState = { step: "idle" };

function loginLink(ctx: BotContext): BotAction {
  return { label: "เข้าสู่ระบบ", url: `${ctx.baseUrl}/login` };
}

function orderActions(order: TOrderDto, ctx: BotContext): BotAction[] {
  const actions: BotAction[] = [];
  if (order.status === "PENDING") actions.push(cmd("💳 ชำระเงิน (จำลอง)", CMD.pay(order.code)));
  // หน้า checkout ต้องล็อกอินเป็นเจ้าของ — แสดงเฉพาะผู้ใช้เว็บ
  if (ctx.actor?.kind === "user") actions.push({ label: "เปิดหน้าออเดอร์", url: `${ctx.baseUrl}/checkout/${order.code}` });
  return actions;
}

async function loadGame(slug: string) {
  try {
    return await getGameBySlug(slug);
  } catch (e) {
    if (e instanceof ApiError) return null;
    throw e;
  }
}

/** หาเกมจากข้อความ เช่น "mythic", "Mythic Arena" */
async function matchGame(input: string) {
  const q = input.trim().toLowerCase();
  if (q.length < 3) return null;
  const games = await listGames();
  return games.find((g) => g.slug === q || g.name.toLowerCase() === q) ??
    games.find((g) => g.name.toLowerCase().includes(q) || q.includes(g.name.toLowerCase())) ??
    null;
}

// ───────────── Screens ─────────────

function menu(greeting = true): BotResponse {
  return reply([
    text(
      (greeting ? "สวัสดีครับ 👋 ผมคือผู้ช่วยเติมเกมของ TermGame\n" : "") +
        "เลือกเมนูด้านล่าง หรือพิมพ์ชื่อเกม / รหัสออเดอร์ (TG-XXXXXX) ได้เลยครับ",
    ),
  ]);
}

function help(): BotResponse {
  return reply([
    text(
      [
        "วิธีใช้งาน:",
        "• พิมพ์ \"เติมเกม\" → เลือกเกม → เลือกแพ็กเกจ → กรอก UID → ยืนยัน",
        "• พิมพ์รหัสออเดอร์ เช่น TG-7K3F9Q เพื่อดูสถานะ",
        "• พิมพ์ \"ประวัติ\" เพื่อดูออเดอร์ล่าสุด",
        "• พิมพ์ \"ยกเลิก\" เพื่อเริ่มใหม่ได้ทุกเมื่อ",
        "",
        "หมายเหตุ: เว็บตัวอย่าง — การชำระเงินเป็นการจำลอง ไม่มีการตัดเงินจริง",
      ].join("\n"),
    ),
  ]);
}

async function showGames(): Promise<Result> {
  const games = await listGames();
  if (games.length === 0) return { response: reply([text("ขออภัย ตอนนี้ยังไม่มีเกมเปิดขายครับ")]), state: IDLE };
  return {
    response: reply(
      [
        text("เลือกเกมที่ต้องการเติมได้เลยครับ 🎮"),
        {
          type: "games",
          items: games.map((g) => ({
            slug: g.slug,
            name: g.name,
            description: g.description,
            startingPriceText: g.startingPriceSatang !== null ? `เริ่มต้น ${formatBaht(g.startingPriceSatang)}` : null,
            action: cmd("เลือก", CMD.game(g.slug)),
          })),
        },
      ],
      [...games.map((g) => cmd(g.name, CMD.game(g.slug))), cmd("ยกเลิก", CMD.cancel)],
    ),
    state: IDLE,
  };
}

function showPackages(game: TGameDetailDto): Result {
  if (game.packages.length === 0) {
    return { response: reply([text(`${game.name} ยังไม่มีแพ็กเกจเปิดขายครับ`)]), state: IDLE };
  }
  return {
    response: reply(
      [
        text(`${game.name} — เลือกแพ็กเกจ (กดปุ่ม หรือพิมพ์หมายเลข 1-${game.packages.length})`),
        {
          type: "packages",
          gameName: game.name,
          items: game.packages.map((p, i) => ({
            id: p.id,
            name: `${i + 1}. ${p.name}`,
            bonusText: p.bonus > 0 ? `+ โบนัส ${p.bonus.toLocaleString("th-TH")} ${game.currencyName}` : null,
            priceText: p.priceText,
            isPopular: p.isPopular,
            action: cmd("เลือก", CMD.pkg(p.id)),
          })),
        },
      ],
      [...game.packages.map((p) => cmd(`${p.name} ${p.priceText}`, CMD.pkg(p.id))), cmd("← เลือกเกมอื่น", CMD.topup)],
    ),
    state: { step: "choose_package", gameSlug: game.slug },
  };
}

async function selectPackage(gameSlug: string, packageId: string): Promise<Result> {
  const game = await loadGame(gameSlug);
  const pkg = game?.packages.find((p) => p.id === packageId);
  if (!game || !pkg) return { response: reply([text("ไม่พบแพ็กเกจนี้แล้ว ลองเลือกใหม่อีกครั้งครับ")]), state: IDLE };

  return {
    response: reply(
      [
        text(
          `คุณเลือก ${pkg.name} (${pkg.priceText})\n\nกรุณาพิมพ์ ${game.uidLabel} ของคุณ` +
            (game.uidHint ? `\n💡 ${game.uidHint}` : ""),
        ),
      ],
      [cmd("← เปลี่ยนแพ็กเกจ", CMD.game(game.slug)), cmd("ยกเลิก", CMD.cancel)],
    ),
    state: { step: "enter_uid", gameSlug, packageId },
  };
}

async function confirmOrder(state: Extract<BotState, { step: "enter_uid" }>, uid: string): Promise<Result> {
  const parsed = CreateOrderBody.shape.playerUid.safeParse(uid);
  if (!parsed.success) {
    return {
      response: reply(
        [text(`UID ไม่ถูกต้อง: ${parsed.error.issues[0].message}\nกรุณาพิมพ์ใหม่อีกครั้งครับ`)],
        [cmd("ยกเลิก", CMD.cancel)],
      ),
      state,
    };
  }
  const game = await loadGame(state.gameSlug);
  const pkg = game?.packages.find((p) => p.id === state.packageId);
  if (!game || !pkg) return { response: reply([text("แพ็กเกจนี้ปิดขายแล้ว กรุณาเลือกใหม่ครับ")]), state: IDLE };

  return {
    response: reply(
      [
        text(
          [
            "ตรวจสอบรายการก่อนยืนยันครับ 📝",
            `เกม: ${game.name}`,
            `แพ็กเกจ: ${pkg.name}`,
            `${game.uidLabel}: ${parsed.data}`,
            `ยอดชำระ: ${pkg.priceText}`,
          ].join("\n"),
        ),
      ],
      [cmd("✅ ยืนยัน", CMD.confirm), cmd("✏️ แก้ UID", CMD.pkg(pkg.id)), cmd("ยกเลิก", CMD.cancel)],
    ),
    state: { step: "confirm", gameSlug: state.gameSlug, packageId: state.packageId, playerUid: parsed.data },
  };
}

async function placeOrder(state: Extract<BotState, { step: "confirm" }>, ctx: BotContext): Promise<Result> {
  if (!ctx.actor) {
    return {
      response: reply([text("กรุณาเข้าสู่ระบบก่อนสั่งซื้อครับ แล้วกลับมากด ยืนยัน อีกครั้ง")], [
        loginLink(ctx),
        cmd("✅ ยืนยัน", CMD.confirm),
        cmd("ยกเลิก", CMD.cancel),
      ]),
      state, // เก็บรายการไว้ ล็อกอินแล้วกดยืนยันต่อได้
    };
  }
  const order = await createOrder({ packageId: state.packageId, playerUid: state.playerUid }, ctx.actor, {
    channel: ctx.channel,
    lineUserId: ctx.lineUserId,
  });
  return {
    response: reply(
      [{ type: "order", title: "สร้างออเดอร์แล้ว 🎉", order, actions: orderActions(order, ctx) }],
      [cmd("💳 ชำระเงิน (จำลอง)", CMD.pay(order.code)), ...MAIN_MENU],
    ),
    state: IDLE,
  };
}

async function showOrder(code: string, ctx: BotContext): Promise<Result> {
  if (!ctx.actor) {
    return { response: reply([text("กรุณาเข้าสู่ระบบเพื่อดูออเดอร์ของคุณครับ")], [loginLink(ctx), ...MAIN_MENU]), state: IDLE };
  }
  try {
    const order = await getOrderByCode(code, ctx.actor);
    return {
      response: reply([{ type: "order", title: `ออเดอร์ ${order.code}`, order, actions: orderActions(order, ctx) }]),
      state: IDLE,
    };
  } catch (e) {
    if (e instanceof ApiError && e.code === "ORDER_NOT_FOUND") {
      return { response: reply([text(`ไม่พบออเดอร์ ${code.toUpperCase()} ในบัญชีของคุณครับ`)]), state: IDLE };
    }
    throw e;
  }
}

async function pay(code: string, ctx: BotContext): Promise<Result> {
  if (!ctx.actor) return { response: reply([text("กรุณาเข้าสู่ระบบก่อนครับ")], [loginLink(ctx)]), state: IDLE };
  try {
    const order = await payOrder(code, ctx.actor);
    return {
      response: reply([{ type: "order", title: "ชำระเงินสำเร็จ เติมเกมเรียบร้อย ✅", order, actions: orderActions(order, ctx) }]),
      state: IDLE,
    };
  } catch (e) {
    if (e instanceof ApiError) return { response: reply([text(e.message)]), state: IDLE };
    throw e;
  }
}

async function history(ctx: BotContext): Promise<Result> {
  if (ctx.actor?.kind !== "user") {
    return { response: reply([text("กรุณาเข้าสู่ระบบเพื่อดูประวัติการเติมครับ")], [loginLink(ctx), ...MAIN_MENU]), state: IDLE };
  }
  const orders = await listOrdersForUser(ctx.actor.userId, 5);
  if (orders.length === 0) {
    return { response: reply([text("ยังไม่มีประวัติการเติมครับ ลองเติมเกมแรกกันเลย 🎮")]), state: IDLE };
  }
  return {
    response: reply(
      [text("ออเดอร์ล่าสุดของคุณ (5 รายการ)"), { type: "orders", orders }],
      [...orders.slice(0, 3).map((o) => cmd(o.code, CMD.order(o.code))), ...MAIN_MENU],
    ),
    state: IDLE,
  };
}

/** เปิดแชต/กลับมาใหม่: ถ้ามีรายการค้าง ให้ทำต่อจากเดิม ไม่งั้นแสดงเมนู */
async function resume(state: BotState, ctx: BotContext): Promise<Result> {
  switch (state.step) {
    case "confirm": {
      const r = await confirmOrder({ step: "enter_uid", gameSlug: state.gameSlug, packageId: state.packageId }, state.playerUid);
      if (!ctx.actor) return r; // ยังไม่ล็อกอิน — แสดงสรุปเดิม กดยืนยันแล้วจะขอให้ล็อกอิน
      r.response.messages.unshift(text("ยินดีต้อนรับกลับครับ 👋 มีรายการค้างอยู่ ยืนยันต่อได้เลย"));
      return r;
    }
    case "enter_uid":
      return selectPackage(state.gameSlug, state.packageId);
    case "choose_package": {
      const game = await loadGame(state.gameSlug);
      return game ? showPackages(game) : { response: menu(), state: IDLE };
    }
    case "await_order_code":
      return { response: reply([text("พิมพ์รหัสออเดอร์ได้เลยครับ เช่น TG-7K3F9Q")], [cmd("ยกเลิก", CMD.cancel)]), state };
    default:
      return { response: menu(), state: IDLE };
  }
}

// ───────────── Entry ─────────────

export async function respond(rawInput: string, state: BotState, ctx: BotContext): Promise<Result> {
  const input = rawInput.trim();
  if (input === CMD.start) return resume(state, ctx);
  const keyword = KEYWORDS.find(([re]) => re.test(input))?.[1];

  // 1) command จากปุ่ม (มี prefix)
  const [prefix, arg] = input.includes(":") ? [input.slice(0, input.indexOf(":")), input.slice(input.indexOf(":") + 1)] : [];
  if (prefix === "game" && arg) {
    const game = await loadGame(arg);
    return game ? showPackages(game) : { response: reply([text("ไม่พบเกมนี้แล้วครับ")]), state: IDLE };
  }
  if (prefix === "pkg" && arg) {
    const gameSlug = "gameSlug" in state ? state.gameSlug : null;
    if (gameSlug) return selectPackage(gameSlug, arg);
    return { response: reply([text("กรุณาเลือกเกมก่อนครับ")]), state: IDLE };
  }
  if (prefix === "pay" && arg) return pay(arg, ctx);
  if (prefix === "order" && arg) return showOrder(arg, ctx);

  // 2) มีรหัสออเดอร์ในข้อความ เช่น "เช็ค TG-7K3F9Q" (ยกเว้นตอนกรอก UID)
  const code = state.step !== "enter_uid" ? input.match(ORDER_CODE_RE) : null;
  if (code) return showOrder(`TG-${code[1]}`, ctx);

  // 3) คำสั่งทั่วไป (ใช้ได้ทุก step)
  switch (keyword) {
    case CMD.cancel:
      return { response: reply([text("ยกเลิกแล้วครับ")].concat(menu(false).messages)), state: IDLE };
    case CMD.menu:
      return { response: menu(), state: IDLE };
    case CMD.help:
      return { response: help(), state };
    case CMD.topup:
      return showGames();
    case CMD.history:
      return history(ctx);
    case CMD.checkOrder:
      return {
        response: reply([text("พิมพ์รหัสออเดอร์ได้เลยครับ เช่น TG-7K3F9Q")], [cmd("ยกเลิก", CMD.cancel)]),
        state: { step: "await_order_code" },
      };
  }

  // 4) ตาม step ปัจจุบัน
  if (state.step === "enter_uid") return confirmOrder(state, input);

  if (state.step === "confirm") {
    if (keyword === CMD.confirm) return placeOrder(state, ctx);
    return {
      response: reply([text("กด ✅ ยืนยัน เพื่อสั่งซื้อ หรือ ยกเลิก ครับ")], [cmd("✅ ยืนยัน", CMD.confirm), cmd("ยกเลิก", CMD.cancel)]),
      state,
    };
  }

  if (state.step === "choose_package") {
    const game = await loadGame(state.gameSlug);
    if (game) {
      const n = Number(input);
      const byIndex = Number.isInteger(n) && n >= 1 && n <= game.packages.length ? game.packages[n - 1] : undefined;
      const byText = game.packages.find((p) => p.name === input || String(p.amount) === input);
      const pkg = byIndex ?? byText;
      if (pkg) return selectPackage(game.slug, pkg.id);
    }
  }

  // 5) ข้อความอิสระ: ชื่อเกม
  if (state.step === "await_order_code") {
    return {
      response: reply([text("รูปแบบรหัสไม่ถูกต้อง รหัสออเดอร์จะขึ้นต้นด้วย TG- ตามด้วย 6 ตัวอักษร เช่น TG-7K3F9Q")], [cmd("ยกเลิก", CMD.cancel)]),
      state,
    };
  }

  const game = await matchGame(input);
  if (game) {
    const detail = await loadGame(game.slug);
    if (detail) return showPackages(detail);
  }

  // 6) ไม่เข้าใจ
  return {
    response: reply([text("ขอโทษครับ ผมยังไม่เข้าใจ 😅 ลองเลือกจากเมนู หรือพิมพ์ \"ช่วยเหลือ\" ครับ")]),
    state,
  };
}
