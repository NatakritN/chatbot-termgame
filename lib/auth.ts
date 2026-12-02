import NextAuth from "next-auth";
import type { Provider } from "next-auth/providers";
import Credentials from "next-auth/providers/credentials";
import Line from "next-auth/providers/line";
import { PrismaAdapter } from "@auth/prisma-adapter";
import { db } from "@/lib/db";
import { LoginBody } from "@/lib/api/schemas";
import { verifyCredentials } from "@/lib/services/users";

const providers: Provider[] = [
  Credentials({
    credentials: { email: {}, password: {} },
    async authorize(raw) {
      const parsed = LoginBody.safeParse(raw);
      if (!parsed.success) return null;
      return verifyCredentials(parsed.data.email, parsed.data.password);
    },
  }),
];

// LINE Login จะเปิดเองเมื่อใส่ AUTH_LINE_ID / AUTH_LINE_SECRET (ขั้นที่ 6)
export const lineLoginEnabled = Boolean(process.env.AUTH_LINE_ID && process.env.AUTH_LINE_SECRET);
if (lineLoginEnabled) providers.push(Line);

export const { handlers, auth, signIn, signOut } = NextAuth({
  adapter: PrismaAdapter(db), // ใช้สำหรับ OAuth (LINE) — สร้าง User/Account
  session: { strategy: "jwt" }, // Credentials provider ต้องใช้ JWT
  trustHost: true,
  pages: { signIn: "/login" },
  providers,
  callbacks: {
    jwt({ token, user }) {
      if (user) {
        token.id = user.id;
        token.role = user.role ?? "USER";
      }
      return token;
    },
    session({ session, token }) {
      if (token.id) session.user.id = token.id;
      session.user.role = token.role ?? "USER";
      return session;
    },
  },
  events: {
    // ล็อกอินด้วย LINE ครั้งแรก → เก็บ LINE userId ไว้ให้ bot ใช้
    async linkAccount({ user, account }) {
      if (account.provider === "line" && user.id) {
        await db.user.update({
          where: { id: user.id },
          data: { lineUserId: account.providerAccountId },
        });
      }
    },
  },
});
