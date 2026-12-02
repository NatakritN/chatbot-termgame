import type { ApiKey } from "@prisma/client";
import { db } from "@/lib/db";
import { generateApiKey } from "@/lib/api/api-key";
import { ApiError } from "@/lib/api/response";
import type { TApiKeyDto } from "@/lib/api/admin-schemas";

function toApiKeyDto(k: ApiKey & { createdBy: { email: string | null } | null }): TApiKeyDto {
  return {
    id: k.id,
    name: k.name,
    prefix: k.prefix,
    createdAt: k.createdAt.toISOString(),
    lastUsedAt: k.lastUsedAt?.toISOString() ?? null,
    revokedAt: k.revokedAt?.toISOString() ?? null,
    createdBy: k.createdBy?.email ?? null,
  };
}

const include = { createdBy: { select: { email: true } } };

export async function listApiKeys() {
  const keys = await db.apiKey.findMany({
    orderBy: [{ revokedAt: { sort: "desc", nulls: "first" } }, { createdAt: "desc" }],
    include,
  });
  return keys.map(toApiKeyDto);
}

/** คืน key เต็มครั้งเดียว — DB เก็บแค่ hash */
export async function createApiKey(name: string, createdById: string) {
  const { key, prefix, keyHash } = generateApiKey();
  const row = await db.apiKey.create({ data: { name, prefix, keyHash, createdById }, include });
  return { ...toApiKeyDto(row), key };
}

export async function revokeApiKey(id: string) {
  const row = await db.apiKey.findUnique({ where: { id } });
  if (!row) throw new ApiError(404, "API_KEY_NOT_FOUND", "ไม่พบ API key");
  const updated = await db.apiKey.update({
    where: { id },
    data: { revokedAt: row.revokedAt ?? new Date() },
    include,
  });
  return toApiKeyDto(updated);
}
