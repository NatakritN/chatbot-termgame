/**
 * สร้าง API key สำหรับทดสอบ (ก่อนมีหน้า Admin)
 *   npm run apikey:create -- "Botnoi dev"
 */
import { PrismaClient } from "@prisma/client";
import { generateApiKey } from "../lib/api/api-key";

const db = new PrismaClient();

async function main() {
  const name = process.argv[2] ?? "dev key";
  const { key, prefix, keyHash } = generateApiKey();
  await db.apiKey.create({ data: { name, prefix, keyHash } });
  console.log(`สร้าง API key "${name}" แล้ว — เก็บไว้ให้ดี จะแสดงครั้งเดียว:\n\n  ${key}\n`);
}

main().finally(() => db.$disconnect());
