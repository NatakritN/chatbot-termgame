import { ApiReference } from "@scalar/nextjs-api-reference";

// หน้าแสดง API ทั้งหมด — อ่าน spec จาก /api/v1/openapi.json
export const GET = ApiReference({
  url: "/api/v1/openapi.json",
  pageTitle: "TermGame API Docs",
  theme: "purple",
});
