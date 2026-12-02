import bcrypt from "bcryptjs";
import { Prisma } from "@prisma/client";
import { db } from "@/lib/db";
import { ApiError } from "@/lib/api/response";

export async function registerUser(input: { name: string; email: string; password: string }) {
  const email = input.email.toLowerCase();
  try {
    return await db.user.create({
      data: { name: input.name, email, passwordHash: await bcrypt.hash(input.password, 10) },
      select: { id: true, email: true, name: true },
    });
  } catch (e) {
    if (e instanceof Prisma.PrismaClientKnownRequestError && e.code === "P2002") {
      throw new ApiError(409, "EMAIL_TAKEN", "อีเมลนี้ถูกใช้แล้ว");
    }
    throw e;
  }
}

/** คืน user ถ้าอีเมล/รหัสผ่านถูกต้อง ไม่งั้น null */
export async function verifyCredentials(email: string, password: string) {
  const user = await db.user.findUnique({ where: { email: email.toLowerCase() } });
  // ผู้ใช้ที่สมัครผ่าน LINE อย่างเดียวจะไม่มี passwordHash
  if (!user?.passwordHash) return null;
  if (!(await bcrypt.compare(password, user.passwordHash))) return null;
  return { id: user.id, name: user.name, email: user.email, role: user.role };
}
