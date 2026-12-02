import type { Role } from "@prisma/client";

/** ผู้กระทำการ — ใช้ตรวจสิทธิ์และบันทึก audit log */
export type Actor =
  | { kind: "user"; userId: string; role: Role }
  | { kind: "apikey"; apiKeyId: string; prefix: string }
  | { kind: "system"; label: string }; // เช่น "line-bot" (ใช้ในขั้นที่ 6)

export function actorLabel(a: Actor) {
  switch (a.kind) {
    case "user":
      return `${a.role === "ADMIN" ? "admin" : "user"}:${a.userId}`;
    case "apikey":
      return `apikey:${a.prefix}`;
    case "system":
      return `system:${a.label}`;
  }
}

export const isAdmin = (a: Actor) => a.kind === "user" && a.role === "ADMIN";
