import { PrismaClient } from "@prisma/client";
import bcrypt from "bcryptjs";

const db = new PrismaClient();

// เกมสมมติสำหรับตัวอย่าง (ไม่ใช่เกมจริง)
const games = [
  {
    slug: "starfall-legends",
    name: "Starfall Legends",
    description: "MOBA 5v5 สุดมันส์ แข่งขันแบบเรียลไทม์",
    currencyName: "คริสตัล",
    uidLabel: "Player ID",
    uidHint: "ดูได้ที่หน้าโปรไฟล์ มุมซ้ายบน (ตัวเลข 8–10 หลัก)",
    packages: [
      { amount: 60, bonus: 0, price: 29 },
      { amount: 300, bonus: 30, price: 149, isPopular: true },
      { amount: 980, bonus: 110, price: 449 },
      { amount: 1980, bonus: 260, price: 899 },
    ],
  },
  {
    slug: "mythic-arena",
    name: "Mythic Arena",
    description: "Battle royale 50 คน เอาชีวิตรอดคนสุดท้าย",
    currencyName: "เพชร",
    uidLabel: "UID",
    uidHint: "แตะรูปโปรไฟล์ → คัดลอก UID",
    packages: [
      { amount: 100, bonus: 0, price: 35 },
      { amount: 310, bonus: 10, price: 99 },
      { amount: 520, bonus: 30, price: 169, isPopular: true },
      { amount: 1060, bonus: 80, price: 339 },
    ],
  },
  {
    slug: "neon-racers",
    name: "Neon Racers",
    description: "เกมแข่งรถแนว cyberpunk แต่งรถได้ไม่จำกัด",
    currencyName: "โทเคน",
    uidLabel: "Racer ID",
    uidHint: "เมนู Settings → Account → Racer ID",
    packages: [
      { amount: 50, bonus: 0, price: 19 },
      { amount: 250, bonus: 25, price: 89, isPopular: true },
      { amount: 600, bonus: 90, price: 199 },
    ],
  },
  {
    slug: "dragon-realm",
    name: "Dragon Realm",
    description: "MMORPG โลกเปิดกว้าง สะสมมังกรคู่ใจ",
    currencyName: "ทองมังกร",
    uidLabel: "Character ID",
    uidHint: "พิมพ์ /id ในช่องแชตในเกม",
    packages: [
      { amount: 120, bonus: 0, price: 39 },
      { amount: 650, bonus: 50, price: 199 },
      { amount: 1400, bonus: 150, price: 399, isPopular: true },
      { amount: 3000, bonus: 400, price: 799 },
    ],
  },
];

async function main() {
  for (const [gi, g] of games.entries()) {
    const { packages, ...data } = g;
    const game = await db.game.upsert({
      where: { slug: g.slug },
      update: { ...data, sortOrder: gi },
      create: { ...data, sortOrder: gi },
    });

    // seed ซ้ำได้: สร้างแพ็กเกจเฉพาะเกมที่ยังไม่มีแพ็กเกจ (ไม่ลบของเดิม เพราะอาจมีออเดอร์อ้างอิง)
    const existing = await db.package.count({ where: { gameId: game.id } });
    if (existing === 0) {
      await db.package.createMany({
        data: packages.map((p, pi) => ({
          gameId: game.id,
          name: `${p.amount.toLocaleString("th-TH")} ${g.currencyName}`,
          amount: p.amount,
          bonus: p.bonus,
          priceSatang: p.price * 100,
          isPopular: p.isPopular ?? false,
          sortOrder: pi,
        })),
      });
    }
    console.log(`✓ ${g.name} (${packages.length} แพ็กเกจ)`);
  }

  const adminEmail = process.env.SEED_ADMIN_EMAIL ?? "admin@termgame.local";
  const adminPassword = process.env.SEED_ADMIN_PASSWORD ?? "admin1234";
  await db.user.upsert({
    where: { email: adminEmail },
    update: { role: "ADMIN" },
    create: {
      email: adminEmail,
      name: "Admin",
      role: "ADMIN",
      passwordHash: await bcrypt.hash(adminPassword, 10),
    },
  });
  console.log(`✓ admin: ${adminEmail}`);
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(() => db.$disconnect());
